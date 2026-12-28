import { dayKeyOf } from '@/lib/dates';
import { addDays, daysBetween } from '@/lib/fsrs';
import { isCompleted, kindOf } from '@/lib/streak';
import type { StudySession } from '@/types/word';

/**
 * Waar de tram op de ring staat.
 *
 * Dat staat nergens apart opgeslagen: elke afgemaakte rit onthoudt zijn halte, en
 * daaruit volgt de rest. Sla je een week over, dan verandert er niets. De tram
 * wacht waar je uitstapte, er komt geen halte bij en er stapelt niets op.
 */
export interface Lap {
  /** De hoeveelste ronde dit is, vanaf 1. */
  number: number;
  /** Haltes die in deze ronde al gedaan zijn. */
  visited: ReadonlySet<string>;
  /** Zoveel haltes telt de ring. */
  size: number;
  /** De eerstvolgende halte. */
  next: string;
  /** Haltes van vandaag, in de volgorde waarin je ze reed. */
  today: string[];
  /** Vandaag is de ring rond gemaakt. */
  closed: boolean;
  /** Dagen sinds de laatste rit; null als er nog geen was. */
  daysAway: number | null;
}

/** De halte na `from`, in rijrichting, die nog niet gedaan is. */
function following(stops: string[], from: string | null, visited: ReadonlySet<string>): string {
  const start = from === null ? 0 : stops.indexOf(from) + 1;
  for (let i = 0; i < stops.length; i++) {
    const key = stops[(start + i) % stops.length];
    if (!visited.has(key)) return key;
  }
  return stops[start % stops.length];
}

/** `stops` zijn de haltes waar woorden bij horen, in ringvolgorde. Zonder haltes geen ring. */
export function lapOf(sessions: StudySession[], stops: string[], today: string): Lap | null {
  if (stops.length === 0) return null;
  const rides = sessions
    .filter(s => kindOf(s) === 'words' && isCompleted(s) && !!s.construction && stops.includes(s.construction))
    .map(s => ({ key: s.construction!, date: s.date }))
    .sort((a, b) => a.date.localeCompare(b.date));

  let number = 1;
  let visited = new Set<string>();
  for (const ride of rides) {
    if (visited.size >= stops.length) { number++; visited = new Set(); }
    visited.add(ride.key);
  }

  const last = rides[rides.length - 1];
  const lastDay = last ? dayKeyOf(last.date) : null;
  const full = visited.size >= stops.length;
  const closed = full && lastDay === today;
  // Een volle ring blijft de rest van de dag vol staan; morgen begint de volgende.
  if (full && !closed) { number++; visited = new Set(); }

  return {
    number, visited, size: stops.length,
    next: following(stops, last?.key ?? null, closed ? new Set() : visited),
    today: rides.filter(r => dayKeyOf(r.date) === today).map(r => r.key),
    closed,
    daysAway: lastDay ? daysBetween(lastDay, today) : null,
  };
}

/**
 * Wanneer een woord weer langskomt, bij één halte per dag.
 *
 * Een zwak woord stapt over zodra het vervalt. De rest wacht op zijn eigen halte,
 * en wordt daar ook meegenomen als het vóór de volgende ronde zou vervallen.
 */
export type Arrival = (due: string, after: string | null) => string;

export function arrivalAt(lap: Lap, stops: string[], stop: string | null, today: string): Arrival {
  const start = addDays(today, lap.today.length > 0 ? 1 : 0);
  const from = stops.indexOf(lap.next);
  const at = stop === null ? -1 : stops.indexOf(stop);
  return (due, after) => {
    const earliest = after !== null && after >= start ? addDays(after, 1) : start;
    if (at < 0) return due > earliest ? due : earliest;
    let day = addDays(start, (at - from + stops.length) % stops.length);
    while (day < earliest || addDays(day, lap.size) < due) day = addDays(day, lap.size);
    return day;
  };
}
