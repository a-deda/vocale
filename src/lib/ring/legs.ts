import { daysBetween, retrievabilityToday, startingState, wordDue } from '@/lib/fsrs';
import type { ConstructionId } from '@/lib/grammar/constructions';
import type { Exercise } from '@/lib/grammar/types';
import type { Word } from '@/types/word';
import { composeRide, doneOn, MIN_RIDE, pickAmong, pickDay, sameSentence, shuffle } from './ride';
import type { Card, PickInput, RideWord, States } from './ride';
import type { Seen } from './seen';
import type { SentenceRow } from './sentence';

/**
 * De tussenhaltes van een rit.
 *
 * Een rit bestaat uit stukken van een minuut of drie, elk in een andere vorm. Na
 * elk stuk mag je uitstappen of doorrijden. De rit van vandaag mengt alles:
 * woorden, wat er in je les misging en één onderwerp uit de grammatica. Wie op
 * één ding wil oefenen, kiest zelf een van de andere ritten.
 */

/**
 * dag       de rit van vandaag, alles door elkaar
 * les       fouten en woorden uit de laatste les
 * thema     de woorden van één thema
 * snel      losse woorden, zonder knop en zonder pauze
 * struikel  woorden die steeds misgaan
 * woord     één woord
 */
export type RideKind = 'dag' | 'les' | 'thema' | 'snel' | 'struikel' | 'woord';

/**
 * zinnen      woorden op hun plek in een zin
 * rangeren    hetzelfde, en daarna zinnen op volgorde zetten
 * snel        losse woorden, meteen door
 * struikel    eerst los, dan in een zin
 * grammatica  oefeningen over één onderwerp
 * woord       één woord op een paar manieren
 */
export type LegForm = 'zinnen' | 'rangeren' | 'snel' | 'struikel' | 'grammatica' | 'woord';

export interface Leg {
  form: LegForm;
  cards: Card[];
  /** Oefeningen tussen de woorden door. */
  between: Exercise[];
  /** Oefeningen na de woorden. */
  after: Exercise[];
  /** Bij grammatica: waar het over gaat, en of je het voor het eerst ziet. */
  topic?: { id: ConstructionId; first: boolean };
}

/** Langer dan dit wordt een stuk in tweeën geknipt. */
const CHUNK = 14;
export const QUICK_SIZE = 25;
export const STUMBLE_SIZE = 8;
const MIN_QUICK = 10;
const MIN_STUMBLE = 4;
const WAGONS = 2;
/** Een eigen snelrit is ongeveer een kwartier. */
const MAX_LEGS = 5;
/** Woorden en lespunten in één stuk van een rit over je les. */
const LESSON_WORDS = 8;
const LESSON_LEGS = 3;

/** Zoveel lespunten rijden er mee in de dagrit: vier in het eerste stuk, twee later. */
const POINTS_FIRST = 4;
const POINTS_MORE = 2;
export const DAY_POINTS = POINTS_FIRST + POINTS_MORE;
/** En in een rit over je les, per stuk. */
const LESSON_POINTS = 5;
export const RIDE_POINTS = LESSON_POINTS * LESSON_LEGS;
/** Zoveel oefeningen telt het stukje grammatica. */
export const GRAMMAR_SIZE = 6;

/** Onder deze kans is het geen kwestie van even ophalen meer; zo'n woord heeft een zin nodig. */
const QUICK_RECALL = 0.7;

/** Seconden per woord, herkansingen meegerekend. Een struikelwoord komt twee keer langs. */
const SECONDS: Record<LegForm, number> = { zinnen: 14, rangeren: 14, snel: 7, struikel: 20, grammatica: 0, woord: 14 };
const secondsFor = (e: Exercise): number => (e.source === 'words' ? 15 : 25);

/** Zoveel woorden komen er in dit stuk langs; een struikelwoord telt één keer. */
export const legWords = (leg: Leg): number => new Set(leg.cards.map(c => c.cardId)).size;

export const legMinutes = (leg: Leg): number => Math.max(1, Math.round(
  (legWords(leg) * SECONDS[leg.form] + [...leg.between, ...leg.after].reduce((n, e) => n + secondsFor(e), 0)) / 60,
));

/** Hoe lang een los stuk van zoveel woorden duurt, voor op een knop. */
export const minutesFor = (form: LegForm, words: number): number => Math.max(1, Math.round((words * SECONDS[form]) / 60));

const recallOf = (states: States, today: string): number =>
  retrievabilityToday(startingState(states, 'typed_nl_it'), today) ?? 0;

export interface Pool {
  words: Word[];
  states: Record<string, States>;
  today: string;
  exclude?: ReadonlySet<string>;
}

/**
 * Losse woorden voor de snelrit: wat vervallen is en je waarschijnlijk nog weet,
 * het wankelste eerst. Zo'n woord hoeft alleen bevestigd te worden, en dat gaat
 * los twee keer zo vlug als in een zin. `atLeast` vult aan met wat nog niet hoeft.
 */
export function pickQuick({ words, states, today, exclude, atLeast = 0 }: Pool & { atLeast?: number }): string[] {
  const due: { id: string; recall: number }[] = [];
  const faded: typeof due = [];
  const early: typeof due = [];
  for (const word of words) {
    const state = states[word.id] ?? {};
    const dueDate = wordDue(state, today);
    if (dueDate === null || exclude?.has(word.id) || doneOn(state, today)) continue;
    const item = { id: word.id, recall: recallOf(state, today) };
    if (dueDate > today) early.push(item);
    else (item.recall >= QUICK_RECALL ? due : faded).push(item);
  }
  const weakest = (a: { id: string; recall: number }, b: { id: string; recall: number }) =>
    a.recall - b.recall || a.id.localeCompare(b.id);
  due.sort(weakest);
  // Wat waarschijnlijk weg is, gaat achteraan: daar win je los het minst.
  faded.sort((a, b) => weakest(b, a));
  const ready = [...due, ...faded];
  if (ready.length < atLeast) ready.push(...early.sort(weakest).slice(0, atLeast - ready.length));
  return ready.map(item => item.id);
}

const typed = (id: string, over: Partial<Card> = {}): Card => ({ cardId: id, mode: 'typed_nl_it', dueDate: null, ...over });

export interface PlanInput extends PickInput {
  kind: RideKind;
  /** Id's van je struikelwoorden, de lastigste eerst. */
  stumbles: string[];
  /** Wat er in je lessen misging en nog niet vastzit, het nuttigste eerst. */
  points?: Exercise[];
  /** Het onderwerp van vandaag met zijn oefeningen. `waits`: het is al een paar ritten overgeslagen. */
  grammar?: { id: ConstructionId; first: boolean; waits: boolean; exercises: Exercise[] } | null;
  /** Bij `thema`. */
  theme?: string;
  /** Bij `woord`: om welk woord het gaat. */
  wordId?: string;
  sentences: SentenceRow[];
  seen: Seen;
  rng?: () => number;
}

type Slot = 'snel' | 'rangeren' | 'struikel' | 'grammatica';

/** De volgorde na het eerste stuk. Wisselt per dag, en wat te lang bleef liggen gaat voor. */
function orderFor(today: string, grammarWaits: boolean): Slot[] {
  if (grammarWaits) return ['grammatica', 'snel', 'rangeren', 'struikel'];
  return daysBetween('2026-01-01', today) % 2
    ? ['snel', 'rangeren', 'grammatica', 'struikel']
    : ['struikel', 'snel', 'grammatica', 'rangeren'];
}

/** Een hele rit, stuk voor stuk. De eerste vorm rijdt meteen; de rest ligt klaar. */
export function planRide(input: PlanInput): Leg[] {
  const { kind, words, states, today, stumbles, points = [], grammar = null, sentences, seen, rng = Math.random } = input;
  const known = new Set(words.map(w => w.id));
  const usedSentences = new Set<string>();

  /** Woorden aan zinnen koppelen. Een zin komt in één rit maar één keer langs. */
  const compose = (picked: RideWord[], rows = sentences) => {
    const ride = composeRide({
      picked, known, seen, today, topic: grammar?.id, wagonLimit: Infinity, rng,
      sentences: rows.filter(r => !usedSentences.has(r.id)),
    });
    for (const c of ride.cards) if (c.stage) usedSentences.add(c.stage.sentence.id);
    return ride;
  };
  const asRideWord = (id: string): RideWord => ({ cardId: id, mode: 'typed_nl_it', dueDate: null, recall: recallOf(states[id] ?? {}, today) });

  const quickLeg = (ids: string[]): Leg => ({ form: 'snel', cards: shuffle(ids, rng).map(id => typed(id, { quick: true })), between: [], after: [] });
  /** Eerst allemaal los, daarna in dezelfde volgorde in een zin: zo zit er steeds een heel rondje tussen. */
  const stumbleLeg = (ids: string[]): Leg => {
    const staged = compose(ids.map(asRideWord)).cards;
    return { form: 'struikel', cards: [...staged.map(c => typed(c.cardId)), ...staged], between: [], after: [] };
  };
  /** Woorden in zinnen, met aan het eind een paar van die zinnen op volgorde. */
  const sentenceLeg = (picked: RideWord[], wagons: number, between: Exercise[] = []): Leg => {
    const { cards, shunting } = compose(picked);
    const after = shunting.slice(0, wagons);
    return { form: after.length > 0 ? 'rangeren' : 'zinnen', cards, between, after };
  };

  if (kind === 'dag') {
    const { first, more } = pickDay(input);
    const aboard = new Set([...first, ...more].map(w => w.cardId));
    const hard = stumbles
      .filter(id => known.has(id) && !aboard.has(id) && !doneOn(states[id] ?? {}, today))
      .slice(0, STUMBLE_SIZE);
    const quick = pickQuick({ words, states, today, exclude: new Set([...aboard, ...hard]) }).slice(0, QUICK_SIZE * 2);

    const opening = sentenceLeg(first, more.length > 0 ? 0 : 2, points.slice(0, POINTS_FIRST));
    const waiting: Record<Slot, Leg[]> = {
      snel: chunks(quick, QUICK_SIZE, MIN_QUICK).filter(ids => ids.length >= MIN_QUICK).map(quickLeg),
      rangeren: chunks(more, CHUNK, MIN_RIDE)
        .map((part, i) => sentenceLeg(part, WAGONS, i === 0 ? points.slice(POINTS_FIRST, DAY_POINTS) : [])),
      struikel: hard.length >= MIN_STUMBLE ? [stumbleLeg(hard)] : [],
      grammatica: grammar && grammar.exercises.length > 0
        ? [{ form: 'grammatica', cards: [], between: [], after: grammar.exercises, topic: { id: grammar.id, first: grammar.first } }]
        : [],
    };
    const order = orderFor(today, !!grammar?.waits);
    const legs = [opening];
    while (legs.length < MAX_LEGS && order.some(slot => waiting[slot].length > 0)) {
      for (const slot of order) {
        const next = waiting[slot].shift();
        if (next && legs.length < MAX_LEGS) legs.push(next);
      }
    }
    return legs.filter(hasWork);
  }

  if (kind === 'les') {
    const heard = input.heard ?? new Set<string>();
    const parts = chunks(heard.size > 0 ? pickAmong(input, w => heard.has(w.id)) : [], LESSON_WORDS, MIN_STUMBLE);
    return Array.from({ length: LESSON_LEGS }, (_, i) => sentenceLeg(
      parts[i] ?? [], 1, points.slice(i * LESSON_POINTS, (i + 1) * LESSON_POINTS),
    )).filter(hasWork);
  }

  if (kind === 'thema') {
    const picked = pickAmong(input, w => w.category === input.theme);
    return chunks(picked, CHUNK, MIN_RIDE).map((part, i, all) => sentenceLeg(part, i === all.length - 1 ? WAGONS : 0)).filter(hasWork);
  }

  if (kind === 'snel') {
    const ids = pickQuick({ words, states, today, atLeast: QUICK_SIZE });
    return chunks(ids.slice(0, QUICK_SIZE * MAX_LEGS), QUICK_SIZE, MIN_QUICK).map(quickLeg);
  }

  if (kind === 'struikel') {
    const all = stumbles.filter(id => known.has(id));
    const open = all.filter(id => !doneOn(states[id] ?? {}, today));
    const ids = open.length > 0 ? open : all;
    return chunks(ids.slice(0, STUMBLE_SIZE * MAX_LEGS), STUMBLE_SIZE, MIN_STUMBLE).map(stumbleLeg);
  }

  const word = words.find(w => w.id === input.wordId);
  if (!word) return [];
  const mates = words
    .filter(w => w.id !== word.id && wordDue(states[w.id] ?? {}, today) !== null)
    .map(w => ({ id: w.id, near: w.category === word.category ? 0 : 1, recall: recallOf(states[w.id] ?? {}, today) }))
    .sort((a, b) => a.near - b.near || a.recall - b.recall)
    .slice(0, 4).map(m => typed(m.id));
  const self = asRideWord(word.id);
  const once = compose([self]).cards[0];
  const twice = compose([self]).cards[0];
  // Een nieuw woord maakt eerst kennis; anders haal je het los uit je hoofd.
  const start = wordDue(states[word.id] ?? {}, today) === null ? compose([{ ...self, mode: 'mc' }]).cards[0] : typed(word.id);
  return [{ form: 'woord', between: [], after: [], cards: [start, ...mates.slice(0, 2), once, ...mates.slice(2), twice] }];
}

const hasWork = (leg: Leg): boolean => leg.cards.length + leg.between.length + leg.after.length > 0;

/** Gelijke stukken; een staart die te kort is voor een eigen stuk gaat bij het vorige. */
function chunks<T>(items: T[], size: number, least: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  if (out.length > 1 && out[out.length - 1].length < least) {
    const tail = out.pop()!;
    out[out.length - 1].push(...tail);
  }
  return out;
}

/** Zoveel woorden moeten er minstens tussen twee oefeningen zitten. */
const GAP = 3;

/**
 * Is het na dit woord tijd voor een oefening? Nooit midden in een zin: die maak
 * je eerst af. `last` is de plek waar de vorige oefening zat, of null.
 */
export function timeForExercise(queue: Card[], index: number, last: number | null): boolean {
  if (index === 0 || sameSentence(queue[index - 1], queue[index])) return false;
  return last === null || index - last >= GAP;
}
