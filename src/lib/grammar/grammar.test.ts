import { describe, expect, it } from 'vitest';
import { emptyFsrsState } from '@/lib/fsrs';
import { BANK, BANK_EXERCISES } from './bank';
import { diffParts, overlap, recognisable } from './diff';
import { allLessonExercises, exercisesFromMistake, isClear, lessonSignals, parseLesson } from './lessons';
import type { Mistake } from './lessons';
import { check } from './match';
import { rankConstructions } from './priority';
import { gradeForShare, progressOf, reviewConstruction } from './schedule';
import {
  buildDeepLesson, buildLessonReview, buildLevelCheck, buildMix, buildShortLesson, byNeed, countExercises, historyOf, isFixed,
  minutesFor, openPoints, pickForTopic,
} from './session';
import type { GrammarLog } from './types';
import { isPlayable } from './validate';
import { construction, CONSTRUCTIONS } from './constructions';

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
    avoided: [{ construction: 'condizionale_presente', moment: 'Voglio voglio un caffè', could_say: 'Vorrei un caffè, per favore.', nl: 'Ik wil graag een koffie, alstublieft.' }],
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

  it('laat nergens een hapering zien, ook niet in wat goed ging', () => {
    const lesson = parseLesson(row({ analysis: {
      errors: [
        { said: 'ehm abbiamo abbiamo prenotato una una albergo', correct: 'abbiamo prenotato un albergo', category: 'lidwoord' },
        // Zonder het gestamel is dit gewoon goed Italiaans.
        { said: 'Il treno parte parte alle otto', correct: 'Il treno parte alle otto', category: 'overig' },
        { said: 'Ieri molto freddo a noi', correct: 'Ieri era molto freddo', explanation: 'Waarschijnlijk een transcriptiefout.' },
      ],
      avoided: [{ construction: 'futuro', moment: 'Domani vado, vado al... Alla spiaggia', could_say: 'domani andrò alla spiaggia' }],
      used_well: [{ construction: 'ci_ne', example: 'Ne ne ho due' }],
    } }))!;
    expect(lesson.errors.map(e => [e.said, e.correct])).toEqual([['Abbiamo prenotato una albergo', 'Abbiamo prenotato un albergo']]);
    expect(lesson.avoided[0]).toMatchObject({ moment: 'Domani vado alla spiaggia', couldSay: 'Domani andrò alla spiaggia' });
    expect(lesson.usedWell[0].example).toBe('Ne ho due');
  });

  it('toont een oude fout alleen als je ziet wat er mis was, maar telt hem wel mee', () => {
    const errors = [
      { said: 'Vado al scuola', correct: 'Vado a scuola', construction: 'preposizioni' },
      { said: 'Il gatto che... No, il cane di Marta', correct: 'Il cane di Marta che abbaia', construction: 'pronomi_relativi' },
      { said: 'Sempre io mangio dopo', correct: 'Di solito ceno più tardi', construction: null },
    ];
    const lesson = parseLesson(row({ analysis: { errors, avoided: [{ construction: 'futuro', moment: 'Domani noi... Boh, il treno', could_say: 'Partiremo domani' }] } }))!;
    expect(lesson.errors.map(isClear)).toEqual([true, false, false]);
    expect(lessonSignals([lesson]).map(s => s.construction)).toEqual(['futuro', 'preposizioni', 'pronomi_relativi']);
    expect(lesson.avoided[0].moment).toBe('');
    // Met een vertaling erbij is ook een heel andere zin te volgen.
    expect(isClear({ ...lesson.errors[2], nl: 'Meestal eet ik later' })).toBe(true);
  });

  it('zet twee zinnen naast elkaar en vindt elk verschil apart', () => {
    expect(diffParts('Questo casa delle nonni è bello', 'Questa casa dei nonni è bella').filter(p => !p.same))
      .toEqual([
        { same: false, wrong: ['Questo'], right: ['Questa'] },
        { same: false, wrong: ['delle'], right: ['dei'] },
        { same: false, wrong: ['bello'], right: ['bella'] },
      ]);
    expect(overlap(diffParts('Ciao, a domani!', 'ciao a domani'))).toBe(1);
    expect(overlap(diffParts('Uno due', 'Tre quattro'))).toBe(0);
    expect(recognisable(diffParts('Il mela è rosso', 'La mela è rossa'))).toBe(true);
    // Eén plek anders, al zijn het twee woorden tegen één.
    expect(recognisable(diffParts("C'è un altro strada", "C'è un'altra strada"))).toBe(true);
    // Een d erbij is geen verschil.
    expect(overlap(diffParts('Provo ad aprire la porta', 'Provo a aprire la porta'))).toBe(1);
    expect(recognisable(diffParts('Il pane finito', 'Non abbiamo più pane'))).toBe(false);
  });

  it('haalt je fout uit het citaat als de analyse hem weg poetste', () => {
    const correct = 'Ho trovato una sedia comoda.';
    const read = (quote: string, said = correct) => parseLesson(row({ analysis: { errors: [{ quote, said, correct, nl: 'Ik heb een fijne stoel gevonden.' }] } }))!.errors.map(e => e.said);
    expect(read('ho ho trovato un 1 sedia sedia comoda')).toEqual(['Ho trovato un sedia comoda']);
    // Stond hij er wel, dan blijft die zin staan.
    expect(read('ho ho trovato un 1 sedia', 'Ho trovato un sedia comoda.')).toEqual(['Ho trovato un sedia comoda.']);
    // Ook in het citaat geen fout, hooguit iets extra's: dan is er niets te oefenen.
    expect(read('ho ho trovato una sedia comoda')).toEqual([]);
    expect(read('ieri ho trovato una sedia comoda')).toEqual([]);
    expect(read('')).toEqual([]);
  });

  it('houdt dezelfde sleutel als de les opnieuw geanalyseerd wordt', () => {
    const a = allLessonExercises([parseLesson(row())!]).map(e => e.id);
    const b = allLessonExercises([parseLesson(row({ id: 'andere-rij' }))!]).map(e => e.id);
    expect(a).toEqual(b);
    expect(allLessonExercises([parseLesson(row())!, parseLesson(row({ id: 'les-2' }))!])).toHaveLength(a.length);
  });
});

describe('oefeningen uit een fout', () => {
  const mistake = (over: Partial<Mistake> = {}): Mistake => ({
    key: 'k', said: 'Vorrei che tu vieni con noi', correct: 'Vorrei che tu venissi con noi', nl: 'Ik zou willen dat je met ons meegaat',
    explanation: 'Na vorrei che.', category: 'congiuntivo', construction: 'congiuntivo_imperfetto', ...over,
  });
  const drill = { sentence: 'Mi piacerebbe che lui ____ più spesso.', answer: 'chiamasse', hint: 'chiamare', nl: 'Ik zou het fijn vinden als hij vaker belde.' };
  const make = (over: Partial<Mistake> = {}, source: 'lesson' | 'own' = 'lesson') => exercisesFromMistake(mistake(over), source, 'Uit je les');

  it('vraagt het foute stukje, met wat je zei, waar het om gaat en wat je wilde zeggen', () => {
    const [gap] = make();
    expect(gap).toMatchObject({
      kind: 'gap', prompt: 'Vorrei che tu ___ con noi', answer: 'venissi',
      hint: 'je zei ‘vieni’, let op de congiuntivo', nl: 'Ik zou willen dat je met ons meegaat',
    });
    expect(check('vieni', gap.accept).verdict).toBe('wrong');
  });

  it('oefent daarna dezelfde regel in een nieuwe zin', () => {
    const parsed = parseLesson(row({ analysis: { errors: [{ ...mistake(), drill }] } }))!;
    const [gap, fresh, ...rest] = allLessonExercises([parsed]);
    expect(rest).toEqual([]);
    expect(gap.answer).toBe('venissi');
    expect(fresh).toMatchObject({
      kind: 'gap', prompt: 'Mi piacerebbe che lui ___ più spesso.', answer: 'chiamasse', hint: 'chiamare', origin: 'Nieuwe zin bij een lesfout',
    });
  });

  it('legt een nieuwe zin uit aan die zin zelf, of zegt dat de uitleg over je les gaat', () => {
    expect(make({ drill })[1].why).toBe('In je les: Na vorrei che.');
    expect(make({ drill: { ...drill, why: 'Na mi piacerebbe che.' } })[1].why).toBe('Na mi piacerebbe che.');
    expect(make({ drill, explanation: '' })[1].why).toBeUndefined();
  });

  it('geeft bij woordkeuze de eerste letter, want daar past vaak meer', () => {
    const [own, fresh] = make({
      said: 'La minestra è forte', correct: 'La minestra è piccante', nl: 'De soep is pittig', category: 'woordkeuze', construction: null,
      drill: { sentence: 'Questa salsa è troppo ___.', answer: 'piccante', hint: 'pittig', nl: 'Deze saus is te pittig.' },
    });
    expect(own.hint).toBe('je zei ‘forte’, begint met ‘p’');
    expect(fresh.hint).toBe('pittig, begint met ‘p’');
    // Noemt de aanwijzing het woord al, dan is er niets te raden.
    expect(make({ category: 'woordkeuze', drill: { ...drill, answer: 'piccante', hint: 'forte of piccante' } })[1].hint).toBe('forte of piccante');
  });

  it.each([
    [{ ...drill, sentence: 'Zonder open plek.' }],
    [{ ...drill, answer: '' }],
    [{ ...drill, nl: 42 }],
    ['kapot'],
  ])('valt terug op je eigen zin als de nieuwe zin niet deugt: %o', (broken) => {
    const parsed = parseLesson(row({ analysis: { errors: [{ ...mistake(), drill: broken }] } }))!;
    expect(allLessonExercises([parsed]).map(e => e.kind)).toEqual(['gap', 'transform']);
  });

  it('zegt bij de hele zin wat er niet klopt', () => {
    expect(make()[1]).toMatchObject({
      kind: 'transform', prompt: 'Vorrei che tu vieni con noi', hint: 'Eén ding klopt niet: de congiuntivo', answer: 'Vorrei che tu venissi con noi',
    });
    expect(make({ category: undefined, construction: null })[1].hint).toBe('Eén ding klopt niet');
  });

  it('maakt van twee verschillen twee open plekken, en vraagt niet naar één ding', () => {
    const items = make({ said: 'Questo casa delle nonni è molto grande', correct: 'Questa casa dei nonni è molto grande', category: 'geslacht/getal' });
    expect(items.map(e => [e.prompt, e.answer])).toEqual([
      ['___ casa dei nonni è molto grande', 'Questa'],
      ['Questa casa ___ nonni è molto grande', 'dei'],
    ]);
    expect(new Set(items.map(e => e.id)).size).toBe(2);
  });

  it('zegt het als er iets ontbrak', () => {
    expect(make({ said: 'Non voglia di uscire', correct: 'Non ho voglia di uscire', category: 'werkwoordsvorm' })[0])
      .toMatchObject({ prompt: 'Non ___ voglia di uscire', hint: 'hier ontbrak iets, let op de werkwoordsvorm', answer: 'ho' });
  });

  it('vraagt een zin die helemaal anders moest vanuit het Nederlands, en zonder Nederlands niet', () => {
    const rewrite = { said: 'La gente parla di museo no aperto', correct: 'Dicono che il museo sia chiuso' };
    expect(make({ ...rewrite, nl: 'Ze zeggen dat het museum dicht is' })).toMatchObject([
      { kind: 'translate', prompt: 'Ze zeggen dat het museum dicht is', hint: 'Je zei ‘La gente parla di museo no aperto’, let op de congiuntivo', answer: 'Dicono che il museo sia chiuso' },
    ]);
    expect(make({ ...rewrite, nl: undefined })).toEqual([]);
    // Wat je zelf invoerde, verdwijnt niet stilletjes.
    expect(make({ ...rewrite, nl: undefined }, 'own')).toMatchObject([{ kind: 'transform', hint: 'Dit kan beter' }]);
  });

  it('laat leestekens op de open plek staan en haakjes niet als patroon gelden', () => {
    const [gap] = make({ said: 'Ieri ho andato (al mare)', correct: 'Ieri sono andato (al mare).', category: '', construction: null }, 'own');
    expect(gap).toMatchObject({ prompt: 'Ieri ___ andato al mare.', answer: 'sono', hint: 'je zei ‘ho’' });
  });

  it('laat een ontweken zin alleen leggen als je weet wat je moet zeggen', () => {
    const [order] = allLessonExercises([parseLesson(row())!]).filter(e => e.kind === 'order');
    expect(order).toMatchObject({
      prompt: 'Ik wil graag een koffie, alstublieft.', hint: 'Met condizionale presente', answer: 'Vorrei un caffè per favore', construction: 'condizionale_presente',
    });
    const old = parseLesson(row({ analysis: { avoided: [{ construction: 'condizionale_presente', moment: 'Voglio un caffè', could_say: 'Vorrei un caffè' }] } }))!;
    expect(old.avoided).toHaveLength(1);
    expect(allLessonExercises([old])).toEqual([]);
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

  it('laat een lesfout vallen zodra die drie dagen goed ging', () => {
    const items = allLessonExercises([parseLesson(row())!]);
    const id = items[0].id;
    const logs = [
      log({ exerciseId: id, answeredAt: '2026-12-18T10:00:00' }),
      log({ exerciseId: id, answeredAt: '2026-12-19T10:00:00' }),
      log({ exerciseId: id, answeredAt: '2026-12-20T10:00:00' }),
    ];
    expect(isFixed(historyOf(logs.slice(0, 2)), id)).toBe(false);
    expect(isFixed(historyOf(logs), id)).toBe(true);
    const plan = buildLessonReview(items, pool, logs, rng);
    expect(plan.stages[0].exercises.some(e => e.id === id)).toBe(false);
    expect(plan.stages[0].exercises).toHaveLength(10);
  });

  it('laat je eerst je eigen zin rechtzetten en geeft daarna pas de nieuwe', () => {
    const drill = (answer: string) => ({ sentence: `Oggi ___ ${answer.length} ore.`, answer, hint: 'hint', nl: 'Vandaag.' });
    const errors = ['pane', 'latte', 'burro', 'sale'].map(w => ({
      said: `Vorrei comprare la ${w} fresca`, correct: `Vorrei comprare il ${w} fresca`, category: 'lidwoord', drill: drill(w),
    }));
    const items = allLessonExercises([parseLesson(row({ analysis: { errors } }))!]);
    for (let seed = 1; seed <= 25; seed++) {
      let n = seed;
      const ids = buildLessonReview(items, [], [], () => (n = (n * 16807) % 2147483647) / 2147483647).stages[0].exercises.map(e => e.id);
      expect(ids).toHaveLength(8);
      for (const id of ids.filter(i => i.endsWith('_g'))) expect(ids.indexOf(id)).toBeLessThan(ids.indexOf(id.replace(/g$/, 'd')));
    }
  });

  it('wisselt bij door elkaar van onderwerp', () => {
    const items = buildMix(['ci_ne', 'futuro', 'gerundio'], { pool, logs: [], rng }).stages[0].exercises;
    expect(items).toHaveLength(10);
    for (let i = 1; i < 9; i++) expect(items[i].construction).not.toBe(items[i - 1].construction);
  });
});

describe('grammatica in de rit van vandaag', () => {
  it('neemt een paar vragen over één onderwerp, van makkelijk naar moeilijk', () => {
    for (const first of [true, false]) {
      const items = pickForTopic('futuro', { pool: BANK_EXERCISES, logs: [], rng }, 6, first);
      expect(items).toHaveLength(6);
      expect(new Set(items.map(e => e.id)).size).toBe(6);
      expect(items.every(e => e.construction === 'futuro')).toBe(true);
    }
  });

  it('zet lespunten van de laatste les voorop, één vraag per fout', () => {
    const errors = [{ said: 'Ho andato al mare ieri', correct: 'Sono andato al mare ieri', explanation: '', category: 'hulpwerkwoord', construction: 'passato_prossimo' }];
    const old = parseLesson(row({ id: 'oud', started_at: '2026-11-01T18:00:00', analysis: { errors } }))!;
    const last = parseLesson(row({ id: 'nieuw' }))!;
    const items = allLessonExercises([last, old]);
    const fresh = [...last.errors, ...last.avoided].length;
    for (const [lesson, first] of [[last, 0], [old, fresh]] as const) {
      const keys = new Set([...lesson.errors, ...lesson.avoided].map(e => e.key));
      const points = openPoints(items, keys, [], TODAY, rng);
      expect(points).toHaveLength(fresh + 1);
      expect(points.findIndex(e => e.id.includes(old.errors[0].key))).toBe(first ? 0 : fresh);
    }
  });

  it('vraagt een lespunt niet twee keer op één dag, en laat het los na drie goede dagen', () => {
    const lesson = parseLesson(row())!;
    const items = allLessonExercises([lesson]);
    const [point] = openPoints(items, new Set(), [], TODAY, rng);
    const right = (day: string) => log({ exerciseId: point.id, answeredAt: `${day}T10:00:00` });
    const has = (logs: GrammarLog[], today = TODAY) => openPoints(items, new Set(), logs, today, rng).some(e => e.id === point.id);
    expect(has([right(TODAY)])).toBe(false);
    expect(has(['2026-12-20', '2026-12-21', '2026-12-22'].map(right))).toBe(false);
  });
});

describe('het niveau meten', () => {
  it('stelt over elk onderwerp één vraag zonder keuzes, van A2 naar B2', () => {
    const ids = CONSTRUCTIONS.map(c => c.id);
    const plan = buildLevelCheck(ids, { pool: BANK_EXERCISES, logs: [], rng: Math.random });
    const [{ exercises }] = plan.stages;
    expect(exercises.map(e => e.construction).sort()).toEqual([...ids].sort());
    expect(exercises.some(e => e.kind === 'choose' || e.kind === 'order')).toBe(false);
    const levels = exercises.map(e => construction(e.construction!).level);
    expect(levels).toEqual([...levels].sort());
  });

  it('kiest de vraag die je het langst niet zag', () => {
    const pool = BANK_EXERCISES.filter(e => e.construction === 'futuro' && ['gap', 'transform', 'translate'].includes(e.kind));
    const logs = pool.slice(1).map(e => log({ exerciseId: e.id, construction: 'futuro' }));
    expect(buildLevelCheck(['futuro'], { pool, logs, rng: Math.random }).stages[0].exercises[0].id).toBe(pool[0].id);
  });
});
