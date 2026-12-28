import { Word, StudySession } from '@/types/word';
import { addDays, wordState } from '@/lib/fsrs';
import type { FsrsMode, FsrsState, WordState } from '@/lib/fsrs';
import type { FsrsStatesMap } from '@/lib/store';

export interface StateCounts {
  lapsed:   number;
  active:   number;
  anchored: number;
  new:      number;
  total:    number;
}

export interface Rhythm {
  /** 14 dagen, oudste eerst; true = die dag geoefend. */
  days:     boolean[];
  studied:  number;
  streak:   number;
}

function statesOf(word: Word, fsrsStates: FsrsStatesMap): Partial<Record<FsrsMode, FsrsState>> {
  return fsrsStates[word.id] ?? {};
}

export function countStates(words: Word[], fsrsStates: FsrsStatesMap, today: string): StateCounts {
  const counts: StateCounts = { lapsed: 0, active: 0, anchored: 0, new: 0, total: words.length };
  for (const word of words) {
    const state: WordState = wordState(statesOf(word, fsrsStates), today);
    counts[state === 'new' ? 'new' : state]++;
  }
  return counts;
}

/** Ritme over veertien dagen: op welke dagen is er geoefend, en hoeveel op rij. */
export function rhythmOf(sessions: StudySession[], today: string, days = 14): Rhythm {
  const studiedDays = new Set(sessions.map(s => {
    const d = new Date(s.date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }));

  const window: boolean[] = [];
  for (let i = days - 1; i >= 0; i--) window.push(studiedDays.has(addDays(today, -i)));

  // Een streak die vandaag nog niet is aangevuld loopt door tot gisteren; pas
  // als ook gisteren leeg is, is het ritme gebroken.
  let streak = 0;
  let cursor = studiedDays.has(today) ? 0 : 1;
  while (studiedDays.has(addDays(today, -cursor))) {
    streak++;
    cursor++;
  }

  return { days: window, studied: window.filter(Boolean).length, streak };
}

/** Nederlandse getalnotatie: komma als decimaalteken. */
export function formatSeconds(ms: number): string {
  // Vaste spatie: de eenheid blijft bij het getal.
  return `${(ms / 1000).toFixed(1).replace('.', ',')}\u00a0s`;
}
