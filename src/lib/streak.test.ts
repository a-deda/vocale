import { describe, expect, it } from 'vitest';
import { advanceStreak, isScioperoDay, liveStreak, weekStreak } from './streak';
import type { StudySession, UserStats } from '@/types/word';

const TODAY = '2026-12-24'; // donderdag

const stats = (over: Partial<UserStats>): UserStats => ({
  currentStreak: 5, longestStreak: 8, lastStudyDate: '2026-12-23', totalWordsLearned: 0,
  totalSessions: 0, dailyGoal: 20, streakFreezes: 0, freezesEarnedAtStreak: 0, ...over,
});

const deep = (date: string, over: Partial<StudySession> = {}): StudySession => ({
  id: date, date: `${date}T12:00:00`, wordsStudied: 30, correct: 25, incorrect: 5, duration: 1200,
  kind: 'deep', ...over,
});

describe('de dagreeks', () => {
  it('telt door na gisteren', () => {
    expect(advanceStreak(stats({}), TODAY)).toMatchObject({ streak: 6, used: 0 });
  });

  it('doet niets als vandaag al telde', () => {
    expect(advanceStreak(stats({ lastStudyDate: TODAY }), TODAY)).toBeNull();
  });

  it('dekt twee gemiste dagen met twee vrije dagen', () => {
    expect(advanceStreak(stats({ lastStudyDate: '2026-12-21', streakFreezes: 3 }), TODAY))
      .toMatchObject({ streak: 6, used: 2, scioperi: 1 });
  });

  it('begint opnieuw als er te weinig vrije dagen zijn, en maakt ze dan niet op', () => {
    expect(advanceStreak(stats({ lastStudyDate: '2026-12-20', streakFreezes: 2 }), TODAY))
      .toMatchObject({ streak: 1, used: 0, scioperi: 2, longest: 8 });
  });

  it('geeft bij zeven dagen op rij een vrije dag, één keer', () => {
    const seven = advanceStreak(stats({ currentStreak: 6 }), TODAY)!;
    expect(seven).toMatchObject({ streak: 7, scioperi: 1, earned: true, earnedAt: 7 });
    expect(advanceStreak(stats({ currentStreak: 7, streakFreezes: 1, freezesEarnedAtStreak: 7 }), TODAY))
      .toMatchObject({ earned: false, scioperi: 1 });
  });

  it('telt door vanaf een vrije dag die nog na tien dagen verdiend is', () => {
    expect(advanceStreak(stats({ currentStreak: 12, streakFreezes: 1, freezesEarnedAtStreak: 10 }), TODAY))
      .toMatchObject({ streak: 13, scioperi: 1, earned: false });
    expect(advanceStreak(stats({ currentStreak: 13, streakFreezes: 1, freezesEarnedAtStreak: 10 }), TODAY))
      .toMatchObject({ streak: 14, scioperi: 2, earned: true, earnedAt: 14 });
  });

  it('laat na een breuk opnieuw vrije dagen verdienen', () => {
    expect(advanceStreak(stats({ lastStudyDate: '2026-12-01', freezesEarnedAtStreak: 20 }), TODAY))
      .toMatchObject({ streak: 1, earnedAt: 0 });
  });

  it('gaat nooit boven de drie', () => {
    expect(advanceStreak(stats({ currentStreak: 41, streakFreezes: 3, freezesEarnedAtStreak: 35 }), TODAY))
      .toMatchObject({ streak: 42, scioperi: 3, earned: false, earnedAt: 42 });
  });

  it('laat zien dat de reeks nog leeft, gedekt wordt of voorbij is', () => {
    expect(liveStreak(stats({}), TODAY)).toEqual({ days: 5, doneToday: false, covering: 0 });
    expect(liveStreak(stats({ lastStudyDate: '2026-12-22', streakFreezes: 1 }), TODAY))
      .toEqual({ days: 5, doneToday: false, covering: 1 });
    expect(liveStreak(stats({ lastStudyDate: '2026-12-22' }), TODAY).days).toBe(0);
    expect(liveStreak(stats({ lastStudyDate: null, currentStreak: 0 }), TODAY).days).toBe(0);
  });
});

describe('de weekreeks', () => {
  it('telt aaneengesloten weken en geeft deze week nog de tijd', () => {
    expect(weekStreak([deep('2026-12-19'), deep('2026-12-12')], TODAY))
      .toEqual({ weeks: 2, longest: 2, doneThisWeek: false });
    expect(weekStreak([deep('2026-12-21'), deep('2026-12-19')], TODAY))
      .toEqual({ weeks: 2, longest: 2, doneThisWeek: true });
  });

  it('breekt op een overgeslagen week, maar onthoudt de langste', () => {
    expect(weekStreak([deep('2026-12-05'), deep('2026-11-28'), deep('2026-11-21')], TODAY))
      .toEqual({ weeks: 0, longest: 3, doneThisWeek: false });
  });

  it('telt een afgebroken weekles niet mee, en gewone lessen ook niet', () => {
    expect(weekStreak([deep('2026-12-22', { completed: false }), deep('2026-12-23', { kind: 'grammar' })], TODAY).weeks)
      .toBe(0);
  });
});

describe('sciopero op het kaartje', () => {
  const studied = new Set(['2026-12-18', '2026-12-20', '2026-12-21', '2026-12-23']);

  it('herkent een gemiste dag midden in de reeks', () => {
    expect(isScioperoDay('2026-12-22', studied, 4)).toBe(true);
    expect(isScioperoDay('2026-12-19', studied, 4)).toBe(true);
  });

  it('noemt een gemiste dag vóór de reeks geen sciopero', () => {
    expect(isScioperoDay('2026-12-19', studied, 3)).toBe(false);
    expect(isScioperoDay('2026-12-22', studied, 1)).toBe(false);
  });

  it('laat een geoefende dag en de dag na de laatste les met rust', () => {
    expect(isScioperoDay('2026-12-21', studied, 4)).toBe(false);
    expect(isScioperoDay('2026-12-24', studied, 4)).toBe(false);
  });
});
