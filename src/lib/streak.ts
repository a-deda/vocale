import { addDays, daysBetween } from '@/lib/fsrs';
import { dayKeyOf, weekStart } from '@/lib/dates';
import type { StudySession, UserStats } from '@/types/word';

/**
 * De dagreeks en de weekreeks.
 *
 * Eén afgemaakte korte les per dag houdt de dagreeks in leven. De weekles heeft
 * een eigen reeks, zodat een gemiste zaterdag de dagen niet wist.
 *
 * Een sciopero is een vrije dag die je vooraf verdiend hebt: elke tien dagen op
 * rij één, met drie als maximum. Mis je een dag, dan wordt hij vanzelf ingezet.
 */

export const MAX_SCIOPERI = 3;
export const SCIOPERO_INTERVAL = 10;

export interface StreakStep {
  streak: number;
  longest: number;
  scioperi: number;
  earnedAt: number;
  /** Aantal vrije dagen dat deze stap opmaakte. */
  used: number;
  earned: boolean;
}

/** De stand nadat er vandaag een les is afgemaakt. Null als vandaag al telde. */
export function advanceStreak(stats: UserStats, today: string): StreakStep | null {
  if (stats.lastStudyDate === today) return null;

  const missed = stats.lastStudyDate ? daysBetween(stats.lastStudyDate, today) - 1 : Infinity;
  const covered = missed > 0 && missed <= stats.streakFreezes;
  const continues = missed <= 0 || covered;

  const streak = continues ? stats.currentStreak + 1 : 1;
  const used = covered ? missed : 0;
  let scioperi = stats.streakFreezes - used;
  let earnedAt = streak < stats.freezesEarnedAtStreak ? 0 : stats.freezesEarnedAtStreak;

  const milestone = Math.floor(streak / SCIOPERO_INTERVAL) * SCIOPERO_INTERVAL;
  let earned = false;
  if (milestone > earnedAt) {
    earnedAt = milestone;
    if (scioperi < MAX_SCIOPERI) {
      scioperi++;
      earned = true;
    }
  }

  return { streak, longest: Math.max(stats.longestStreak, streak), scioperi, earnedAt, used, earned };
}

export interface LiveStreak {
  /** De reeks zoals hij er nu voorstaat; 0 als hij gebroken is. */
  days: number;
  doneToday: boolean;
  /** Zoveel vrije dagen gaan eraan op als je vandaag oefent. */
  covering: number;
}

/** De opgeslagen reeks is die van de laatste les; of hij nog leeft hangt van vandaag af. */
export function liveStreak(stats: UserStats, today: string): LiveStreak {
  if (!stats.lastStudyDate) return { days: 0, doneToday: false, covering: 0 };
  if (stats.lastStudyDate >= today) return { days: stats.currentStreak, doneToday: true, covering: 0 };
  const missed = daysBetween(stats.lastStudyDate, today) - 1;
  if (missed <= 0) return { days: stats.currentStreak, doneToday: false, covering: 0 };
  if (missed <= stats.streakFreezes) return { days: stats.currentStreak, doneToday: false, covering: missed };
  return { days: 0, doneToday: false, covering: 0 };
}

export function isCompleted(session: StudySession): boolean {
  return session.completed !== false;
}

export function kindOf(session: StudySession): NonNullable<StudySession['kind']> {
  return session.kind ?? 'words';
}

export interface WeekStreak {
  weeks: number;
  longest: number;
  doneThisWeek: boolean;
}

/** Hoeveel weken op rij er een weekles is afgemaakt. Deze week mag nog open staan. */
export function weekStreak(sessions: StudySession[], today: string): WeekStreak {
  const weeks = new Set(
    sessions.filter(s => kindOf(s) === 'deep' && isCompleted(s)).map(s => weekStart(dayKeyOf(s.date))),
  );
  const current = weekStart(today);
  const doneThisWeek = weeks.has(current);

  let count = 0;
  for (let w = doneThisWeek ? current : addDays(current, -7); weeks.has(w); w = addDays(w, -7)) count++;

  let longest = 0;
  for (const start of weeks) {
    if (weeks.has(addDays(start, -7))) continue;
    let run = 0;
    for (let w = start; weeks.has(w); w = addDays(w, 7)) run++;
    longest = Math.max(longest, run);
  }
  return { weeks: count, longest, doneThisWeek };
}

/**
 * Was deze gemiste dag een sciopero? De reeks telt alleen geoefende dagen. Staan er
 * na deze dag minder geoefende dagen dan de reeks lang is, dan lag hij er middenin
 * en is hij met een vrije dag opgevangen.
 */
export function isScioperoDay(day: string, studied: Set<string>, streakDays: number): boolean {
  if (streakDays === 0 || studied.has(day)) return false;
  const later = [...studied].filter(d => d > day).length;
  return later > 0 && later < streakDays;
}

/** Dagen waarop minstens één les is afgemaakt. */
export function studiedDays(sessions: StudySession[]): Set<string> {
  return new Set(sessions.filter(isCompleted).map(s => dayKeyOf(s.date)));
}
