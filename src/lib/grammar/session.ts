import { dayKeyOf } from '@/lib/dates';
import { construction as info, constructionsOnLine } from './constructions';
import type { ConstructionId } from './constructions';
import { isDrill, keyOf, rootOf } from './lessons';
import type { ConstructionModule, Exercise, ExerciseKind, GrammarLog, Theory, WritingPrompt } from './types';

/**
 * Het samenstellen van lessen.
 *
 * Kort: tien oefeningen, een minuut of vijf. Diep: een les van twintig tot
 * vijfentwintig minuten die in stappen opbouwt van herkennen naar zelf schrijven.
 * Alles hier is puur; de speler houdt bij waar je bent.
 */

export type LessonType = 'grammar' | 'lesson' | 'mix' | 'deep' | 'level';

export type StageId = 'uitleg' | 'vorm' | 'gebruik' | 'vertalen' | 'les' | 'door-elkaar' | 'woorden' | 'schrijven';

export interface Stage {
  id: StageId;
  title: string;
  intro: string;
  exercises: Exercise[];
  writing: WritingPrompt[];
}

export interface LessonPlan {
  type: LessonType;
  /** Het onderwerp; null bij een gemengde les. */
  construction: ConstructionId | null;
  title: string;
  stages: Stage[];
  /** Bij een eerste kennismaking hoort de uitleg ervoor. */
  showTheory: boolean;
}

export const SHORT_LESSON = 10;

type Rng = () => number;

function shuffle<T>(items: T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

interface History {
  /** Dag en tijd waarop de oefening het laatst langskwam. */
  last: string;
  /** Ging het de laatste keer in één keer goed? */
  correct: boolean;
  /** Op zoveel verschillende dagen in één keer goed. */
  goodDays: number;
}

export function historyOf(logs: GrammarLog[]): Map<string, History> {
  const byExercise = new Map<string, GrammarLog[]>();
  for (const log of logs) {
    if (log.attempt !== 1) continue;
    const list = byExercise.get(log.exerciseId);
    if (list) list.push(log);
    else byExercise.set(log.exerciseId, [log]);
  }
  const out = new Map<string, History>();
  for (const [id, list] of byExercise) {
    list.sort((a, b) => b.answeredAt.localeCompare(a.answeredAt));
    out.set(id, {
      last: list[0].answeredAt,
      correct: list[0].correct,
      goodDays: new Set(list.filter(l => l.correct).map(l => dayKeyOf(l.answeredAt))).size,
    });
  }
  return out;
}

/** Zoveel dagen in één keer goed, en een lesfout geldt als afgeleerd. */
export const FIXED_AFTER_DAYS = 3;

export function isFixed(history: Map<string, History>, exerciseId: string): boolean {
  const h = history.get(exerciseId);
  return !!h && h.correct && h.goodDays >= FIXED_AFTER_DAYS;
}

/**
 * Volgorde waarin oefeningen aan de beurt zijn: eerst wat de vorige keer misging,
 * dan wat je nog nooit zag, dan wat het langst geleden is. Oefeningen uit je
 * eigen fouten (les, zelf ingevoerd, AI) gaan binnen elke groep voor; de vaste
 * bank en de zinnen met je eigen woorden loten om de rest.
 */
export function byNeed(pool: Exercise[], logs: GrammarLog[], rng: Rng): Exercise[] {
  const history = historyOf(logs);
  const rank = (e: Exercise) => {
    const h = history.get(e.id);
    const group = !h ? 1 : h.correct ? 2 : 0;
    return group * 2 + (e.source === 'bank' || e.source === 'words' ? 1 : 0);
  };
  return shuffle(pool, rng).sort((a, b) => {
    const diff = rank(a) - rank(b);
    if (diff !== 0) return diff;
    return (history.get(a.id)?.last ?? '').localeCompare(history.get(b.id)?.last ?? '');
  });
}

function take(ordered: Exercise[], kinds: ExerciseKind[], count: number, used: Set<string>): Exercise[] {
  const out: Exercise[] = [];
  for (const e of ordered) {
    if (out.length >= count) break;
    if (used.has(e.id) || !kinds.includes(e.kind)) continue;
    used.add(e.id);
    out.push(e);
  }
  return out;
}

const ALL_KINDS: ExerciseKind[] = ['choose', 'gap', 'order', 'transform', 'translate'];

/** Van makkelijk naar moeilijk: herkennen, invullen, bouwen, zelf schrijven. */
const DIFFICULTY: Record<ExerciseKind, number> = { choose: 0, gap: 1, order: 2, transform: 3, translate: 4 };

function ramp(items: Exercise[]): Exercise[] {
  return items
    .map((e, i) => ({ e, i }))
    .sort((a, b) => DIFFICULTY[a.e.kind] - DIFFICULTY[b.e.kind] || a.i - b.i)
    .map(x => x.e);
}

/** Zorg dat twee oefeningen uit dezelfde fout niet vlak na elkaar komen. */
function spread(items: Exercise[]): Exercise[] {
  const out = [...items];
  for (let i = 1; i < out.length; i++) {
    if (rootOf(out[i]) !== rootOf(out[i - 1])) continue;
    const j = out.findIndex((e, k) => k > i && rootOf(e) !== rootOf(out[i - 1]));
    if (j > 0) [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Eerst je eigen zin rechtzetten, dan pas dezelfde regel in een nieuwe. */
function ownFirst(items: Exercise[]): Exercise[] {
  const out = [...items];
  out.forEach((e, i) => {
    if (!isDrill(e)) return;
    const own = out.findIndex((o, k) => k > i && rootOf(o) === rootOf(e));
    if (own > 0) [out[i], out[own]] = [out[own], out[i]];
  });
  return out;
}

const stage = (id: StageId, title: string, intro: string, exercises: Exercise[], writing: WritingPrompt[] = []): Stage =>
  ({ id, title, intro, exercises, writing });

interface Input {
  /** Alles wat over deze constructie gaat: bank, lesfouten, eigen fouten en AI. */
  pool: Exercise[];
  logs: GrammarLog[];
  rng?: Rng;
}

export function buildShortLesson(
  id: ConstructionId, { pool, logs, rng = Math.random }: Input, firstTime: boolean,
): LessonPlan {
  const ordered = byNeed(pool.filter(e => e.construction === id), logs, rng);
  const used = new Set<string>();
  const items = [
    ...take(ordered, ['choose'], firstTime ? 3 : 2, used),
    ...take(ordered, ['gap'], 3, used),
    ...take(ordered, ['order'], 1, used),
    ...take(ordered, ['transform'], 1, used),
    ...take(ordered, ['translate'], 2, used),
  ];
  // Aanvullen als een soort op is, bijvoorbeeld bij veel lesfouten van één soort.
  items.push(...take(ordered, ALL_KINDS, SHORT_LESSON - items.length, used));

  return {
    type: 'grammar',
    construction: id,
    title: info(id).label,
    stages: [stage('vorm', info(id).label, info(id).nl, spread(ramp(items)))],
    showTheory: firstTime,
  };
}

/**
 * Oefenen met wat er in je lessen misging. Wat al drie dagen goed ging, valt af;
 * blijft er te weinig over, dan vult de bank aan met dezelfde constructies.
 */
export function buildLessonReview(
  lessonItems: Exercise[], bank: Exercise[], logs: GrammarLog[],
  rng: Rng = Math.random, title = 'Uit je lessen',
): LessonPlan {
  const history = historyOf(logs);
  const open = lessonItems.filter(e => !isFixed(history, e.id));
  const source = open.length > 0 ? open : lessonItems;
  const used = new Set<string>();
  const items = take(byNeed(source, logs, rng), ALL_KINDS, SHORT_LESSON, used);

  if (items.length < SHORT_LESSON) {
    const touched = new Set(source.map(e => e.construction));
    const extra = byNeed(bank.filter(e => touched.has(e.construction)), logs, rng);
    items.push(...take(extra, ['gap', 'choose', 'translate'], SHORT_LESSON - items.length, used));
  }
  return {
    type: 'lesson', construction: null, title,
    stages: [stage('les', title, 'Wat je toen zei, nu goed', ownFirst(spread(items)))],
    showTheory: false,
  };
}

/** Dwars door alles wat je al oefende: kiezen welke vorm je nodig hebt is ook oefenen. */
export function buildMix(
  practised: ConstructionId[], { pool, logs, rng = Math.random }: Input, count = SHORT_LESSON,
): LessonPlan {
  return {
    type: 'mix', construction: null, title: 'Door elkaar',
    stages: [stage('door-elkaar', 'Door elkaar', 'Welke vorm heb je nodig?', interleave(practised, pool, logs, count, rng))],
    showTheory: false,
  };
}

// ─── VOOR DE DAGRIT ──────────────────────────────────────────────────────────

/** Een paar oefeningen over één onderwerp, van makkelijk naar moeilijk. */
export function pickForTopic(
  id: ConstructionId, { pool, logs, rng = Math.random }: Input, count: number, firstTime: boolean,
): Exercise[] {
  const ordered = byNeed(pool.filter(e => e.construction === id), logs, rng);
  const used = new Set<string>();
  const items = [
    ...take(ordered, ['choose'], firstTime ? 2 : 1, used),
    ...take(ordered, ['gap'], 2, used),
    ...take(ordered, ['transform', 'translate'], firstTime ? 1 : 2, used),
  ];
  items.push(...take(ordered, ALL_KINDS, count - items.length, used));
  return spread(ramp(items.slice(0, count)));
}

/**
 * De lespunten in de volgorde waarin ze aan de beurt zijn: de laatste les eerst,
 * daarbinnen wat vorige keer misging en dan wat je nog niet zag. Een punt dat je
 * vandaag al deed, wacht tot morgen; anders tellen drie goede antwoorden op één
 * avond als geleerd. `last` zijn de sleutels van de laatste les.
 */
export function openPoints(items: Exercise[], last: ReadonlySet<string>, logs: GrammarLog[], today: string, rng: Rng = Math.random): Exercise[] {
  const history = historyOf(logs);
  const doneToday = new Set(items.filter(e => {
    const h = history.get(e.id);
    return h && dayKeyOf(h.last) === today;
  }).map(rootOf));
  const open = byNeed(items.filter(e => !isFixed(history, e.id) && !doneToday.has(rootOf(e))), logs, rng);
  const mine = (e: Exercise) => last.has(keyOf(e));
  const ordered = [...open.filter(mine), ...open.filter(e => !mine(e))];
  // Per fout één vraag in een rit; de andere vraagvorm komt een andere dag.
  const seen = new Set<string>();
  return ordered.filter(e => !seen.has(rootOf(e)) && !!seen.add(rootOf(e)));
}

// ─── HET NIVEAU METEN ────────────────────────────────────────────────────────

const LEVELS = ['A2', 'B1', 'B2'];
/** Zonder keuzes: daar raad je er één op de drie goed. */
const MEASURED: ExerciseKind[] = ['gap', 'transform', 'translate'];

/** Bij elke constructie één vraag die je lang niet zag, van makkelijk naar moeilijk. */
export function buildLevelCheck(ids: ConstructionId[], { pool, logs, rng = Math.random }: Input): LessonPlan {
  const history = historyOf(logs);
  const exercises = shuffle(ids, rng)
    .sort((a, b) => LEVELS.indexOf(info(a).level) - LEVELS.indexOf(info(b).level))
    .flatMap(id => {
      const fresh = shuffle(pool.filter(e => e.construction === id && MEASURED.includes(e.kind)), rng)
        .sort((a, b) => (history.get(a.id)?.last ?? '').localeCompare(history.get(b.id)?.last ?? ''));
      return fresh.slice(0, 1);
    });
  return {
    type: 'level', construction: null, title: 'Je niveau meten', showTheory: false,
    stages: [stage('door-elkaar', 'Je niveau meten', 'Van makkelijk naar moeilijk', exercises)],
  };
}

function interleave(ids: ConstructionId[], pool: Exercise[], logs: GrammarLog[], count: number, rng: Rng, used = new Set<string>()): Exercise[] {
  const lanes = shuffle(ids, rng).map(id => byNeed(pool.filter(e => e.construction === id), logs, rng));
  const kinds: ExerciseKind[] = ['gap', 'choose', 'translate', 'transform'];
  const out: Exercise[] = [];
  for (let round = 0; out.length < count && round < count; round++) {
    for (const lane of lanes) {
      if (out.length >= count) break;
      out.push(...take(lane, kinds, 1, used));
    }
  }
  return out;
}

export function buildDeepLesson(
  id: ConstructionId, module: ConstructionModule, lessonItems: Exercise[],
  { pool, logs, rng = Math.random }: Input, practised: ConstructionId[],
  /** Zinnen met woorden die je deze week oefende. */
  week: Exercise[] = [],
): LessonPlan {
  const own = byNeed(pool.filter(e => e.construction === id && e.source !== 'lesson'), logs, rng);
  const used = new Set<string>();
  const { line } = info(id);

  const vorm = [...take(own, ['choose'], 3, used), ...take(own, ['gap'], 5, used)];
  const gebruik = [...take(own, ['order'], 3, used), ...take(own, ['transform'], 2, used)];
  const vertalen = take(own, ['translate'], 4, used);

  // Eerst lesfouten over dit onderwerp, dan wat er verder nog openstaat.
  const history = historyOf(logs);
  const open = byNeed(lessonItems.filter(e => !isFixed(history, e.id)), logs, rng);
  const les = spread(take(
    [...open.filter(e => e.construction === id), ...open.filter(e => e.construction !== id)],
    ALL_KINDS, 5, used,
  ));

  // Verwante constructies: juist die haal je door elkaar.
  const neighbours = constructionsOnLine(line).map(c => c.id).filter(x => x !== id);
  const others = [...new Set([...practised.filter(x => x !== id), ...neighbours])].slice(0, 4);
  const mixed = shuffle([
    ...interleave(others, pool.filter(e => e.source !== 'lesson'), logs, 4, rng, used),
    ...take(own, ['gap', 'choose', 'translate', 'transform'], 2, used),
  ], rng);

  const writing = shuffle(module.writing, rng).slice(0, 2);

  const stages = [
    stage('uitleg', 'Uitleg', 'Hoe het werkt en waar je op moet letten', []),
    stage('vorm', 'Vorm', 'Eerst de goede vorm vinden', ramp(vorm)),
    stage('gebruik', 'Gebruik', 'Zinnen bouwen en ombouwen', ramp(gebruik)),
    stage('vertalen', 'Vertalen', 'Van Nederlands naar Italiaans', vertalen),
    stage('les', 'Uit je les', 'Wat je toen zei, nu goed', les),
    stage('door-elkaar', 'Door elkaar', 'Zelf kiezen welke vorm je nodig hebt', mixed),
    stage('woorden', 'Je woorden', 'Zinnen met woorden van deze week', week),
    stage('schrijven', 'Zelf schrijven', 'Een paar zinnen over jezelf', [], writing),
  ].filter(s => s.id === 'uitleg' || s.exercises.length > 0 || s.writing.length > 0);

  return { type: 'deep', construction: id, title: info(id).label, stages, showTheory: true };
}

export function countExercises(plan: LessonPlan): number {
  return plan.stages.reduce((n, s) => n + s.exercises.length, 0);
}

/** Ruwe schatting van de duur, om eerlijk te kunnen zeggen waar je aan begint. */
const SECONDS: Record<ExerciseKind, number> = { choose: 14, gap: 22, order: 28, transform: 38, translate: 40 };

export function minutesFor(plan: LessonPlan): number {
  let seconds = plan.showTheory ? (plan.type === 'deep' ? 180 : 60) : 0;
  for (const s of plan.stages) {
    seconds += s.exercises.reduce((n, e) => n + SECONDS[e.kind], 0) + s.writing.length * 150;
  }
  return Math.max(1, Math.round(seconds / 60));
}

export type { Theory };
