import { describe, expect, it } from 'vitest';
import { BANK, BANK_EXERCISES } from './bank';
import { answer, currentStep, plannable, proceed, startLesson, tally, write } from './player';
import type { PlayerState } from './player';
import { buildDeepLesson, buildShortLesson } from './session';

const rng = () => 0.3;
const input = { pool: BANK_EXERCISES, logs: [], rng };

describe('een korte les spelen', () => {
  it('begint met uitleg bij een nieuwe constructie en anders meteen', () => {
    expect(startLesson(buildShortLesson('ci_ne', input, true)).phase).toBe('theory');
    const s = startLesson(buildShortLesson('ci_ne', input, false));
    expect(s.phase).toBe('exercise');
  });

  it('brengt een fout terug aan het eind, en telt alleen de eerste poging', () => {
    let s = startLesson(buildShortLesson('ci_ne', input, false));
    const first = currentStep(s)!.exercise.id;
    s = answer(s, false, 'x');
    for (let i = 1; i < 10; i++) s = answer(s, true, '');
    expect(currentStep(s)).toMatchObject({ attempt: 2, exercise: { id: first } });
    s = answer(s, true, '');
    expect(s.phase).toBe('done');
    expect(tally(s.results)).toMatchObject({ count: 10, correct: 9 });
    expect(plannable(s, [])).toEqual([{ id: 'ci_ne', share: 0.9 }]);
  });

  it('blijft niet eindeloos op dezelfde oefening hangen', () => {
    let s = startLesson(buildShortLesson('ci_ne', input, false));
    let steps = 0;
    while (s.phase !== 'done') { s = answer(s, false, ''); steps++; }
    expect(steps).toBe(30);
  });
});

describe('de weekles spelen', () => {
  const play = (s: PlayerState) => {
    if (s.phase === 'exercise') return answer(s, true, '');
    if (s.phase === 'writing') return write(s, 'Ciao', true);
    return proceed(s);
  };

  it('loopt van uitleg tot en met schrijven en is dan klaar', () => {
    let s = startLesson(buildDeepLesson('futuro', BANK.futuro, [], input, []));
    const phases: string[] = [];
    for (let i = 0; i < 100 && s.phase !== 'done'; i++) { phases.push(`${s.plan.stages[s.stage].id}:${s.phase}`); s = play(s); }
    expect(s.phase).toBe('done');
    expect(phases[0]).toBe('uitleg:theory');
    expect(phases[1]).toBe('vorm:stage');
    expect(phases.at(-1)).toBe('schrijven:writing');
    expect(s.writings).toHaveLength(2);
  });

  it('gaat na opslaan en terugladen op dezelfde plek verder', () => {
    let s = startLesson(buildDeepLesson('futuro', BANK.futuro, [], input, []));
    for (let i = 0; i < 9; i++) s = play(s);
    const back = JSON.parse(JSON.stringify(s)) as PlayerState;
    expect(currentStep(back)!.exercise.id).toBe(currentStep(s)!.exercise.id);
    expect(play(back)).toEqual(play(s));
  });

  it('plant verwante constructies alleen bij als je ze al kende', () => {
    let s = startLesson(buildDeepLesson('futuro', BANK.futuro, [], input, []));
    while (s.phase !== 'done') s = play(s);
    expect(plannable(s, []).map(p => p.id)).toEqual(['futuro']);
  });
});
