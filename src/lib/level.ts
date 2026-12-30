import { dayKeyOf } from '@/lib/dates';
import { addDays, daysBetween } from '@/lib/fsrs';
import { construction, CONSTRUCTIONS } from '@/lib/grammar/constructions';
import type { ConstructionId, TestedLevel } from '@/lib/grammar/constructions';
import type { GrammarLog } from '@/lib/grammar/types';

/**
 * Een inschatting van je niveau.
 *
 * Geen examen: het zijn twee metingen naast elkaar. Spreken komt uit je lessen,
 * waar aiuto het gesprek langs de beschrijvingen van het ERK legt. Grammatica
 * komt uit je antwoorden hier. Je woordenlijst levert geen niveau op: die laat
 * zien wat je bijleerde, niet wat je al kende.
 */

/** De plus is het bovenste deel van een niveau: het volgende is al half in beeld. */
export const STEPS = ['A1', 'A2', 'A2+', 'B1', 'B1+', 'B2', 'B2+', 'C1', 'C2'] as const;
export type Step = (typeof STEPS)[number];
const isStep = (v: unknown): v is Step => STEPS.includes(v as Step);

export const stepIndex = (step: Step): number => STEPS.indexOf(step);

// ─── SPREKEN, UIT DE LES ─────────────────────────────────────────────────────

export const ASPECTS = [
  { id: 'range', label: 'Woordenschat' },
  { id: 'accuracy', label: 'Correct spreken' },
  { id: 'fluency', label: 'Vlot spreken' },
  { id: 'interaction', label: 'Het gesprek voeren' },
  { id: 'coherence', label: 'Samenhang' },
] as const;
export type AspectId = (typeof ASPECTS)[number]['id'];

export interface SpokenLevel {
  overall: Step;
  aspects: { id: AspectId; level: Step; evidence: string }[];
  /** Wat je nog van het volgende niveau scheidt. */
  next: string;
}

/** Door een taalmodel gevuld, dus elk veld wordt nagekeken. */
export function parseSpoken(raw: unknown): SpokenLevel | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!isStep(r.overall)) return null;
  const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  return {
    overall: r.overall,
    aspects: ASPECTS.flatMap(({ id }) => {
      const a = r[id] as Record<string, unknown> | undefined;
      return a && isStep(a.level) ? [{ id, level: a.level, evidence: text(a.evidence) }] : [];
    }),
    next: text(r.next),
  };
}

/** Eén les kan meevallen of tegenvallen; de middelste van de laatste drie niet zo snel. */
const SPOKEN_LESSONS = 3;

export function spokenLevel(lessons: { date: string; level?: SpokenLevel | null }[]): Step | null {
  const recent = lessons.flatMap(l => (l.level ? [{ date: l.date, at: stepIndex(l.level.overall) }] : []))
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, SPOKEN_LESSONS)
    .map(l => l.at).sort((a, b) => a - b);
  return recent.length === 0 ? null : STEPS[recent[Math.floor((recent.length - 1) / 2)]];
}

// ─── GRAMMATICA, UIT JE ANTWOORDEN ───────────────────────────────────────────

const TESTED: TestedLevel[] = ['A2', 'B1', 'B2'];
/** Antwoorden van langer geleden zeggen weinig over nu. */
const WINDOW_DAYS = 120;
/** Zag je de oefening korter geleden, dan meet je geheugen en niet of je de regel kent. */
const FORGOTTEN_AFTER = 21;
const MIN_ANSWERS = 4;
const MIN_TOPICS = 3;
/** Vanaf dit aandeel goed beheers je een niveau. */
export const HELD = 0.7;
/** Vanaf hier zit je er half in. */
const HALF = 0.5;

export interface LevelRow {
  level: TestedLevel;
  /** Aandeel goed; null als er te weinig is om iets te zeggen. */
  share: number | null;
  asked: number;
  right: number;
  /** Op zoveel onderwerpen heb je geantwoord. */
  topics: number;
  /** Onderwerpen die je op dit niveau het vaakst mis had, de zwakste eerst. */
  weak: ConstructionId[];
}

/** Alleen antwoorden die je zelf typte, op een vraag die je niet meer vers in je hoofd had. */
function honest(logs: GrammarLog[], today: string): GrammarLog[] {
  const from = addDays(today, -WINDOW_DAYS);
  const last = new Map<string, string>();
  return [...logs].sort((a, b) => a.answeredAt.localeCompare(b.answeredAt)).filter(l => {
    const day = dayKeyOf(l.answeredAt);
    const before = last.get(l.exerciseId);
    last.set(l.exerciseId, day);
    if (l.attempt !== 1 || !l.construction || day < from) return false;
    if (l.kind === 'choose' || l.kind === 'order' || l.source === 'lesson' || l.source === 'own') return false;
    return before === undefined || daysBetween(before, day) >= FORGOTTEN_AFTER;
  });
}

export function levelRows(logs: GrammarLog[], today: string): LevelRow[] {
  const usable = honest(logs, today);
  return TESTED.map(level => {
    const mine = usable.filter(l => construction(l.construction!).level === level);
    const by = new Map<ConstructionId, { right: number; asked: number }>();
    for (const l of mine) {
      const t = by.get(l.construction!) ?? { right: 0, asked: 0 };
      by.set(l.construction!, { right: t.right + (l.correct ? 1 : 0), asked: t.asked + 1 });
    }
    const right = mine.filter(l => l.correct).length;
    const enough = mine.length >= MIN_ANSWERS && by.size >= MIN_TOPICS;
    return {
      level, asked: mine.length, right, topics: by.size,
      // Per onderwerp even zwaar: vaak oefenen op één ding mag het beeld niet kleuren.
      share: enough ? [...by.values()].reduce((s, t) => s + t.right / t.asked, 0) / by.size : null,
      weak: [...by].filter(([, t]) => t.right / t.asked < HELD)
        .sort((a, b) => a[1].right / a[1].asked - b[1].right / b[1].asked).map(([id]) => id),
    };
  });
}

/** Zoveel onderwerpen horen er bij een niveau. */
export const topicsAt = (level: TestedLevel): number => CONSTRUCTIONS.filter(c => c.level === level).length;

/**
 * Het hoogste niveau dat je haalt, zolang alles eronder ook staat. Met een plus
 * als je het volgende al half beheerst. Boven B2 meet deze oefenbank niet.
 *
 * Alleen een niveau dat zelf gemeten is telt: wie B2 mist, beheerst daarmee nog
 * geen B1. Alleen onder A2 staat vast waar je uitkomt, want lager gaat de schaal niet.
 */
export function grammarLevel(rows: LevelRow[]): { step: Step; more: boolean } | null {
  let held: TestedLevel | null = null;
  for (const [i, row] of rows.entries()) {
    if (row.share === null) {
      // Een gat onderin is geen bewijs tegen je; hogerop houdt de meting op.
      if (held === null) continue;
      return { step: held, more: true };
    }
    if (row.share < HELD) {
      if (held === null) return i === 0 ? { step: 'A1', more: false } : null;
      const plus = `${held}+` as Step;
      return { step: row.share >= HALF && isStep(plus) ? plus : held, more: false };
    }
    held = row.level;
  }
  return held === null ? null : { step: held, more: true };
}

/** Van het laagste tot het hoogste van wat er gemeten is. */
export function rangeOf(steps: (Step | null)[]): { from: Step; to: Step } | null {
  const at = steps.filter((s): s is Step => s !== null).map(stepIndex);
  return at.length === 0 ? null : { from: STEPS[Math.min(...at)], to: STEPS[Math.max(...at)] };
}

export const rangeText = ({ from, to }: { from: Step; to: Step }): string => (from === to ? from : `${from} tot ${to}`);
