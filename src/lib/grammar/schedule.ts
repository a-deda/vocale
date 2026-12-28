import { addDays, daysBetween, reviewCard } from '@/lib/fsrs';
import type { FsrsState } from '@/lib/fsrs';

/**
 * Wanneer komt een constructie terug?
 *
 * Hetzelfde geheugenmodel als bij de woorden, maar per constructie in plaats van
 * per oefening. Je onthoudt immers geen zinnetje, je onthoudt hoe het werkt. Het
 * cijfer volgt uit het aandeel dat je in één keer goed had.
 */

/**
 * Verder dan zes weken plannen we een constructie niet vooruit. Een woord dat je
 * kent, ken je; een constructie die je kent maar nooit gebruikt, zakt weg.
 */
export const MAX_GRAMMAR_INTERVAL = 45;

/** Van aandeel in één keer goed naar een cijfer op de FSRS-schaal van 1 tot 4. */
export function gradeForShare(share: number): number {
  if (share >= 1) return 3.5;
  if (share >= 0.9) return 3;
  if (share >= 0.7) return 2 + (share - 0.7) / 0.2;
  if (share >= 0.5) return 2;
  return 1;
}

export function reviewConstruction(state: FsrsState, share: number, today: string): FsrsState {
  const { newState } = reviewCard(state, gradeForShare(share), today);
  const ceiling = addDays(today, MAX_GRAMMAR_INTERVAL);
  return {
    ...newState,
    dueDate: newState.dueDate && newState.dueDate > ceiling ? ceiling : newState.dueDate,
  };
}

/**
 * nieuw     nog nooit geoefend
 * onderweg  geoefend, komt binnenkort terug
 * terug     toe aan herhaling
 * zeker     drie weken of langer houdbaar
 */
export type Progress = 'nieuw' | 'onderweg' | 'terug' | 'zeker';

export const SOLID_DAYS = 21;

export function progressOf(state: FsrsState | undefined, today: string): Progress {
  if (!state || state.stability == null) return 'nieuw';
  if (state.dueDate && state.dueDate <= today) return 'terug';
  return state.stability >= SOLID_DAYS ? 'zeker' : 'onderweg';
}

export function daysUntilDue(state: FsrsState | undefined, today: string): number | null {
  if (!state?.dueDate) return null;
  return state.dueDate <= today ? 0 : daysBetween(today, state.dueDate);
}
