import type { ConstructionId } from './constructions';
import type { LessonPlan, Stage, StageId } from './session';
import type { Exercise } from './types';

/**
 * Waar je bent in een les. Puur en serialiseerbaar, zodat een weekles die je
 * halverwege sluit morgen op dezelfde plek verder gaat.
 */

export interface Step {
  exercise: Exercise;
  /** 1 bij de eerste keer; hoger als de oefening binnen de les terugkomt. */
  attempt: number;
}

export interface Result {
  exercise: Exercise;
  stage: StageId;
  /** In één keer goed. */
  correct: boolean;
  answer: string;
}

export interface Writing {
  prompt: string;
  text: string;
  /** Eigen oordeel of dat van de AI. */
  ok: boolean;
}

/**
 * theory    uitleg lezen
 * stage     aankondiging van het volgende onderdeel (alleen weekles)
 * exercise  een oefening
 * writing   een vrije schrijfopdracht
 * done      klaar
 */
export type Phase = 'theory' | 'stage' | 'exercise' | 'writing' | 'done';

export interface PlayerState {
  plan: LessonPlan;
  phase: Phase;
  stage: number;
  queue: Step[];
  index: number;
  writingIndex: number;
  results: Result[];
  writings: Writing[];
}

/** Zo vaak mag een oefening binnen één les langskomen. */
const MAX_ATTEMPTS = 3;

const enter = (plan: LessonPlan, stage: number): Pick<PlayerState, 'stage' | 'queue' | 'index' | 'writingIndex'> => ({
  stage, index: 0, writingIndex: 0,
  queue: (plan.stages[stage]?.exercises ?? []).map(exercise => ({ exercise, attempt: 1 })),
});

const work = (stage: Stage): Phase => (stage.exercises.length > 0 ? 'exercise' : 'writing');

export function startLesson(plan: LessonPlan): PlayerState {
  return {
    plan, results: [], writings: [], ...enter(plan, 0),
    phase: plan.stages.length === 0 ? 'done' : plan.showTheory ? 'theory' : work(plan.stages[0]),
  };
}

export function currentStep(state: PlayerState): Step | null {
  return state.phase === 'exercise' ? state.queue[state.index] ?? null : null;
}

function nextStage(state: PlayerState): PlayerState {
  const stage = state.stage + 1;
  if (stage >= state.plan.stages.length) return { ...state, phase: 'done' };
  return { ...state, ...enter(state.plan, stage), phase: 'stage' };
}

/** Door na uitleg of een aankondiging. */
export function proceed(state: PlayerState): PlayerState {
  const stage = state.plan.stages[state.stage];
  if (state.phase === 'theory') {
    // De weekles heeft uitleg als eerste onderdeel; dat is hiermee gedaan.
    return stage.id === 'uitleg' ? nextStage(state) : { ...state, phase: work(stage) };
  }
  return state.phase === 'stage' ? { ...state, phase: work(stage) } : state;
}

export function answer(state: PlayerState, correct: boolean, text: string): PlayerState {
  const step = currentStep(state);
  if (!step) return state;

  const results = step.attempt === 1
    ? [...state.results, { exercise: step.exercise, stage: state.plan.stages[state.stage].id, correct, answer: text }]
    : state.results;
  const queue = correct || step.attempt >= MAX_ATTEMPTS
    ? state.queue
    : [...state.queue, { exercise: step.exercise, attempt: step.attempt + 1 }];
  const next = { ...state, results, queue };

  if (state.index + 1 < queue.length) return { ...next, index: state.index + 1 };
  return state.plan.stages[state.stage].writing.length > 0 ? { ...next, phase: 'writing' } : nextStage(next);
}

export function write(state: PlayerState, text: string, ok: boolean): PlayerState {
  const { writing } = state.plan.stages[state.stage];
  const task = writing[state.writingIndex];
  if (state.phase !== 'writing' || !task) return state;
  const next = { ...state, writings: text.trim() ? [...state.writings, { prompt: task.prompt, text, ok }] : state.writings };
  return state.writingIndex + 1 < writing.length
    ? { ...next, writingIndex: state.writingIndex + 1 }
    : nextStage(next);
}

export interface Tally {
  count: number;
  correct: number;
  missed: Result[];
}

export function tally(results: Result[]): Tally {
  return {
    count: results.length,
    correct: results.filter(r => r.correct).length,
    missed: results.filter(r => !r.correct),
  };
}

/** Met minder antwoorden dan dit zegt een aandeel niets over een constructie. */
const MIN_FOR_PLANNING = 3;

/**
 * Welke constructies krijgen na deze les een nieuwe datum? Het onderwerp zelf
 * altijd; andere alleen als je ze al kende en er genoeg van zag.
 */
export function plannable(state: PlayerState, known: ConstructionId[]): { id: ConstructionId; share: number }[] {
  const by = new Map<ConstructionId, Result[]>();
  for (const r of state.results) {
    const id = r.exercise.construction;
    if (id) by.set(id, [...(by.get(id) ?? []), r]);
  }
  return [...by].flatMap(([id, results]) => {
    const own = id === state.plan.construction;
    if (results.length < MIN_FOR_PLANNING || (!own && !known.includes(id))) return [];
    return [{ id, share: results.filter(r => r.correct).length / results.length }];
  });
}
