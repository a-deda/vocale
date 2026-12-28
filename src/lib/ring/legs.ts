import { daysBetween, retrievabilityToday, startingState, wordDue } from '@/lib/fsrs';
import type { ConstructionId } from '@/lib/grammar/constructions';
import type { Exercise } from '@/lib/grammar/types';
import type { Word } from '@/types/word';
import { composeRide, MIN_RIDE, sameSentence, shuffle } from './ride';
import type { Card, RideWord, States } from './ride';
import type { Seen } from './seen';
import type { SentenceRow } from './sentence';

/**
 * De tussenhaltes van een rit.
 *
 * Een rit bestaat uit stukken van een minuut of drie, elk in een andere vorm. Na
 * elk stuk mag je uitstappen of doorrijden. Het eerste stuk is altijd de halte in
 * zinnen; dat telt voor de ring en voor je reeks. De rest is meegenomen.
 */

/** ring = naar de volgende halte · de andere drie kies je zelf */
export type RideKind = 'ring' | 'snel' | 'struikel' | 'woord';

/**
 * zinnen    de woorden van de halte, op hun plek in een zin
 * snel      losse woorden van alle haltes, zonder knop en zonder pauze
 * struikel  woorden die steeds misgaan: eerst los, dan in een zin
 * rangeren  de rest van de halte, daarna zinnen op volgorde zetten
 * woord     één woord op een paar manieren
 */
export type LegForm = 'zinnen' | 'snel' | 'struikel' | 'rangeren' | 'woord';

export interface Leg {
  form: LegForm;
  cards: Card[];
  shunting: Exercise[];
}

/** Zoveel woorden van de halte in het eerste stuk, als er meer volgt. */
const FIRST = 12;
/** Tot hier knippen we niet: een staartje van twee woorden is geen tussenhalte. */
const UNCUT = 16;
const CHUNK = 14;
export const QUICK_SIZE = 25;
export const STUMBLE_SIZE = 8;
const MIN_QUICK = 10;
const MIN_STUMBLE = 4;
const WAGONS = 4;
/** Een eigen snelrit is ongeveer een kwartier. */
const MAX_LEGS = 5;

/** Onder deze kans is het geen kwestie van even ophalen meer; zo'n woord heeft een zin nodig. */
const QUICK_RECALL = 0.7;

export interface LegPlan {
  form: LegForm;
  size: number;
}

/** Seconden per woord, herkansingen meegerekend. Een struikelwoord komt twee keer langs. */
const SECONDS: Record<LegForm, number> = { zinnen: 14, rangeren: 14, snel: 7, struikel: 20, woord: 14 };
const SECONDS_PER_WAGON = 15;

export const legMinutes = ({ form, size }: LegPlan): number =>
  Math.max(1, Math.round((size * SECONDS[form] + (form === 'rangeren' ? WAGONS * SECONDS_PER_WAGON : 0)) / 60));

/** Zoveel woorden komen er in dit stuk langs; een struikelwoord telt één keer. */
export const legWords = (leg: Leg): number => new Set(leg.cards.map(c => c.cardId)).size;

/** Welke stukken er komen. De volgorde wisselt per dag, twee keer dezelfde vorm achter elkaar liever niet. */
export function timetable({ halt, quick, stumble, today }: {
  /** Woorden van de halte, losse woorden en struikelwoorden die klaarstaan. */
  halt: number; quick: number; stumble: number; today: string;
}): LegPlan[] {
  if (halt === 0) return [];
  const first = halt <= UNCUT ? halt : FIRST;
  const rest = halt - first;
  const parts = Math.ceil(rest / CHUNK);
  const waiting: Record<'halte' | 'snel' | 'struikel', LegPlan[]> = {
    halte: Array.from({ length: parts }, (_, i) => ({ form: 'rangeren' as const, size: Math.floor((rest + parts - 1 - i) / parts) })),
    snel: [quick, quick - QUICK_SIZE].filter(n => n >= MIN_QUICK).map(n => ({ form: 'snel' as const, size: Math.min(QUICK_SIZE, n) })),
    struikel: stumble >= MIN_STUMBLE ? [{ form: 'struikel', size: Math.min(STUMBLE_SIZE, stumble) }] : [],
  };
  const order = daysBetween('2026-01-01', today) % 2
    ? ['snel', 'halte', 'struikel'] as const
    : ['struikel', 'snel', 'halte'] as const;

  const legs: LegPlan[] = [{ form: 'zinnen', size: first }];
  for (let misses = 0, i = 0; misses < order.length; i++) {
    const next = waiting[order[i % order.length]].shift();
    if (next) legs.push(next);
    misses = next ? 0 : misses + 1;
  }
  return legs;
}

const dayOf = (timestamp: string | null | undefined): string | null => timestamp?.split('T')[0] ?? null;
const doneOn = (states: States, day: string): boolean => dayOf(states.typed_nl_it?.lastReviewedAt) === day;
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

/**
 * Wat er naast de halte klaarstaat voor deze rit. Geen woord komt in twee
 * stukken voor: wie al naar de halte meerijdt, hoeft niet ook nog in de snelrit.
 */
export function besides({ words, states, today, picked, stumbles }: Pool & { picked: RideWord[]; stumbles: string[] }) {
  const known = new Set(words.map(w => w.id));
  const aboard = new Set(picked.map(p => p.cardId));
  const hard = stumbles
    .filter(id => known.has(id) && !aboard.has(id) && !doneOn(states[id] ?? {}, today))
    .slice(0, STUMBLE_SIZE);
  return { hard, quick: pickQuick({ words, states, today, exclude: new Set([...aboard, ...hard]) }) };
}

const typed = (id: string, over: Partial<Card> = {}): Card => ({ cardId: id, mode: 'typed_nl_it', dueDate: null, ...over });

export interface PlanInput extends Pool {
  kind: RideKind;
  /** Wie er meerijdt naar de halte. */
  picked: RideWord[];
  /** Id's van je struikelwoorden, de lastigste eerst. */
  stumbles: string[];
  /** Bij `woord`: om welk woord het gaat. */
  wordId?: string;
  sentences: SentenceRow[];
  seen: Seen;
  topic?: ConstructionId | null;
  rng?: () => number;
}

/** Een hele rit, stuk voor stuk. De eerste vorm rijdt meteen; de rest ligt klaar. */
export function planRide(input: PlanInput): Leg[] {
  const { kind, words, states, today, stumbles, picked, sentences, seen, topic, rng = Math.random } = input;
  const known = new Set(words.map(w => w.id));
  const compose = (ids: RideWord[], rows = sentences, wagonLimit = 0) =>
    composeRide({ picked: ids, sentences: rows, known, seen, today, topic, wagonLimit, rng });
  const asRideWord = (id: string): RideWord => {
    const state = states[id] ?? {};
    const fresh = wordDue(state, today) === null;
    return { cardId: id, mode: fresh ? 'mc' : 'typed_nl_it', dueDate: null, why: fresh ? 'nieuw' : 'halte', recall: recallOf(state, today) };
  };

  const quickLeg = (ids: string[]): Leg => ({ form: 'snel', cards: shuffle(ids, rng).map(id => typed(id, { quick: true })), shunting: [] });
  /** Eerst allemaal los, daarna in dezelfde volgorde in een zin: zo zit er steeds een heel rondje tussen. */
  const stumbleLeg = (ids: string[]): Leg => {
    const staged = compose(ids.map(id => ({ ...asRideWord(id), mode: 'typed_nl_it' }))).cards;
    return { form: 'struikel', cards: [...staged.map(c => typed(c.cardId)), ...staged], shunting: [] };
  };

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

  if (kind === 'woord') {
    const word = words.find(w => w.id === input.wordId);
    if (!word) return [];
    const mates = words
      .filter(w => w.id !== word.id && wordDue(states[w.id] ?? {}, today) !== null)
      .map(w => ({ id: w.id, near: w.category === word.category ? 0 : 1, recall: recallOf(states[w.id] ?? {}, today) }))
      .sort((a, b) => a.near - b.near || a.recall - b.recall)
      .slice(0, 4).map(m => typed(m.id));
    const self = asRideWord(word.id);
    const once = compose([{ ...self, mode: 'typed_nl_it' }]).cards[0];
    const used = once.stage?.sentence.id;
    const twice = compose([{ ...self, mode: 'typed_nl_it' }], sentences.filter(s => s.id !== used)).cards[0];
    // Een nieuw woord maakt eerst kennis; anders haal je het los uit je hoofd.
    const start = self.mode === 'mc' ? compose([self]).cards[0] : typed(word.id);
    return [{ form: 'woord', shunting: [], cards: [start, ...mates.slice(0, 2), once, ...mates.slice(2), twice] }];
  }

  const { hard, quick } = besides({ words, states, today, picked, stumbles });
  const { cards, shunting } = compose(picked, sentences, Infinity);
  const plan = timetable({ halt: cards.length, quick: quick.length, stumble: hard.length, today });
  // Zonder ander stuk om het naartoe te schuiven staat het rangeren aan het eind van de halte zelf.
  const uncut = !plan.some(leg => leg.form === 'rangeren');

  const queue = [...cards];
  const singles = shuffle(quick.slice(0, QUICK_SIZE * 2), rng);
  const wagons = [...shunting];
  const passed = new Set<string>();

  return plan.map(({ form, size }): Leg => {
    if (form === 'snel') return quickLeg(singles.splice(0, size));
    if (form === 'struikel') return stumbleLeg(hard);

    // Een zin met meer open plekken maak je af voordat je kunt uitstappen.
    let end = Math.min(size, queue.length);
    while (end < queue.length && sameSentence(queue[end - 1], queue[end])) end++;
    const mine = queue.splice(0, end);
    for (const c of mine) if (c.stage) passed.add(`w_${c.stage.sentence.id}`);

    if (uncut) return { form, cards: mine, shunting: wagons.slice(0, mine.length >= MIN_RIDE ? 2 : 1) };
    if (form === 'zinnen') return { form, cards: mine, shunting: [] };
    // Alleen zinnen die al langs zijn geweest, anders verklapt de een de ander.
    const ready = wagons.filter(w => passed.has(w.id)).slice(0, WAGONS);
    for (const w of ready) wagons.splice(wagons.indexOf(w), 1);
    return { form: ready.length > 0 ? form : 'zinnen', cards: mine, shunting: ready };
  }).filter(leg => leg.cards.length > 0);
}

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
