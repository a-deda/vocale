import { describe, expect, it } from 'vitest';
import { buildRoute } from './route';
import type { RouteInput } from './route';
import { rankConstructions } from '@/lib/grammar/priority';
import { lapOf } from '@/lib/ring/lap';
import { firstTryWords, perDay, perWeek } from './activity';
import type { StudySession } from '@/types/word';

const TODAY = '2026-12-24'; // donderdag

const session = (over: Partial<StudySession>): StudySession => ({
  id: Math.random().toString(36), date: `${TODAY}T10:00:00`, wordsStudied: 12, correct: 10, incorrect: 2,
  duration: 300, kind: 'words', completed: true, ...over,
});

const input = (over: Partial<RouteInput> = {}): RouteInput => ({
  today: TODAY, sessions: [], lap: null, rideCount: 12,
  ranking: rankConstructions({}, [], [], TODAY), picked: null, weekPick: null,
  openSentences: 0, practisedCount: 0, deepDay: 5, ...over,
});

describe('de lijn van vandaag', () => {
  it('begint bij de woorden en gaat dan naar grammatica', () => {
    const route = buildRoute(input());
    expect(route.stops.map(s => [s.id, s.state])).toEqual([['parole', 'next'], ['grammatica', 'open']]);
    expect(route.doneToday).toBe(false);
  });

  it('houdt het onderwerp van de dag weg van dat van de week', () => {
    const route = buildRoute(input());
    expect(route.stops[1].construction).not.toBe(route.terminus.construction);
  });

  it('schuift op als een halte gedaan is', () => {
    const route = buildRoute(input({ sessions: [session({})] }));
    expect(route.stops.map(s => s.state)).toEqual(['done', 'next']);
    expect(route.stops[0].detail).toBe('12 woorden gedaan');
    expect(route.doneToday).toBe(true);
    expect(route.finished).toBe(false);
  });

  it('telt een afgebroken les niet als gedaan', () => {
    const route = buildRoute(input({ sessions: [session({ completed: false })] }));
    expect(route.stops[0].state).toBe('next');
    expect(route.doneToday).toBe(false);
  });

  it('blijft bij het onderwerp dat je vandaag gedaan hebt', () => {
    const route = buildRoute(input({ sessions: [session({ kind: 'grammar', construction: 'ci_ne' })], picked: 'futuro' }));
    expect(route.stops[1]).toMatchObject({ construction: 'ci_ne', state: 'done' });
  });

  it('zet lesfouten op de route zodra ze er zijn, en anders een herhaling', () => {
    expect(buildRoute(input({ openSentences: 4 })).stops[2]).toMatchObject({ id: 'lezione', detail: '4 zinnen die nog niet vastzitten' });
    expect(buildRoute(input({ practisedCount: 3 })).stops[2]).toMatchObject({ id: 'ripasso' });
  });

  it('slaat de woorden over als er geen woorden zijn', () => {
    const route = buildRoute(input({ rideCount: 0 }));
    expect(route.stops.map(s => s.state)).toEqual(['free', 'next']);
  });

  it('zet de halte van de ring op de route, zonder te zeggen hoeveel er ligt', () => {
    const lap = lapOf([], ['casa', 'cucina'], TODAY);
    const [stop] = buildRoute(input({ lap })).stops;
    expect(stop).toMatchObject({ title: 'Casa', detail: 'Wonen, kamers en meubels', to: '/studeren', lap: { position: 1, size: 2, number: 1 } });
    expect(stop.reason).toBeNull();
  });

  it('houdt na een rit de naam van die halte vast', () => {
    const sessions = [session({ construction: 'casa' })];
    const [stop] = buildRoute(input({ sessions, lap: lapOf(sessions, ['casa', 'cucina'], TODAY) })).stops;
    expect(stop).toMatchObject({ title: 'Casa', state: 'done', detail: '12 woorden gedaan', to: '/halte/casa', lap: { position: 1 } });
  });

  it('heet je na een lange pauze welkom bij de halte waar je bleef', () => {
    const sessions = [session({ construction: 'casa', date: '2026-09-01T10:00:00' })];
    const [stop] = buildRoute(input({ sessions, lap: lapOf(sessions, ['casa', 'cucina'], TODAY) })).stops;
    expect(stop).toMatchObject({ title: 'Cucina', state: 'next', reason: 'De tram bleef hier op je wachten' });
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
    expect(bars.at(-1)).toMatchObject({ words: 15, grammar: 10, minutes: 15, current: true, label: 'do' });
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
