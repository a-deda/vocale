import type { Lesson } from '@/lib/grammar/lessons';
import { lemmaKey, spokenForms } from '@/lib/ring/judge';
import type { States } from '@/lib/ring/ride';
import type { SentenceRow } from '@/lib/ring/sentence';
import type { Word } from '@/types/word';

/**
 * Wat er in een les gezegd is, uit het transcript van aiuto.
 *
 * Twee dingen halen we eruit: hoeveel jij aan het woord was, en welke woorden er
 * vielen. Tellen doen we in woorden en niet in minuten: de tijden in het
 * transcript staan per regel, en stiltes en gelach zitten daar gewoon tussen.
 */

/** Zo heten de sprekers in aiuto, als elk een eigen kanaal had. */
const ME = 'io';
const TEACHER = 'docente';
const LINE = /^\[\d+:\d{2}\]\s+([^:]+):\s?(.*)$/;

export interface Talk {
  /** Woorden die jij zei. */
  mine: number;
  /** Woorden van de docent. */
  theirs: number;
  /** Zo vaak nam jij het woord. */
  turns: number;
  /** Verschillende woorden die jij gebruikte. */
  distinct: number;
}

/** Losse woorden, zonder accenten en leestekens. L'altro telt als twee. */
export const tokensOf = (text: string): string[] =>
  text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z]+/g) ?? [];

interface Turn { speaker: string; tokens: string[] }

/** Opeenvolgende regels van dezelfde spreker zijn één beurt. */
function turnsOf(transcript: string): Turn[] {
  const turns: Turn[] = [];
  for (const line of transcript.split('\n')) {
    const m = LINE.exec(line.trim());
    if (!m) continue;
    const speaker = m[1].trim().toLowerCase();
    const tokens = tokensOf(m[2]);
    if (tokens.length === 0) continue;
    const last = turns[turns.length - 1];
    if (last?.speaker === speaker) last.tokens.push(...tokens);
    else turns.push({ speaker, tokens });
  }
  return turns;
}

/** Null als niet te zien is wie er praat, zoals bij een opname met één kanaal. */
export function talkOf(transcript: string): Talk | null {
  const turns = turnsOf(transcript);
  const mine = turns.filter(t => t.speaker === ME);
  const theirs = turns.filter(t => t.speaker === TEACHER);
  if (mine.length === 0 || theirs.length === 0) return null;
  const count = (list: Turn[]) => list.reduce((n, t) => n + t.tokens.length, 0);
  return {
    mine: count(mine), theirs: count(theirs), turns: mine.length,
    distinct: new Set(mine.flatMap(t => t.tokens)).size,
  };
}

/** Elk woord dat er viel, van wie dan ook. */
export const vocabularyOf = (transcript: string): string[] =>
  [...new Set(turnsOf(transcript).flatMap(t => t.tokens))];

export const shareOf = (t: Talk): number => t.mine / (t.mine + t.theirs);
export const perTurn = (t: Talk): number => t.mine / t.turns;

/** Een trend is pas een trend na zoveel lessen; daarvoor staan de lessen gewoon naast elkaar. */
export const TREND_FROM = 4;

/**
 * De lijn door de lessen heen, met kleinste kwadraten: de waarde bij de eerste en
 * bij de laatste les. Null zolang er te weinig lessen zijn.
 */
export function trendOf(values: number[]): { from: number; to: number } | null {
  const n = values.length;
  if (n < TREND_FROM) return null;
  const mx = (n - 1) / 2;
  const my = values.reduce((a, b) => a + b, 0) / n;
  const slope = values.reduce((s, y, x) => s + (x - mx) * (y - my), 0)
    / values.reduce((s, _, x) => s + (x - mx) ** 2, 0);
  return { from: my - slope * mx, to: my + slope * mx };
}

const SURFACE = /\[(\d+):([^\]]+)\]/g;

/**
 * Welke woorden uit je lijst in de les vielen. Een woord telt ook als het
 * verbogen was: je oefenzinnen kennen die vormen al. Bestaat een woord uit
 * meer stukken, dan moeten ze allemaal gevallen zijn.
 */
export function heardWords(words: Word[], sentences: SentenceRow[], vocabulary: Iterable<string>): Set<string> {
  const said = new Set(vocabulary);
  const fell = (form: string) => {
    const tokens = tokensOf(form);
    // Van heel korte woorden (di, che) weet je niets: die vallen in elke zin.
    return tokens.some(t => t.length > 3) && tokens.every(t => said.has(t));
  };
  const heard = new Set(words.filter(w => spokenForms(w.original).some(fell)).map(w => w.id));
  for (const row of sentences) {
    for (const m of row.it.matchAll(SURFACE)) {
      const id = row.wordIds[Number(m[1]) - 1];
      if (id && !heard.has(id) && spokenForms(m[2]).some(fell)) heard.add(id);
    }
  }
  return heard;
}

/**
 * Woorden uit je lijst die je in de les niet paraat had: je zocht ze op, vroeg
 * ernaar of zei er iets anders voor. Vergeten dus, ook als de planning dacht dat
 * ze nog weken goed zaten. Zodra je er na de les een keer op geoefend hebt,
 * bepaalt je antwoord weer wanneer ze terugkomen.
 */
export function missedWords(
  words: Word[], states: Record<string, States>, lesson: Pick<Lesson, 'date' | 'words' | 'lookedUp'>,
): Set<string> {
  const missed = new Set([...lesson.words.map(w => w.it), ...(lesson.lookedUp ?? [])].map(lemmaKey).filter(Boolean));
  if (missed.size === 0) return new Set();
  return new Set(words.filter(w => {
    const last = states[w.id]?.typed_nl_it?.lastReviewedAt;
    // Op de dag van de les weten we niet wat eerst kwam. Nog een keer kan geen kwaad.
    return !!last && last.split('T')[0] <= lesson.date && [w.original, ...spokenForms(w.original)].some(f => missed.has(lemmaKey(f)));
  }).map(w => w.id));
}
