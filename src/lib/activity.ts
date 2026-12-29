import { addDays, GRADE } from '@/lib/fsrs';
import type { FsrsMode } from '@/lib/fsrs';
import { dateShort, dayKeyOf, weekStart, WEEKDAYS_NL_SHORT, weekdayIndex } from '@/lib/dates';
import { kindOf } from '@/lib/streak';
import type { StudySession, Word } from '@/types/word';
import type { GrammarLog } from '@/lib/grammar/types';

/**
 * De cijfers over inspanning en tempo: hoeveel per dag, hoe vaak in één keer
 * goed, en hoe snel je woordenschat groeit. Wat het oplevert op de lange termijn
 * staat in stats.ts.
 */

export interface AnswerLog {
  cardId: string;
  mode: FsrsMode;
  grade: number;
  reviewedAt: string;
}

export interface Bar {
  key: string;
  /** Korte aslabel. */
  label: string;
  /** Voluit, voor de aanwijzer en de tabel. */
  title: string;
  words: number;
  grammar: number;
  minutes: number;
  /** Dezelfde minuten, gesplitst en niet afgerond. */
  wordMinutes: number;
  grammarMinutes: number;
  current: boolean;
}

/** Langer dan een uur per sessie is een vergeten tabblad, geen studietijd. */
const MAX_SESSION_SECONDS = 60 * 60;

function minutesOf(s: StudySession): number {
  return Math.min(s.duration, MAX_SESSION_SECONDS) / 60;
}

function fill(sessions: StudySession[], bars: Bar[], keyOf: (day: string) => string): Bar[] {
  const byKey = new Map(bars.map(b => [b.key, b]));
  for (const s of sessions) {
    const bar = byKey.get(keyOf(dayKeyOf(s.date)));
    if (!bar) continue;
    if (kindOf(s) === 'words') {
      bar.words += s.wordsStudied;
      bar.wordMinutes += minutesOf(s);
    } else {
      bar.grammar += s.wordsStudied;
      bar.grammarMinutes += minutesOf(s);
    }
  }
  for (const b of bars) b.minutes = Math.round(b.wordMinutes + b.grammarMinutes);
  return bars;
}

export function perDay(sessions: StudySession[], today: string, days = 14): Bar[] {
  const bars = Array.from({ length: days }, (_, i): Bar => {
    const key = addDays(today, i - days + 1);
    return {
      key, label: WEEKDAYS_NL_SHORT[weekdayIndex(key)], title: key === today ? 'vandaag' : dateShort(key),
      words: 0, grammar: 0, minutes: 0, wordMinutes: 0, grammarMinutes: 0, current: key === today,
    };
  });
  return fill(sessions, bars, d => d);
}

export function perWeek(sessions: StudySession[], today: string, weeks = 12): Bar[] {
  const current = weekStart(today);
  const bars = Array.from({ length: weeks }, (_, i): Bar => {
    const key = addDays(current, (i - weeks + 1) * 7);
    return {
      key, label: dateShort(key).split(' ')[0], title: `week van ${dateShort(key)}`,
      words: 0, grammar: 0, minutes: 0, wordMinutes: 0, grammarMinutes: 0, current: key === current,
    };
  });
  return fill(sessions, bars, weekStart);
}

// ─── IN ÉÉN KEER GOED ────────────────────────────────────────────────────────

export interface FirstTry {
  /** 0 tot 1, of null als er niets te meten viel. */
  share: number | null;
  count: number;
}

const share = (good: number, count: number): FirstTry => ({ share: count ? good / count : null, count });

/**
 * Van een woord telt per dag alleen de eerste getypte beurt. Een herkansing een
 * minuut later zegt niets over wat je nog wist, en een kennismaking via luisteren
 * of meerkeuze is geen herinnering.
 */
export function firstTryWords(logs: AnswerLog[], from: string, to: string): FirstTry {
  const first = new Map<string, AnswerLog>();
  for (const log of logs) {
    if (log.mode !== 'typed_nl_it' && log.mode !== 'typed_it_nl') continue;
    const day = log.reviewedAt.slice(0, 10);
    if (day < from || day > to) continue;
    const key = `${log.cardId}|${day}`;
    const seen = first.get(key);
    if (!seen || log.reviewedAt < seen.reviewedAt) first.set(key, log);
  }
  const all = [...first.values()];
  return share(all.filter(l => l.grade >= GRADE.GOOD).length, all.length);
}

export function firstTryGrammar(logs: GrammarLog[], from: string, to: string): FirstTry {
  const all = logs.filter(l => {
    const day = dayKeyOf(l.answeredAt);
    return l.attempt === 1 && day >= from && day <= to;
  });
  return share(all.filter(l => l.correct).length, all.length);
}

export interface FirstTryWeek {
  key: string;
  title: string;
  words: FirstTry;
  grammar: FirstTry;
}

export function firstTryByWeek(
  wordLogs: AnswerLog[], grammarLogs: GrammarLog[], today: string, weeks = 8,
): FirstTryWeek[] {
  const current = weekStart(today);
  return Array.from({ length: weeks }, (_, i) => {
    const key = addDays(current, (i - weeks + 1) * 7);
    const end = addDays(key, 6);
    return {
      key,
      title: key === current ? 'deze week' : `week van ${dateShort(key)}`,
      words: firstTryWords(wordLogs, key, end),
      grammar: firstTryGrammar(grammarLogs, key, end),
    };
  });
}

// ─── LEERTEMPO ───────────────────────────────────────────────────────────────

export interface Tempo {
  /** Gemiddeld per week over de laatste vier hele weken plus de lopende dagen. */
  newWordsPerWeek: number;
  minutesPerWeek: number;
  daysPerWeek: number;
  /** Woorden die in deze periode vast werden. */
  anchored: number;
  /** Zelfde periode daarvoor, om te kunnen vergelijken. */
  previous: { newWordsPerWeek: number; minutesPerWeek: number; daysPerWeek: number };
}

export interface StabilityLog {
  cardId: string;
  sBefore: number | null;
  sAfter: number;
  reviewedAt: string;
}

const WINDOW = 28;

export function tempo(
  sessions: StudySession[], logs: StabilityLog[], today: string, anchorDays: number,
): Tempo {
  const measure = (from: string, to: string) => {
    const inWindow = sessions.filter(s => {
      const day = dayKeyOf(s.date);
      return day >= from && day <= to;
    });
    // Een eerste beurt heeft geen stabiliteit vooraf; dat is een nieuw woord.
    const introduced = new Set(
      logs.filter(l => l.sBefore === null && l.reviewedAt.slice(0, 10) >= from && l.reviewedAt.slice(0, 10) <= to)
        .map(l => l.cardId),
    );
    return {
      newWordsPerWeek: Math.round(introduced.size / (WINDOW / 7)),
      minutesPerWeek: Math.round(inWindow.reduce((n, s) => n + minutesOf(s), 0) / (WINDOW / 7)),
      daysPerWeek: Math.round((new Set(inWindow.map(s => dayKeyOf(s.date))).size / (WINDOW / 7)) * 10) / 10,
    };
  };
  const from = addDays(today, -(WINDOW - 1));
  return {
    ...measure(from, today),
    anchored: new Set(
      logs.filter(l => (l.sBefore ?? 0) < anchorDays && l.sAfter >= anchorDays && l.reviewedAt.slice(0, 10) >= from)
        .map(l => l.cardId),
    ).size,
    previous: measure(addDays(from, -WINDOW), addDays(from, -1)),
  };
}

export function totals(words: Word[], sessions: StudySession[]) {
  return {
    words: words.length,
    minutes: Math.round(sessions.reduce((n, s) => n + minutesOf(s), 0)),
    exercises: sessions.filter(s => kindOf(s) !== 'words').reduce((n, s) => n + s.wordsStudied, 0),
  };
}
