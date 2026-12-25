import { describe, expect, it } from 'vitest';
import { emptyFsrsState } from '@/lib/fsrs';
import { BANK, BANK_EXERCISES } from './bank';
import { allLessonExercises, diffWords, exercisesFromMistake, lessonSignals, parseLesson } from './lessons';
import { check } from './match';
import { rankConstructions } from './priority';
import { gradeForShare, progressOf, reviewConstruction } from './schedule';
import {
  buildDeepLesson, buildLessonReview, buildMix, buildShortLesson, byNeed, countExercises, historyOf, isFixed, minutesFor,
} from './session';
import type { GrammarLog } from './types';
import { isPlayable } from './validate';

const TODAY = '2026-12-24';
const rng = () => 0.42;

const row = (over: Record<string, unknown> = {}) => ({
  id: 'les-1', started_at: '2026-12-18T18:00:00', duration_s: 3600, topic: 'Reizen', status: 'done',
  analysis: {
    summary: 'Over reizen.',
    errors: [
      { said: 'Vorrei che tu vieni con noi', correct: 'Vorrei che tu venissi con noi', explanation: 'Na vorrei che.', category: 'congiuntivo', construction: 'congiuntivo_imperfetto' },
      { said: 'Sono andato a Italia', correct: 'Sono andato in Italia', explanation: 'Landen: in.', category: 'voorzetsel', construction: null },
      { said: 'gelijk', correct: 'Gelijk!', explanation: '', category: 'overig', construction: null },
    ],
    avoided: [{ construction: 'condizionale_presente', moment: 'Voglio un caffè', could_say: 'Vorrei un caffè, per favore.' }],
    used_well: [{ construction: 'futuro', example: 'Partirò domani' }, { construction: 'bestaat_niet', example: 'x' }],
    words: [{ it: 'il biglietto', nl: 'het kaartje', pos: 'zn', example_it: null, notes: null }, { it: '', nl: 'leeg' }],
    focus: [{ title: 'Vorrei', how: 'Gebruik het vaker.', example_it: 'Vorrei pagare.' }],
  },
  ...over,
});

const log = (over: Partial<GrammarLog>): GrammarLog => ({
  id: Math.random().toString(36), construction: 'ci_ne', exerciseId: 'x', source: 'bank', kind: 'gap',
  correct: true, attempt: 1, answer: '', responseMs: 4000, answeredAt: '2026-12-10T10:00:00', ...over,
});

describe('lessen uit aiuto lezen', () => {
  it('neemt over wat klopt en laat de rest weg', () => {
    const lesson = parseLesson(row())!;
    expect(lesson).toMatchObject({ date: '2026-12-18', minutes: 60, topic: 'Reizen' });
    // De derde "fout" verschilt alleen in hoofdletter en leesteken.
    expect(lesson.errors).toHaveLength(2);
    expect(lesson.errors[1].construction).toBe('preposizioni');
    expect(lesson.usedWell).toHaveLength(1);
    expect(lesson.words).toHaveLength(1);
  });

  it.each([[{ analysis: null }], [{ analysis: 'kapot' }], [{ started_at: null }]])('slaat een onbruikbare rij over: %o', (over) => {
    expect(parseLesson(row(over))).toBeNull();
  });

  it('valt niet om over rare velden', () => {
    const lesson = parseLesson(row({ analysis: { errors: 'x', avoided: [null, 3], words: {}, focus: undefined } }))!;
    expect(lesson.errors).toEqual([]);
    expect(allLessonExercises([lesson])).toEqual([]);
  });

  it('vindt het stuk waar de zinnen uiteenlopen', () => {
    expect(diffWords('Vorrei che tu vieni con noi', 'Vorrei che tu venissi con noi'))
      .toEqual({ before: ['Vorrei', 'che', 'tu'], wrong: ['vieni'], right: ['venissi'], after: ['con', 'noi'] });
  });

  it('maakt van een fout een invuloefening en een verbeteroefening', () => {
    const items = allLessonExercises([parseLesson(row())!]);
    const [gap, fix] = items;
    expect(gap).toMatchObject({ kind: 'gap', prompt: 'Vorrei che tu ___ con noi', answer: 'venissi', hint: 'je zei: vieni' });
    expect(fix).toMatchObject({ kind: 'transform', prompt: 'Vorrei che tu vieni con noi', answer: 'Vorrei che tu venissi con noi' });
    expect(check('vieni', gap.accept).verdict).toBe('wrong');
    expect(items.every(isPlayable)).toBe(true);
    expect(items.find(i => i.kind === 'order')).toMatchObject({ answer: 'Vorrei un caffè per favore', construction: 'condizionale_presente' });
  });

  it('houdt dezelfde sleutel als de les opnieuw geanalyseerd wordt', () => {
    const a = allLessonExercises([parseLesson(row())!]).map(e => e.id);
    const b = allLessonExercises([parseLesson(row({ id: 'andere-rij' }))!]).map(e => e.id);
    expect(a).toEqual(b);
    expect(allLessonExercises([parseLesson(row())!, parseLesson(row({ id: 'les-2' }))!])).toHaveLength(a.length);
  });

  it('laat leestekens op de open plek staan en haakjes niet als patroon gelden', () => {
    const [gap] = exercisesFromMistake(
      { key: 'k', said: 'Ieri ho andato (al mare)', correct: 'Ieri sono andato (al mare).', explanation: '', construction: null }, 'own', 'x');
    expect(gap.prompt).toBe('Ieri ___ andato al mare.');
    expect(gap.answer).toBe('sono');
  });
});

describe('de planning per constructie', () => {
  it('geeft een hoger cijfer bij meer in één keer goed', () => {
    const shares = [0.3, 0.6, 0.8, 0.95, 1].map(gradeForShare);
    expect(shares).toEqual([...shares].sort((a, b) => a - b));
    expect(gradeForShare(0.3)).toBe(1);
  });

  it('plant nooit verder dan 45 dagen vooruit', () => {
    let state = emptyFsrsState();
    let day = '2026-01-01';
    for (let i = 0; i < 8; i++) {
      state = reviewConstruction(state, 1, day);
      day = state.dueDate!;
    }
    expect(state.stability).toBeGreaterThan(45);
    expect(new Date(state.dueDate!).getTime() - new Date(state.lastReviewedAt!.slice(0, 10)).getTime())
      .toBeLessThanOrEqual(45 * 86_400_000);
  });

  it('herkent nieuw, terug, onderweg en zeker', () => {
    expect(progressOf(undefined, TODAY)).toBe('nieuw');
    const s = { stability: 5, difficulty: 5, dueDate: TODAY, lastReviewedAt: '2026-12-19T10:00:00Z' };
    expect(progressOf(s, TODAY)).toBe('terug');
    expect(progressOf({ ...s, dueDate: '2026-12-29' }, TODAY)).toBe('onderweg');
    expect(progressOf({ ...s, stability: 30, dueDate: '2027-01-20' }, TODAY)).toBe('zeker');
  });
});

describe('wat is vandaag de moeite waard', () => {
  const signals = lessonSignals([parseLesson(row())!]);

  it('zet wat je in de les ontweek bovenaan', () => {
    const [first] = rankConstructions({}, [], signals, TODAY);
    expect(first).toMatchObject({ id: 'condizionale_presente', reason: 'Eén keer ontweken in je lessen' });
  });

  it('laat goed gebruikte constructies zakken', () => {
    const ranked = rankConstructions({}, [], signals, TODAY).map(r => r.id);
    expect(ranked.indexOf('futuro')).toBe(ranked.length - 1);
  });

  it('zet wat je vandaag al deed onderaan en gisteren lager', () => {
    const today = rankConstructions({}, [log({ construction: 'condizionale_presente', answeredAt: `${TODAY}T09:00:00` })], signals, TODAY);
    expect(today.at(-1)!.id).toBe('condizionale_presente');
  });

  it('laat een lessignaal uitdoven door ermee te oefenen', () => {
    const worked = ['19', '20', '21', '22'].map(d => log({ construction: 'condizionale_presente', answeredAt: `2026-12-${d}T09:00:00` }));
    const need = (logs: GrammarLog[]) => rankConstructions({}, logs, signals, TODAY).find(r => r.id === 'condizionale_presente')!.lessonNeed;
    expect(need(worked)).toBeLessThan(need([]) / 10);
  });

  it('begint zonder geschiedenis bij het begin van de netkaart', () => {
    expect(rankConstructions({}, [], [], TODAY)[0]).toMatchObject({ id: 'congiuntivo_presente', reason: 'Nog niet geoefend' });
  });

  it('noemt een lage score als reden', () => {
    const logs = Array.from({ length: 10 }, (_, i) => log({ correct: i < 3, answeredAt: `2026-12-1${i % 3}T10:0${i}:00` }));
    const state = { ci_ne: { stability: 3, difficulty: 5, dueDate: '2026-12-20', lastReviewedAt: '2026-12-12T10:00:00Z' } };
    expect(rankConstructions(state, logs, [], TODAY)[0]).toMatchObject({ id: 'ci_ne', reason: '30% in één keer goed' });
  });
});

describe('lessen samenstellen', () => {
  const pool = BANK_EXERCISES;

  it('bouwt een korte les van tien, van makkelijk naar moeilijk, over één onderwerp', () => {
    const plan = buildShortLesson('ci_ne', { pool, logs: [], rng }, false);
    const items = plan.stages[0].exercises;
    expect(items).toHaveLength(10);
    expect(items.every(e => e.construction === 'ci_ne')).toBe(true);
    expect(items[0].kind).toBe('choose');
    expect(items.at(-1)!.kind).toBe('translate');
    expect(new Set(items.map(e => e.id)).size).toBe(10);
    expect(minutesFor(plan)).toBeLessThanOrEqual(7);
  });

  it('kan voor elke constructie een korte en een diepe les maken', () => {
    for (const m of Object.values(BANK)) {
      expect(buildShortLesson(m.id, { pool, logs: [], rng }, true).stages[0].exercises, m.id).toHaveLength(10);
      const deep = buildDeepLesson(m.id, m, [], { pool, logs: [], rng }, []);
      expect(countExercises(deep), m.id).toBeGreaterThanOrEqual(20);
      expect(minutesFor(deep), m.id).toBeGreaterThanOrEqual(15);
      expect(minutesFor(deep), m.id).toBeLessThanOrEqual(30);
      const ids = deep.stages.flatMap(s => s.exercises.map(e => e.id));
      expect(new Set(ids).size, m.id).toBe(ids.length);
    }
  });

  it('brengt eerst terug wat de vorige keer misging, dan wat je nooit zag', () => {
    const own = BANK.ci_ne.exercises;
    const logs = [
      ...own.slice(0, 5).map(e => log({ exerciseId: e.id })),
      log({ exerciseId: own[7].id, correct: false }),
    ];
    const ordered = byNeed(own, logs, rng);
    expect(ordered[0].id).toBe(own[7].id);
    expect(ordered.slice(-5).map(e => e.id).sort()).toEqual(own.slice(0, 5).map(e => e.id).sort());
  });

  it('neemt in de weekles je eigen lesfouten mee', () => {
    const items = allLessonExercises([parseLesson(row())!]);
    const plan = buildDeepLesson('congiuntivo_imperfetto', BANK.congiuntivo_imperfetto, items, { pool: [...pool, ...items], logs: [], rng }, []);
    const les = plan.stages.find(s => s.id === 'les')!;
    expect(les.exercises.length).toBeGreaterThanOrEqual(3);
    expect(les.exercises[0].construction).toBe('congiuntivo_imperfetto');
    expect(plan.stages.map(s => s.id)).toEqual(['uitleg', 'vorm', 'gebruik', 'vertalen', 'les', 'door-elkaar', 'schrijven']);
  });

  it('laat een lesfout vallen zodra die twee dagen goed ging', () => {
    const items = allLessonExercises([parseLesson(row())!]);
    const id = items[0].id;
    const logs = [
      log({ exerciseId: id, answeredAt: '2026-12-19T10:00:00' }),
      log({ exerciseId: id, answeredAt: '2026-12-20T10:00:00' }),
    ];
    expect(isFixed(historyOf(logs.slice(0, 1)), id)).toBe(false);
    expect(isFixed(historyOf(logs), id)).toBe(true);
    const plan = buildLessonReview(items, pool, logs, rng);
    expect(plan.stages[0].exercises.some(e => e.id === id)).toBe(false);
    expect(plan.stages[0].exercises).toHaveLength(10);
  });

  it('wisselt bij door elkaar van onderwerp', () => {
    const items = buildMix(['ci_ne', 'futuro', 'gerundio'], { pool, logs: [], rng }).stages[0].exercises;
    expect(items).toHaveLength(10);
    for (let i = 1; i < 9; i++) expect(items[i].construction).not.toBe(items[i - 1].construction);
  });
});
