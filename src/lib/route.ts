import { dayKeyOf, weekStart, weekdayIndex } from '@/lib/dates';
import { isCompleted, kindOf, studiedDays, weekStreak } from '@/lib/streak';
import type { StudySession } from '@/types/word';
import { isConstructionId } from '@/lib/grammar/constructions';
import type { ConstructionId } from '@/lib/grammar/constructions';
import type { Ranked } from '@/lib/grammar/priority';

/**
 * Wat er vandaag klaarligt: één rit waar alles in zit, en eens per week de
 * weekles. Het onderwerp van de dag verandert overdag niet; anders schoof het
 * onder je vandaan zodra je iets geoefend had.
 */

/** Zo staat de rit van vandaag in de sessies, zodat we weten dat hij gereden is. */
export const DAY_RIDE = 'dag';

/** Na zoveel oefendagen zonder grammatica gaat het onderwerp in de rit naar voren. */
export const WAITS_AFTER = 3;

export interface Terminus {
  construction: ConstructionId;
  reason: string;
  done: boolean;
  /** 0 = maandag. */
  day: number;
  /** Vandaag, of al voorbij zonder dat hij gedaan is. */
  ready: boolean;
}

export interface Route {
  /** De rit van vandaag is gereden. Doorrijden mag, dan begint er gewoon nog een. */
  rode: boolean;
  topic: {
    id: ConstructionId;
    /** Vandaag al geoefend; een tweede rit slaat het over. */
    done: boolean;
    waits: boolean;
  };
  terminus: Terminus;
}

export interface RouteInput {
  today: string;
  sessions: StudySession[];
  ranking: Ranked[];
  /** De keuze die vanochtend is gemaakt, als die er al is. */
  picked: ConstructionId | null;
  weekPick: ConstructionId | null;
  deepDay: number;
}

export function pickForDay(ranking: Ranked[], avoid: ConstructionId | null): ConstructionId {
  return (ranking.find(r => r.id !== avoid) ?? ranking[0]).id;
}

/** Zoveel dagen oefende je sinds de laatste keer grammatica, vandaag niet meegerekend. */
function daysWithoutGrammar(sessions: StudySession[], today: string): number {
  const last = sessions
    .filter(s => (kindOf(s) === 'grammar' || kindOf(s) === 'deep') && isCompleted(s))
    .reduce((max, s) => { const day = dayKeyOf(s.date); return day > max ? day : max; }, '');
  return [...studiedDays(sessions)].filter(day => day > last && day < today).length;
}

export function buildRoute({ today, sessions, ranking, picked, weekPick, deepDay }: RouteInput): Route {
  const onDay = sessions.filter(s => dayKeyOf(s.date) === today && isCompleted(s));

  const deepSession = sessions.find(s =>
    kindOf(s) === 'deep' && isCompleted(s) && weekStart(dayKeyOf(s.date)) === weekStart(today));
  const deepDone = weekStreak(sessions, today).doneThisWeek;
  const doneTheme = deepSession?.construction;
  const theme = isConstructionId(doneTheme) ? doneTheme : weekPick ?? ranking[0].id;

  const practised = onDay.find(s => kindOf(s) === 'grammar')?.construction;
  const id = isConstructionId(practised) ? practised : picked ?? pickForDay(ranking, deepDone ? null : theme);

  return {
    rode: onDay.some(s => kindOf(s) === 'words' && s.construction === DAY_RIDE),
    topic: { id, done: isConstructionId(practised), waits: daysWithoutGrammar(sessions, today) >= WAITS_AFTER },
    terminus: {
      construction: theme,
      reason: ranking.find(r => r.id === theme)?.reason ?? '',
      done: deepDone,
      day: deepDay,
      ready: !deepDone && weekdayIndex(today) >= deepDay,
    },
  };
}
