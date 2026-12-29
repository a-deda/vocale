import { GRADE } from '@/lib/fsrs';
import type { FsrsMode } from '@/lib/fsrs';
import { dayKeyOf } from '@/lib/dates';
import type { Word } from '@/types/word';
import type { StopTally } from './ride';
import type { RingStop } from './stops';

export type ThemeInfo = RingStop & StopTally;

/** Met een paar woorden zegt een percentage niets over een thema. */
const MIN_WORDS = 5;

export const shareKnown = (t: StopTally): number => (t.count === 0 ? 0 : t.known / t.count);

interface Log { cardId: string; mode: FsrsMode; grade: number; reviewedAt: string }

/** Waar je vandaag op vooruitging, en welke thema's het zwakst staan. */
export function themeNews(themes: ThemeInfo[], words: Word[], logs: Log[], today: string, count = 2): {
  forward: ThemeInfo[]; weak: ThemeInfo[];
} {
  const themeOf = new Map(words.map(w => [w.id, w.category]));
  const right = new Map<string, Set<string>>();
  for (const log of logs) {
    if (log.mode !== 'typed_nl_it' || log.grade < GRADE.GOOD || dayKeyOf(log.reviewedAt) !== today) continue;
    const theme = themeOf.get(log.cardId);
    if (theme) right.set(theme, (right.get(theme) ?? new Set()).add(log.cardId));
  }
  const forward = themes.filter(t => right.has(t.key))
    .sort((a, b) => right.get(b.key)!.size - right.get(a.key)!.size).slice(0, count);
  const weak = themes.filter(t => t.count >= MIN_WORDS && !forward.includes(t))
    .sort((a, b) => shareKnown(a) - shareKnown(b)).slice(0, count);
  return { forward, weak };
}
