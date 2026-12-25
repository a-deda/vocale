import { buildSession } from '@/lib/fsrs';
import type { FsrsMode, FsrsState } from '@/lib/fsrs';
import { dayKeyOf, weekStart, weekdayIndex } from '@/lib/dates';
import { isCompleted, kindOf, weekStreak } from '@/lib/streak';
import type { SessionKind, StudySession } from '@/types/word';
import { construction, isConstructionId } from '@/lib/grammar/constructions';
import type { ConstructionId } from '@/lib/grammar/constructions';
import type { Ranked } from '@/lib/grammar/priority';

/**
 * De lijn van vandaag.
 *
 * Drie haltes: woorden, één constructie, en iets uit je lessen of door elkaar.
 * De eerste die je afmaakt houdt je dagreeks in leven, de rest is meegenomen. Aan
 * het eind van de week ligt het eindpunt: de weekles.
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
  to: string;
  construction?: ConstructionId;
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

/** Zoveel seconden kost een woord gemiddeld, herkansingen meegerekend. */
const SECONDS_PER_WORD = 11;

/** Ruwe duur van een woordles. */
export const wordMinutes = (count: number): number => Math.max(1, Math.round((count * SECONDS_PER_WORD) / 60));

export interface RouteInput {
  today: string;
  sessions: StudySession[];
  wordStates: Record<string, Partial<Record<FsrsMode, FsrsState>>>;
  dailyGoal: number;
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

  const wordCount = buildSession(input.wordStates, today, input.dailyGoal).length;
  const wordsDone = sessionsOn(sessions, today, ['words']).reduce((n, s) => n + s.wordsStudied, 0);

  const drafts: (Omit<Stop, 'state'> & { done: boolean; empty: boolean })[] = [
    {
      id: 'parole', title: 'Parole', construction: undefined,
      detail: wordsDone > 0
        ? `${wordsDone} ${wordsDone === 1 ? 'woord' : 'woorden'} gedaan`
        : wordCount > 0
          ? `${wordCount} ${wordCount === 1 ? 'woord' : 'woorden'} aan de beurt`
          : 'Niets aan de beurt',
      reason: null,
      minutes: wordMinutes(wordCount),
      to: '/studeren',
      done: wordsDone > 0, empty: wordCount === 0,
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
