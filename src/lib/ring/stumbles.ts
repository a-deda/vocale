import { dayKeyOf } from '@/lib/dates';
import { startingState } from '@/lib/fsrs';
import type { Word } from '@/types/word';
import type { States } from './ride';

/**
 * Struikelwoorden: woorden die steeds weer misgaan.
 *
 * Geteld in dagen, niet in fouten: twee keer mis in dezelfde les is één slechte
 * dag. Een woord gaat van de lijst zodra het naar schatting een maand blijft
 * hangen, hoe vaak het vroeger ook misging.
 */
export const STUMBLE_DAYS = 3;
export const FIRM_DAYS = 30;

/** Per woord de dagen waarop het fout ging. */
export type ErrorDays = ReadonlyMap<string, ReadonlySet<string>>;

export interface ErrorLog { cardId: string; reviewedAt: string }

export function errorDaysOf(logs: ErrorLog[]): Map<string, Set<string>> {
  const days = new Map<string, Set<string>>();
  for (const { cardId, reviewedAt } of logs) {
    const set = days.get(cardId);
    if (set) set.add(dayKeyOf(reviewedAt));
    else days.set(cardId, new Set([dayKeyOf(reviewedAt)]));
  }
  return days;
}

/** Id's van de struikelwoorden, de lastigste eerst. */
export function stumblingWords(words: Word[], states: Record<string, States>, errorDays: ErrorDays): string[] {
  return words
    .map(w => ({ id: w.id, days: errorDays.get(w.id)?.size ?? 0, stability: startingState(states[w.id] ?? {}, 'typed_nl_it').stability }))
    .filter(w => w.days >= STUMBLE_DAYS && w.stability !== null && w.stability < FIRM_DAYS)
    .sort((a, b) => b.days - a.days || a.stability! - b.stability! || a.id.localeCompare(b.id))
    .map(w => w.id);
}
