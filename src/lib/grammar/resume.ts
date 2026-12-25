import type { ConstructionId } from './constructions';
import type { PlayerState } from './player';

/** Een weekles die je halverwege sloot. Blijft staan tot het eind van de week. */

const key = (uid: string) => `vocale.deep.${uid}`;

export function readDeep(uid: string, week: string, topic: ConstructionId): PlayerState | null {
  try {
    const raw = JSON.parse(localStorage.getItem(key(uid)) ?? 'null');
    if (raw?.week !== week || raw.state?.plan?.construction !== topic) return null;
    const state = raw.state as PlayerState;
    return Array.isArray(state.queue) && Array.isArray(state.results) && state.plan.stages[state.stage] ? state : null;
  } catch {
    return null;
  }
}

export function saveDeep(uid: string, week: string, state: PlayerState): void {
  try {
    localStorage.setItem(key(uid), JSON.stringify({ week, state }));
  } catch { /* zonder opslag begint de weekles de volgende keer opnieuw */ }
}

export function clearDeep(uid: string): void {
  try {
    localStorage.removeItem(key(uid));
  } catch { /* niets te wissen */ }
}
