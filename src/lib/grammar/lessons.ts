import { dateShort, dayKeyOf } from '@/lib/dates';
import { construction as constructionInfo, isConstructionId } from './constructions';
import type { ConstructionId } from './constructions';
import { hash } from './dsl';
import { normalize } from './match';
import type { Exercise, ExerciseSource } from './types';
import { isPlayable, literal } from './validate';

/**
 * De opgenomen lessen uit aiuto.
 *
 * Vocale leest ze alleen. De analyse is JSON die door een taalmodel is gevuld,
 * dus elk veld wordt hier nagekeken voordat de rest van de app erop bouwt: een
 * les met een vreemd veld mag het scherm niet omver trekken.
 */

export interface LessonError {
  /** Inhoudssleutel: opnieuw analyseren geeft in aiuto nieuwe rij-ids. */
  key: string;
  said: string;
  correct: string;
  explanation: string;
  category: string;
  construction: ConstructionId | null;
}

export interface LessonAvoided {
  key: string;
  construction: ConstructionId;
  moment: string;
  couldSay: string;
}

export interface LessonWord {
  it: string;
  nl: string;
  pos: string | null;
  exampleIt: string | null;
  notes: string | null;
}

export interface LessonFocus {
  title: string;
  how: string;
  example: string;
}

export interface Lesson {
  id: string;
  date: string;
  minutes: number | null;
  topic: string | null;
  summary: string;
  errors: LessonError[];
  avoided: LessonAvoided[];
  usedWell: { construction: ConstructionId; example: string }[];
  words: LessonWord[];
  focus: LessonFocus[];
}

const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const list = (v: unknown): Record<string, unknown>[] =>
  Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object') : [];

/** Vangnet voor fouten zonder constructie: de categorie zegt soms genoeg. */
const BY_CATEGORY: Record<string, ConstructionId> = {
  voorzetsel: 'preposizioni',
  congiuntivo: 'congiuntivo_presente',
};

export function parseLesson(row: Record<string, unknown>): Lesson | null {
  const analysis = row.analysis as Record<string, unknown> | null;
  const started = text(row.started_at);
  if (!analysis || typeof analysis !== 'object' || !started) return null;

  const errors = list(analysis.errors)
    .map((e): LessonError => {
      const said = text(e.said);
      const correct = text(e.correct);
      const category = text(e.category);
      return {
        key: hash(`${normalize(said)}|${normalize(correct)}`),
        said, correct, category,
        explanation: text(e.explanation),
        construction: isConstructionId(e.construction) ? e.construction : BY_CATEGORY[category] ?? null,
      };
    })
    .filter(e => e.said && e.correct && normalize(e.said) !== normalize(e.correct));

  const avoided = list(analysis.avoided)
    .filter(a => isConstructionId(a.construction) && text(a.could_say))
    .map((a): LessonAvoided => ({
      key: hash(`${a.construction}|${normalize(text(a.could_say))}`),
      construction: a.construction as ConstructionId,
      moment: text(a.moment),
      couldSay: text(a.could_say),
    }));

  return {
    id: text(row.id) || started,
    date: dayKeyOf(started),
    minutes: typeof row.duration_s === 'number' ? Math.round(row.duration_s / 60) : null,
    topic: text(row.topic) || null,
    summary: text(analysis.summary),
    errors,
    avoided,
    usedWell: list(analysis.used_well)
      .filter(u => isConstructionId(u.construction))
      .map(u => ({ construction: u.construction as ConstructionId, example: text(u.example) })),
    words: list(analysis.words)
      .map((w): LessonWord => ({
        it: text(w.it), nl: text(w.nl), pos: text(w.pos) || null,
        exampleIt: text(w.example_it) || null, notes: text(w.notes) || null,
      }))
      .filter(w => w.it && w.nl),
    focus: list(analysis.focus)
      .map(f => ({ title: text(f.title), how: text(f.how), example: text(f.example_it) }))
      .filter(f => f.title),
  };
}

// ─── SIGNALEN ────────────────────────────────────────────────────────────────

/** Wat een les over een constructie zegt, met de dag erbij. */
export interface Signal {
  construction: ConstructionId;
  type: 'avoided' | 'error' | 'used_well';
  date: string;
}

export function lessonSignals(lessons: Lesson[]): Signal[] {
  return lessons.flatMap(l => [
    ...l.avoided.map((a): Signal => ({ construction: a.construction, type: 'avoided', date: l.date })),
    ...l.errors
      .filter(e => e.construction)
      .map((e): Signal => ({ construction: e.construction!, type: 'error', date: l.date })),
    ...l.usedWell.map((u): Signal => ({ construction: u.construction, type: 'used_well', date: l.date })),
  ]);
}

// ─── OEFENINGEN UIT FOUTEN ───────────────────────────────────────────────────

interface Diff {
  before: string[];
  wrong: string[];
  right: string[];
  after: string[];
}

/** Het stuk waar twee zinnen uiteenlopen, met wat ze voor en na delen. */
export function diffWords(said: string, correct: string): Diff {
  const a = said.split(/\s+/);
  const b = correct.split(/\s+/);
  let head = 0;
  while (head < a.length && head < b.length && normalize(a[head]) === normalize(b[head])) head++;
  let tail = 0;
  while (
    tail < a.length - head && tail < b.length - head
    && normalize(a[a.length - 1 - tail]) === normalize(b[b.length - 1 - tail])
  ) tail++;
  return {
    before: b.slice(0, head),
    wrong: a.slice(head, a.length - tail),
    right: b.slice(head, b.length - tail),
    after: b.slice(b.length - tail),
  };
}

/** Langer dan dit is op een telefoon geen zin meer om over te typen. */
const MAX_TYPED_WORDS = 12;

interface Mistake {
  key: string;
  said: string;
  correct: string;
  explanation: string;
  construction: ConstructionId | null;
}

/**
 * Van één fout maximaal twee oefeningen: het foute stukje invullen in de goede
 * zin, en de hele zin verbeteren. Hetzelfde zinnetje, twee keer iets anders
 * gevraagd, want herkennen wat er mis was is nog niet het zelf goed zeggen.
 */
export function exercisesFromMistake(m: Mistake, source: ExerciseSource, origin: string): Exercise[] {
  const said = literal(m.said);
  const correct = literal(m.correct);
  const base = { construction: m.construction, source, why: m.explanation || undefined, origin };
  const out: Exercise[] = [];

  const d = diffWords(said, correct);
  const rest = d.before.length + d.after.length;
  if (d.right.length >= 1 && d.right.length <= 3 && rest >= 2) {
    const answer = d.right.join(' ').replace(/[.,!?;:]+$/, '');
    const punctuation = d.right.join(' ').slice(answer.length);
    out.push({
      ...base,
      id: `l_${m.key}_g`,
      kind: 'gap',
      prompt: [...d.before, `___${punctuation}`, ...d.after].join(' '),
      hint: d.wrong.length ? `je zei: ${d.wrong.join(' ').replace(/[.,!?;:]+$/, '')}` : 'hier ontbrak iets',
      nl: undefined,
      answer,
      accept: [answer],
    });
  }

  if (correct.split(' ').length <= MAX_TYPED_WORDS) {
    out.push({
      ...base,
      id: `l_${m.key}_t`,
      kind: 'transform',
      prompt: said,
      hint: 'Zo zei je het. Verbeter de zin',
      answer: correct,
      accept: [correct],
    });
  }
  return out.filter(isPlayable);
}

/** Een ontweken moment: je bouwt de zin die je had kunnen zeggen. */
function exercisesFromAvoided(a: LessonAvoided, origin: string): Exercise[] {
  const answer = literal(a.couldSay).replace(/[.!?;:,"«»“”]+/g, ' ').replace(/\s+/g, ' ').trim();
  const label = constructionInfo(a.construction).label.toLowerCase();
  const exercise: Exercise = {
    id: `l_${a.key}_o`,
    construction: a.construction,
    source: 'lesson',
    kind: 'order',
    prompt: a.moment ? `Je zei: ${literal(a.moment)}` : 'Hier koos je een eenvoudigere vorm.',
    hint: `Leg de zin met ${label}`,
    answer,
    accept: [answer],
    why: `Hier had ${label} gepast. Zo klinkt het een stuk vloeiender.`,
    origin,
  };
  return isPlayable(exercise) ? [exercise] : [];
}

export function originOf(lesson: Lesson): string {
  return `Uit je les van ${dateShort(lesson.date)}`;
}

export function lessonExercises(lesson: Lesson): Exercise[] {
  const origin = originOf(lesson);
  return [
    ...lesson.errors.flatMap(e => exercisesFromMistake(e, 'lesson', origin)),
    ...lesson.avoided.flatMap(a => exercisesFromAvoided(a, origin)),
  ];
}

/** Dezelfde fout in twee lessen levert één set oefeningen op, van de nieuwste les. */
export function allLessonExercises(lessons: Lesson[]): Exercise[] {
  const seen = new Set<string>();
  return [...lessons]
    .sort((a, b) => b.date.localeCompare(a.date))
    .flatMap(lessonExercises)
    .filter(e => !seen.has(e.id) && !!seen.add(e.id));
}

/** De oefeningen die uit één fout of ontweken moment kwamen, zijn te herkennen aan de sleutel. */
export function exercisesFor(exercises: Exercise[], key: string): Exercise[] {
  return exercises.filter(e => e.id.startsWith(`l_${key}_`));
}

/** Van één fout komen vaak twee oefeningen. Dit telt de zinnen, niet de oefeningen. */
export function sentenceCount(exercises: Exercise[]): number {
  return new Set(exercises.map(e => e.id.replace(/_[a-z]$/, ''))).size;
}
