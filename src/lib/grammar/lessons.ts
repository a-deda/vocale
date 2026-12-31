import { dateShort, dayKeyOf } from '@/lib/dates';
import { construction as constructionInfo, isConstructionId } from './constructions';
import type { ConstructionId } from './constructions';
import { diffParts, recognisable } from './diff';
import type { Part } from './diff';
import { hash } from './dsl';
import { parseSpoken } from '@/lib/level';
import type { SpokenLevel } from '@/lib/level';
import { normalize, plainText } from './match';
import { sentenceCase, tidySpeech } from './tidy';
import type { Exercise, ExerciseSource } from './types';
import { isPlayable, literal } from './validate';

/**
 * De opgenomen lessen uit aiuto.
 *
 * Vocale leest ze alleen. De analyse is JSON die door een taalmodel is gevuld,
 * dus elk veld wordt hier nagekeken voordat de rest van de app erop bouwt: een
 * les met een vreemd veld mag het scherm niet omver trekken.
 *
 * Alles wat jij zei gaat hier ook door tidySpeech. Wat de schermen en de
 * oefeningen te zien krijgen, is dus nooit het letterlijke transcript.
 */

/** Een nieuwe zin waarin dezelfde regel terugkomt. */
export interface LessonDrill {
  /** Met ___ op de open plek. */
  sentence: string;
  answer: string;
  hint: string;
  nl: string;
  /** De regel, uitgelegd aan deze zin. De eerste lessen met een nieuwe zin missen hem. */
  why?: string;
}

export interface LessonError {
  /** Inhoudssleutel: opnieuw analyseren geeft in aiuto nieuwe rij-ids. */
  key: string;
  said: string;
  correct: string;
  /** Wat je wilde zeggen. Ontbreekt bij lessen van voor de vernieuwde analyse. */
  nl?: string;
  explanation: string;
  category: string;
  construction: ConstructionId | null;
  drill?: LessonDrill;
}

export interface LessonAvoided {
  key: string;
  construction: ConstructionId;
  moment: string;
  couldSay: string;
  nl?: string;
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
  /** Woorden die je in de les niet paraat had. */
  words: LessonWord[];
  /** Wat je tijdens de les zelf opzocht. Oudere lessen hebben dit niet. */
  lookedUp?: string[];
  focus: LessonFocus[];
  /** Op welk niveau je in deze les sprak; ontbreekt bij lessen van voor de inschatting. */
  level?: SpokenLevel | null;
}

const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const list = (v: unknown): Record<string, unknown>[] =>
  Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object') : [];

/** Vangnet voor fouten zonder constructie: de categorie zegt soms genoeg. */
const BY_CATEGORY: Record<string, ConstructionId> = {
  voorzetsel: 'preposizioni',
  congiuntivo: 'congiuntivo_presente',
};

/** De analyse twijfelde zelf of je dit wel zei. Dan is het geen fout van jou. */
const MISHEARD = /transcri\w*fout|verkeerd (uitgeschreven|verstaan|gehoord)/i;

/** Opgeschoond, of niets als er na het opschonen nog een half afgebroken zin staat. */
function readable(v: unknown): string {
  const clean = tidySpeech(text(v));
  return /\.{2,}/.test(clean) ? '' : clean;
}

function parseDrill(v: unknown): LessonDrill | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const d = v as Record<string, unknown>;
  const drill = { sentence: text(d.sentence).replace(/_{2,}/g, '___'), answer: text(d.answer), hint: text(d.hint), nl: text(d.nl), why: text(d.why) || undefined };
  return drill.sentence && drill.answer && drill.nl ? drill : undefined;
}

/**
 * Wat je zei, opgeschoond. De analyse poetst soms ook de fout zelf weg, en dan
 * staan er twee gelijke zinnen. Het letterlijke citaat heeft hem dan nog.
 */
function saidIn(e: Record<string, unknown>, correct: string): string {
  const said = tidySpeech(text(e.said), correct);
  const quote = text(e.quote);
  if (!quote || plainText(said) !== plainText(correct)) return said;
  const quoted = tidySpeech(quote, correct);
  // Staat er in het citaat alleen iets extra's, dan was er echt geen fout.
  return diffParts(quoted, correct).some(p => !p.same && p.right.length > 0) ? quoted : said;
}

export function parseLesson(row: Record<string, unknown>): Lesson | null {
  const analysis = row.analysis as Record<string, unknown> | null;
  const started = text(row.started_at);
  if (!analysis || typeof analysis !== 'object' || !started) return null;

  const errors = list(analysis.errors)
    .map((e): LessonError => {
      const heard = text(e.said);
      const correct = text(e.correct);
      const category = text(e.category);
      return {
        // Over wat er in de les staat, niet over wat wij ervan maken: zo blijft
        // de voortgang staan als het opschonen beter wordt.
        key: hash(`${normalize(heard)}|${normalize(correct)}`),
        said: saidIn(e, correct), correct: sentenceCase(correct), category,
        nl: text(e.nl) || undefined,
        explanation: text(e.explanation),
        construction: isConstructionId(e.construction) ? e.construction : BY_CATEGORY[category] ?? null,
        drill: parseDrill(e.drill),
      };
    })
    // Verschilden ze alleen in een hapering of in a en ad, dan was er geen fout.
    .filter(e => e.said && e.correct && plainText(e.said) !== plainText(e.correct) && !MISHEARD.test(e.explanation));

  const avoided = list(analysis.avoided)
    .filter(a => isConstructionId(a.construction) && text(a.could_say))
    .map((a): LessonAvoided => ({
      key: hash(`${a.construction}|${normalize(text(a.could_say))}`),
      construction: a.construction as ConstructionId,
      moment: readable(a.moment),
      couldSay: sentenceCase(text(a.could_say)),
      nl: text(a.nl) || undefined,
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
      .map(u => ({ construction: u.construction as ConstructionId, example: readable(u.example) })),
    words: list(analysis.words)
      .map((w): LessonWord => ({
        it: text(w.it), nl: text(w.nl), pos: text(w.pos) || null,
        exampleIt: text(w.example_it) || null, notes: text(w.notes) || null,
      }))
      .filter(w => w.it && w.nl),
    lookedUp: Array.isArray(analysis.looked_up) ? analysis.looked_up.map(text).filter(Boolean) : [],
    focus: list(analysis.focus)
      .map(f => ({ title: text(f.title), how: text(f.how), example: text(f.example_it) }))
      .filter(f => f.title),
    level: parseSpoken(analysis.level),
  };
}

/**
 * Kun je aan deze fout zien wat er mis was? Bij een les van voor de vernieuwde
 * analyse staat er soms nog gestamel, of een heel andere zin als verbetering.
 * Zo'n fout telt mee voor wat je moet oefenen, maar om te laten zien is hij niets.
 */
export function isClear(e: LessonError): boolean {
  return !!e.nl || (!/\.{2,}/.test(e.said) && recognisable(diffParts(e.said, e.correct)));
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

/** Langer dan dit is op een telefoon geen zin meer om over te typen. */
const MAX_TYPED_WORDS = 12;

/** Een open plek groter dan dit is geen invuloefening meer. */
const MAX_GAP_WORDS = 3;

/** Waar het om ging, zoals het in een aanwijzing past: "let op het lidwoord". */
const ABOUT: Record<string, string> = {
  lidwoord: 'het lidwoord',
  'geslacht/getal': 'geslacht en getal',
  werkwoordsvorm: 'de werkwoordsvorm',
  tijd: 'de tijd',
  congiuntivo: 'de congiuntivo',
  voorzetsel: 'het voorzetsel',
  pronomen: 'het voornaamwoord',
  woordkeuze: 'de woordkeuze',
  woordvolgorde: 'de woordvolgorde',
};

export interface Mistake {
  key: string;
  said: string;
  correct: string;
  nl?: string;
  explanation: string;
  category?: string;
  construction: ConstructionId | null;
  drill?: LessonDrill;
}

const unpunctuated = (words: string[]) => words.join(' ').replace(/[.,!?;:]+$/, '');

/**
 * Bij woordkeuze past er vaak meer dan één woord. De eerste letter wijst er één
 * aan, tenzij de aanwijzing het woord al noemt.
 */
function pinned(hint: string, answer: string, category?: string): string {
  if (category !== 'woordkeuze' || normalize(hint).split(' ').includes(normalize(answer))) return hint;
  return [hint, `begint met ‘${answer.charAt(0).toLowerCase()}’`].filter(Boolean).join(', ');
}

/** De goede zin met een open plek, voor elk stukje dat jij anders zei. */
function gapsIn(parts: Part[], about: string | null, category?: string): Pick<Exercise, 'prompt' | 'hint' | 'answer'>[] {
  if (!recognisable(parts)) return [];
  return parts.flatMap((part, at) => {
    if (part.same || part.right.length === 0 || part.right.length > MAX_GAP_WORDS) return [];
    const answer = unpunctuated(part.right);
    const punctuation = part.right.join(' ').slice(answer.length);
    const heard = part.wrong.length > 0 ? `je zei ‘${unpunctuated(part.wrong)}’` : 'hier ontbrak iets';
    return [{
      prompt: parts.flatMap((p, i) => (i === at ? [`___${punctuation}`] : p.right)).join(' '),
      hint: category === 'woordkeuze' ? pinned(heard, answer, category) : about ? `${heard}, let op ${about}` : heard,
      answer,
    }];
  });
}

/**
 * Van één fout hooguit twee oefeningen, en elke vraag heeft één antwoord.
 *
 * Eerst het foute stukje in je eigen zin, met erbij wat je zei en wat je wilde
 * zeggen. Dan dezelfde regel in een nieuwe zin, want je eigen zin nog eens goed
 * overtypen bewijst alleen dat je hem herkent. Is er geen nieuwe zin, dan
 * verbeter je de hele zin, en staat erbij wat er niet klopt.
 *
 * Een zin die er na het opschonen nog steeds heel anders uitziet dan de goede,
 * is niet te verbeteren zonder te raden. Die vragen we vanuit het Nederlands, en
 * zonder Nederlands helemaal niet.
 */
export function exercisesFromMistake(m: Mistake, source: ExerciseSource, origin: string): Exercise[] {
  const said = literal(m.said);
  const correct = literal(m.correct);
  const nl = m.nl && literal(m.nl);
  const parts = diffParts(said, correct);
  const about = ABOUT[m.category ?? ''] ?? (m.construction ? constructionInfo(m.construction).label.toLowerCase() : null);
  const base = { construction: m.construction, source, why: m.explanation || undefined, origin };

  const [first, second] = gapsIn(parts, about, m.category)
    .map((g, i): Exercise => ({ ...base, ...g, id: `l_${m.key}_${i === 0 ? 'g' : 'h'}`, kind: 'gap', nl, accept: [g.answer] }))
    .filter(isPlayable);

  const whole = (): Exercise | null => {
    if (correct.split(' ').length > MAX_TYPED_WORDS) return null;
    if (!first && nl) {
      return {
        ...base, id: `l_${m.key}_v`, kind: 'translate', prompt: nl,
        hint: `Je zei ‘${unpunctuated([said])}’${about ? `, let op ${about}` : ''}`, answer: correct, accept: [correct],
      };
    }
    const oneThing = recognisable(parts) && parts.filter(p => !p.same).length === 1;
    // Een zelf ingevoerde fout komt altijd terug: daar koos je zelf voor.
    if (!oneThing && (first || source !== 'own')) return null;
    return {
      ...base, id: `l_${m.key}_t`, kind: 'transform', prompt: said, nl,
      hint: !oneThing ? 'Dit kan beter' : about ? `Eén ding klopt niet: ${about}` : 'Eén ding klopt niet',
      answer: correct, accept: [correct],
    };
  };

  const fresh: Exercise | null = m.drill ? {
    ...base, id: `l_${m.key}_d`, kind: 'gap', origin: 'Nieuwe zin bij een lesfout',
    prompt: literal(m.drill.sentence), hint: pinned(literal(m.drill.hint), literal(m.drill.answer), m.category) || undefined, nl: m.drill.nl,
    // De uitleg bij de fout gaat soms over een woord dat in deze zin niet voorkomt.
    why: m.drill.why ?? (m.explanation ? `In je les: ${m.explanation}` : undefined),
    answer: literal(m.drill.answer), accept: [literal(m.drill.answer)],
  } : null;

  const own = first ?? whole();
  const next = fresh && isPlayable(fresh) ? fresh : second ?? (first ? whole() : null);
  return [own, next].filter((e): e is Exercise => !!e && isPlayable(e));
}

/**
 * Een ontweken moment: je bouwt de zin die je had kunnen zeggen. Zonder
 * vertaling weet je niet wélke zin, dus dan is het geen oefening.
 */
function exercisesFromAvoided(a: LessonAvoided, origin: string): Exercise[] {
  if (!a.nl) return [];
  const answer = literal(a.couldSay).replace(/[.!?;:,"«»“”]+/g, ' ').replace(/\s+/g, ' ').trim();
  const label = constructionInfo(a.construction).label.toLowerCase();
  const exercise: Exercise = {
    id: `l_${a.key}_o`,
    construction: a.construction,
    source: 'lesson',
    kind: 'order',
    prompt: literal(a.nl),
    hint: `Met ${label}`,
    answer,
    accept: [answer],
    why: `In je les koos je hier een omweg. Met ${label} zeg je het in één keer.`,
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

/** De fout of het moment waar een oefening uit komt: de id zonder de letter van de vraagvorm. */
export const rootOf = (e: Exercise): string => e.id.replace(/_[a-z]$/, '');

/** De sleutel van de fout, zoals hij ook in de les staat. */
export const keyOf = (e: Exercise): string => rootOf(e).replace(/^l_/, '');

/** Een nieuwe zin met de regel van een lesfout, niet de zin uit de les zelf. */
export const isDrill = (e: Exercise): boolean => /^l_.*_d$/.test(e.id);

/** Van één fout komen vaak twee oefeningen. Dit telt de zinnen, niet de oefeningen. */
export function sentenceCount(exercises: Exercise[]): number {
  return new Set(exercises.map(rootOf)).size;
}
