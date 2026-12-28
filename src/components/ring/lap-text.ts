import type { Lap } from '@/lib/ring/lap';

/** "Halte 5 van 24", voor de halte die nu komt of net gedaan is. */
export const stopCount = (lap: Lap, done = false): string =>
  `Halte ${Math.min(lap.size, lap.visited.size + (done || lap.closed ? 0 : 1))} van ${lap.size}`;
