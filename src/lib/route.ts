import { dayKeyOf, weekStart, weekdayIndex } from '@/lib/dates';
import { isCompleted, kindOf, weekStreak } from '@/lib/streak';
import type { SessionKind, StudySession } from '@/types/word';
import { construction, isConstructionId } from '@/lib/grammar/constructions';
import type { ConstructionId } from '@/lib/grammar/constructions';
import type { Ranked } from '@/lib/grammar/priority';
import type { Lap } from '@/lib/ring/lap';
import { ringStop } from '@/lib/ring/stops';

/**
 * De lijn van vandaag.
 *
 * Drie haltes: één halte van de ring met zijn woorden, één constructie, en iets
 * uit je lessen of door elkaar. De eerste die je afmaakt houdt je dagreeks in
 * leven, de rest is meegenomen. Aan het eind van de week ligt het eindpunt: de
 * weekles.
 *
 * Wat er op de route staat verandert overdag niet. Zonder dat zou de halte onder
 * je vandaan schuiven zodra je iets geoefend hebt.
 */

export type StopId = 'parole' | 'grammatica' | 'lezione' | 'ripasso';

/**
 * done  vandaag gedaan
 * next  de eerstvolgende
 * open  staat nog te wachten
 * free  vandaag niets te doen
 */
export type StopState = 'done' | 'next' | 'open' | 'free';

export interface Stop {
  id: StopId;
  state: StopState;
  title: string;
  detail: string;
  /** Waarom juist dit, als daar een reden voor is. */
  reason: string | null;
  minutes: number;
  /** Zoveel minuten als je blijft zitten, als dat langer kan. */
  upTo?: number;
  to: string;
  construction?: ConstructionId;
  /** Bij de ring: de hoeveelste halte van de ronde dit is. */
  lap?: { position: number; size: number; number: number };
}

export interface Terminus {
  construction: ConstructionId;
  reason: string;
  done: boolean;
  /** 0 = maandag. */
  day: number;
  /** Vandaag, of al voorbij zonder dat hij gedaan is. */
  ready: boolean;
  to: string;
}

export interface Route {
  stops: Stop[];
  terminus: Terminus;
  doneToday: boolean;
  /** Alle haltes gedaan of vrij. */
  finished: boolean;
}

/** Zoveel seconden kost een woord in een zin gemiddeld, herkansingen meegerekend. */
const SECONDS_PER_WORD = 14;

/** Na zoveel dagen zeggen we erbij dat de tram gewoon is blijven staan. */
const LONG_AWAY = 4;

/** Ruwe duur van een woordles. */
export const wordMinutes = (count: number): number => Math.max(1, Math.round((count * SECONDS_PER_WORD) / 60));

export interface RouteInput {
  today: string;
  sessions: StudySession[];
  /** Waar de tram op de ring staat; null zolang woorden geen halte hebben. */
  lap: Lap | null;
  /** Aantal woorden in de eerstvolgende rit. */
  rideCount: number;
  /** Hoe lang die duurt: tot de eerste tussenhalte, en helemaal. */
  rideMinutes?: { first: number; all: number };
  ranking: Ranked[];
  /** De keuze die vanochtend is gemaakt, als die er al is. */
  picked: ConstructionId | null;
  weekPick: ConstructionId | null;
  /** Aantal zinnen uit je lessen dat nog niet vastzit. */
  openSentences: number;
  practisedCount: number;
  deepDay: number;
}

function sessionsOn(sessions: StudySession[], day: string, kinds: SessionKind[]): StudySession[] {
  return sessions.filter(s => dayKeyOf(s.date) === day && kinds.includes(kindOf(s)) && isCompleted(s));
}

export function pickForDay(ranking: Ranked[], avoid: ConstructionId | null): ConstructionId {
  return (ranking.find(r => r.id !== avoid) ?? ranking[0]).id;
}

export function buildRoute(input: RouteInput): Route {
  const { today, sessions, ranking } = input;

  const deepSessions = sessions.filter(s =>
    kindOf(s) === 'deep' && isCompleted(s) && weekStart(dayKeyOf(s.date)) === weekStart(today));
  const deepDone = weekStreak(sessions, today).doneThisWeek;
  const doneTheme = deepSessions[0]?.construction;
  const theme = isConstructionId(doneTheme) ? doneTheme : input.weekPick ?? ranking[0].id;

  const grammarToday = sessionsOn(sessions, today, ['grammar'])[0]?.construction;
  const topic = isConstructionId(grammarToday)
    ? grammarToday
    : input.picked ?? pickForDay(ranking, deepDone ? null : theme);
  const topicInfo = construction(topic);

  const { lap, rideCount } = input;
  const rideMinutes = input.rideMinutes ?? { first: wordMinutes(rideCount), all: 0 };
  const wordsDone = sessionsOn(sessions, today, ['words']).reduce((n, s) => n + s.wordsStudied, 0);
  // Een snelrit stopt nergens: die telt voor je reeks, maar de halte van vandaag blijft staan.
  const rode = lap ? lap.today.length > 0 : wordsDone > 0;
  // Een gedane halte houdt vandaag haar naam; de volgende staat pas morgen op de route.
  const ringKey = rode ? lap?.today[lap.today.length - 1] : lap?.next;
  const stopInfo = ringStop(ringKey);

  const drafts: (Omit<Stop, 'state'> & { done: boolean; empty: boolean })[] = [
    {
      id: 'parole', title: stopInfo?.name ?? 'Parole', construction: undefined,
      detail: rode
        ? `${wordsDone} ${wordsDone === 1 ? 'woord' : 'woorden'} gedaan`
        : rideCount === 0 ? 'Nog geen woorden' : stopInfo?.nl ?? 'Je woorden',
      reason: !rode && lap?.daysAway != null && lap.daysAway >= LONG_AWAY
        ? 'De tram bleef hier op je wachten' : null,
      minutes: rideMinutes.first,
      upTo: rideMinutes.all > rideMinutes.first ? rideMinutes.all : undefined,
      to: rode && stopInfo ? `/halte/${stopInfo.key}` : '/studeren',
      lap: lap ? { position: lap.visited.size + (rode ? 0 : 1), size: lap.size, number: lap.number } : undefined,
      done: rode, empty: rideCount === 0,
    },
    {
      id: 'grammatica', title: 'Grammatica', construction: topic,
      detail: topicInfo.label,
      reason: ranking.find(r => r.id === topic)?.reason ?? null,
      minutes: 5,
      to: `/les/${topic}`,
      done: sessionsOn(sessions, today, ['grammar']).length > 0, empty: false,
    },
  ];

  const reviewDone = sessionsOn(sessions, today, ['lesson']).length > 0;
  const mixDone = sessionsOn(sessions, today, ['mix']).length > 0;
  if (input.openSentences > 0 || reviewDone) {
    drafts.push({
      id: 'lezione', title: 'Uit je les',
      detail: input.openSentences > 0
        ? `${input.openSentences} ${input.openSentences === 1 ? 'zin' : 'zinnen'} die nog niet vastzitten`
        : 'Alles uit je lessen zit vast',
      reason: null, minutes: 5, to: '/les/lezione',
      done: reviewDone, empty: input.openSentences === 0,
    });
  } else if (input.practisedCount >= 2 || mixDone) {
    drafts.push({
      id: 'ripasso', title: 'Ripasso',
      detail: 'Alles door elkaar',
      reason: null, minutes: 5, to: '/les/ripasso',
      done: mixDone, empty: false,
    });
  }

  let nextGiven = false;
  const stops = drafts.map(({ done, empty, ...stop }): Stop => {
    if (done) return { ...stop, state: 'done' };
    if (empty) return { ...stop, state: 'free' };
    if (!nextGiven) {
      nextGiven = true;
      return { ...stop, state: 'next' };
    }
    return { ...stop, state: 'open' };
  });

  return {
    stops,
    terminus: {
      construction: theme,
      reason: ranking.find(r => r.id === theme)?.reason ?? '',
      done: deepDone,
      day: input.deepDay,
      ready: !deepDone && weekdayIndex(today) >= input.deepDay,
      to: '/capolinea',
    },
    doneToday: sessions.some(s => dayKeyOf(s.date) === today && isCompleted(s)),
    finished: stops.every(s => s.state === 'done' || s.state === 'free'),
  };
}
