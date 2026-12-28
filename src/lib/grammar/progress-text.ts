import type { FsrsState } from '@/lib/fsrs';
import { daysUntilDue, progressOf } from './schedule';

/** De stand van een halte in woorden, zoals hij naast het teken staat. */
export function progressText(state: FsrsState | undefined, today: string): string {
  const progress = progressOf(state, today);
  if (progress === 'nieuw') return 'nieuw';
  if (progress === 'terug') return 'nu herhalen';
  const days = daysUntilDue(state, today) ?? 0;
  const when = days === 1 ? 'morgen' : `over ${days} dagen`;
  return progress === 'zeker' ? `zeker, ${when}` : when;
}
