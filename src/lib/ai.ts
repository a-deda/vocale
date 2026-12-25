import { supabase } from '@/integrations/supabase/client';
import type { Exercise, ExerciseKind } from '@/lib/grammar/types';
import { isPlayable, literal } from '@/lib/grammar/validate';

/**
 * De AI-functies, vanuit de app gezien. Ze zijn een extraatje: elke aanroep mag
 * mislukken, en dan gaat de les door met de vaste oefenbank.
 */

export type AiState =
  | 'unknown'
  | 'ready'
  /** Sleutel of toegestane e-mailadressen ontbreken in Vercel. */
  | 'off'
  /** Staat aan, maar niet voor dit account. */
  | 'not_allowed'
  /** De functies zijn er niet of niet bereikbaar (bijvoorbeeld lokaal). */
  | 'unreachable';

export type AiExercise = Omit<Exercise, 'id' | 'source' | 'construction'>;

export interface Review {
  verdict: 'correct' | 'almost' | 'wrong';
  corrected: string;
  points: { said: string; better: string; why: string }[];
  usesConstruction: boolean;
  note: string;
}

async function call(path: string, body?: unknown, timeoutMs = 58_000): Promise<Response | null> {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return null;
    return await fetch(`/api/ai/${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        authorization: `Bearer ${token}`,
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    return null;
  }
}

/** Een ontwikkelserver stuurt voor een onbekend pad gewoon index.html terug. */
async function readJson(res: Response | null): Promise<Record<string, unknown> | null> {
  if (!res || !res.headers.get('content-type')?.includes('json')) return null;
  try {
    return await res.json();
  } catch {
    return null;
  }
}

export async function aiStatus(): Promise<AiState> {
  const res = await call('status', undefined, 10_000);
  const body = await readJson(res);
  if (!res || !body) return 'unreachable';
  if (res.ok && body.ready === true) return 'ready';
  if (body.error === 'not_configured') return 'off';
  if (body.error === 'not_allowed') return 'not_allowed';
  return 'unreachable';
}

const KINDS: ExerciseKind[] = ['gap', 'choose', 'transform', 'translate'];

/** Maak van een AI-antwoord een oefening, of null als hij niet speelbaar is. */
export function cleanExercise(raw: unknown): AiExercise | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const text = (v: unknown) => (typeof v === 'string' ? literal(v) : '');
  const kind = r.kind as ExerciseKind;
  if (!KINDS.includes(kind)) return null;

  const answer = text(r.answer);
  const accept = [answer, ...(Array.isArray(r.accept) ? r.accept.map(text) : [])].filter(Boolean);
  const exercise: AiExercise = {
    kind,
    // Drie of meer streepjes, met of zonder spatie eromheen: altijd één open plek.
    prompt: text(r.prompt).replace(/\s*_{2,}\s*/g, ' ___ ').replace(/\s+([.,!?;:])/g, '$1').trim(),
    hint: text(r.hint) || undefined,
    nl: text(r.nl) || undefined,
    answer,
    accept: [...new Set(accept)],
    options: kind === 'choose' && Array.isArray(r.options) ? r.options.map(text).filter(Boolean) : undefined,
    why: text(r.why) || undefined,
  };
  // Zonder opdracht of vertaling is een ombouw- of invulzin niet te maken.
  if (kind === 'transform' && !exercise.hint) return null;
  if (kind === 'gap' && !exercise.hint && !exercise.nl) return null;
  return isPlayable({ ...exercise, id: 'x', source: 'ai', construction: null }) ? exercise : null;
}

export async function generateExercises(input: {
  label: string;
  about: string;
  mistakes: { said: string; correct: string; note: string }[];
}): Promise<AiExercise[] | null> {
  const res = await call('exercises', input);
  const body = await readJson(res);
  if (!res?.ok || !Array.isArray(body?.exercises)) return null;
  return body.exercises.map(cleanExercise).filter((e): e is AiExercise => e !== null);
}

export async function reviewText(input: {
  task: string;
  text: string;
  label?: string;
  model?: string;
}): Promise<Review | null> {
  const res = await call('check', input);
  const body = await readJson(res);
  if (!res?.ok || !body) return null;
  const verdict = body.verdict;
  if (verdict !== 'correct' && verdict !== 'almost' && verdict !== 'wrong') return null;
  const s = (v: unknown) => (typeof v === 'string' ? v : '');
  return {
    verdict,
    corrected: s(body.corrected),
    points: (Array.isArray(body.points) ? body.points : []).slice(0, 4).map((p: Record<string, unknown>) => ({
      said: s(p?.said), better: s(p?.better), why: s(p?.why),
    })).filter(p => p.better || p.why),
    usesConstruction: body.usesConstruction === true,
    note: s(body.note),
  };
}
