import { useEffect } from 'react';
import type { RefObject } from 'react';

/**
 * Zet de cursor in het veld zodra er een nieuwe kaart staat. Eén keer is niet
 * genoeg: op een telefoon is het veld er soms nog niet als React klaar is.
 */
export function useFocusOn(ref: RefObject<HTMLElement>, key: string): void {
  useEffect(() => {
    const timers = [50, 150, 300].map(delay =>
      setTimeout(() => ref.current?.focus({ preventScroll: true }), delay));
    return () => timers.forEach(clearTimeout);
  }, [ref, key]);
}
