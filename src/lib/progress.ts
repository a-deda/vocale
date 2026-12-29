import { addDays, daysBetween } from '@/lib/fsrs';
import type { StabilityLog } from '@/lib/activity';
import type { States } from '@/lib/ring/ride';
import { studiedDays } from '@/lib/streak';
import type { StudySession, Word } from '@/types/word';

/** Wat er kortgeleden bij kwam, en wat je na een pauze weer hebt opgehaald. */

/** Woorden die in de laatste dagen vast werden en dat nu nog zijn. */
export function newlyFixed(logs: StabilityLog[], today: string, anchorDays: number, days = 7): number {
  const from = addDays(today, 1 - days);
  const last = new Map<string, StabilityLog>();
  for (const log of logs) {
    const up = (log.sBefore ?? 0) < anchorDays && log.sAfter >= anchorDays;
    const down = (log.sBefore ?? 0) >= anchorDays && log.sAfter < anchorDays;
    if (!up && !down) continue;
    const seen = last.get(log.cardId);
    if (!seen || log.reviewedAt > seen.reviewedAt) last.set(log.cardId, log);
  }
  return [...last.values()].filter(l => l.sAfter >= anchorDays && l.reviewedAt.slice(0, 10) >= from).length;
}

/** Zo lang weg is een pauze: daarna is er iets op te halen. */
const PAUSE_DAYS = 14;

/** De eerste oefendag na de laatste lange pauze, of null als die er niet was. */
export function returnedOn(sessions: StudySession[], today: string): string | null {
  const days = [...studiedDays(sessions)].filter(d => d <= today).sort();
  for (let i = days.length - 1; i > 0; i--) {
    if (daysBetween(days[i - 1], days[i]) > PAUSE_DAYS) return days[i];
  }
  return null;
}

/**
 * Hoeveel woorden je sinds je pauze weer hebt opgehaald, van alles wat door die
 * pauze aan de beurt kwam. Null als er geen pauze was of als je weer bij bent.
 */
export function refreshed({ words, states, logs, sessions, today }: {
  words: Word[]; states: Record<string, States>; logs: StabilityLog[]; sessions: StudySession[]; today: string;
}): { done: number; total: number } | null {
  const back = returnedOn(sessions, today);
  if (!back) return null;
  const mine = new Set(words.map(w => w.id));
  const since = logs.filter(l => mine.has(l.cardId) && l.reviewedAt.slice(0, 10) >= back);
  // Een woord dat je na de pauze pas leerde, hoefde je niet op te halen.
  const fresh = new Set(since.filter(l => l.sBefore === null).map(l => l.cardId));
  const done = new Set(since.map(l => l.cardId).filter(id => !fresh.has(id)));
  const waiting = words.filter(w => {
    const state = states[w.id]?.typed_nl_it;
    return !done.has(w.id) && !!state?.lastReviewedAt && !!state.dueDate
      && state.lastReviewedAt.slice(0, 10) < back && state.dueDate <= today;
  }).length;
  return waiting === 0 || done.size === 0 ? null : { done: done.size, total: done.size + waiting };
}
