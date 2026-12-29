import { describe, expect, it } from 'vitest';
import { buildRoute, DAY_RIDE } from './route';
import type { RouteInput } from './route';
import { rankConstructions } from '@/lib/grammar/priority';
import { firstTryWords, perDay, perWeek } from './activity';
import type { StudySession } from '@/types/word';

const TODAY = '2026-12-24'; // donderdag

const session = (over: Partial<StudySession>): StudySession => ({
  id: Math.random().toString(36), date: `${TODAY}T10:00:00`, wordsStudied: 12, correct: 10, incorrect: 2,
  duration: 300, kind: 'words', completed: true, ...over,
});

const input = (over: Partial<RouteInput> = {}): RouteInput => ({
  today: TODAY, sessions: [],
  ranking: rankConstructions({}, [], [], TODAY), picked: null, weekPick: null,
  deepDay: 5, ...over,
});

describe('wat er vandaag klaarligt', () => {
  const ride = (over: Partial<StudySession> = {}) => session({ construction: DAY_RIDE, ...over });

  it('ziet of de rit van vandaag gereden is', () => {
    const rode = (sessions: StudySession[]) => buildRoute(input({ sessions })).rode;
    expect(rode([])).toBe(false);
    expect(rode([ride()])).toBe(true);
    expect(rode([ride({ completed: false })])).toBe(false);
    expect(rode([ride({ date: '2026-12-23T10:00:00' })])).toBe(false);
    // Een snelrit of een thema is niet de rit van vandaag.
    expect(rode([session({ construction: null }), session({ construction: 'casa' })])).toBe(false);
  });

  it('houdt het onderwerp van de dag weg van dat van de week', () => {
    const route = buildRoute(input());
    expect(route.topic.id).not.toBe(route.terminus.construction);
    expect(route.topic).toMatchObject({ done: false, waits: false });
  });

  it('blijft bij het onderwerp dat je vandaag gedaan hebt', () => {
    const route = buildRoute(input({ sessions: [session({ kind: 'grammar', construction: 'ci_ne' })], picked: 'futuro' }));
    expect(route.topic).toMatchObject({ id: 'ci_ne', done: true });
    expect(buildRoute(input({ picked: 'futuro' })).topic).toMatchObject({ id: 'futuro', done: false });
  });

  it('laat grammatica voorgaan na drie oefendagen zonder', () => {
    const waits = (sessions: StudySession[]) => buildRoute(input({ sessions })).topic.waits;
    const days = ['21', '22', '23'].map(d => ride({ date: `2026-12-${d}T10:00:00` }));
    expect(waits(days)).toBe(true);
    expect(waits(days.slice(1))).toBe(false);
    expect(waits([...days, session({ kind: 'grammar', construction: 'futuro', date: '2026-12-22T10:00:00' })])).toBe(false);
  });

  it('maakt de weekles klaar vanaf de gekozen dag en rondt hem af', () => {
    expect(buildRoute(input()).terminus).toMatchObject({ ready: false, done: false });
    expect(buildRoute(input({ deepDay: 3 })).terminus.ready).toBe(true);
    expect(buildRoute(input({ deepDay: 3, sessions: [session({ kind: 'deep', construction: 'gerundio', date: '2026-12-22T10:00:00' })] })).terminus)
      .toMatchObject({ done: true, ready: false, construction: 'gerundio' });
  });
});

describe('de cijfers per dag en per week', () => {
  it('splitst woorden en oefeningen en telt afgebroken lessen mee', () => {
    const bars = perDay([session({}), session({ kind: 'grammar', wordsStudied: 10 }), session({ completed: false, wordsStudied: 3 })], TODAY);
    expect(bars).toHaveLength(14);
    expect(bars.at(-1)).toMatchObject({ words: 15, grammar: 10, minutes: 15, wordMinutes: 10, grammarMinutes: 5, current: true, label: 'do' });
  });

  it('knipt een vergeten tabblad af op een uur', () => {
    expect(perDay([session({ duration: 50_000 })], TODAY).at(-1)!.minutes).toBe(60);
  });

  it('begint weken op maandag', () => {
    const weeks = perWeek([session({ date: '2026-12-20T10:00:00' }), session({ date: '2026-12-21T10:00:00' })], TODAY);
    expect(weeks.slice(-2).map(w => w.words)).toEqual([12, 12]);
    expect(weeks.at(-1)!.key).toBe('2026-12-21');
  });

  it('kijkt bij woorden alleen naar de eerste getypte beurt van de dag', () => {
    const l = (cardId: string, time: string, grade: number, mode = 'typed_nl_it' as const) =>
      ({ cardId, mode, grade, reviewedAt: `${TODAY}T${time}` });
    const logs = [l('a', '10:05', 3), l('a', '10:00', 1), l('b', '10:01', 3), { ...l('c', '10:02', 1), mode: 'mc' as const }];
    expect(firstTryWords(logs, TODAY, TODAY)).toEqual({ share: 0.5, count: 2 });
  });
});
