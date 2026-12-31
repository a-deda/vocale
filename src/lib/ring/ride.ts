import { addDays, retrievabilityToday, startingState, wordDue } from '@/lib/fsrs';
import type { FsrsMode, FsrsState, QueueItem } from '@/lib/fsrs';
import type { ConstructionId } from '@/lib/grammar/constructions';
import type { Exercise } from '@/lib/grammar/types';
import type { Word } from '@/types/word';
import type { Seen } from './seen';
import { plain, render, variantCount, wordsIn } from './sentence';
import type { Sentence, SentenceRow } from './sentence';

/**
 * Een rit samenstellen.
 *
 * Er is één stapel. Wat FSRS vandaag wil zien, mag mee; de laatste les bepaalt
 * alleen wie er vooraan staat. Is er meer dan er in een rit past, dan wacht de
 * rest gewoon. FSRS rekent met de dagen die echt verstreken zijn, dus later is
 * nooit verloren, en van een berg merk je onderweg niets.
 */

export type States = Partial<Record<FsrsMode, FsrsState>>;
type Rng = () => number;

/** Zoveel nieuwe woorden per dag; meer onthoud je toch niet in één keer. */
export const MAX_NEW = 5;
/** Een rit is nooit leeg: dan komen de zwakste woorden langs, ook als het nog niet hoeft. */
export const MIN_RIDE = 8;
/** Zoveel woorden gaan er in het eerste stuk van de dagrit. */
export const FIRST = 10;
/** Daarvan zijn er hooguit zoveel nieuw: elk nieuw woord komt in hetzelfde stuk nog eens terug. */
const FIRST_NEW = 3;
const MIN_SHARE = 0.6;
/** Zoveel telt het mee dat een woord in de les viel, uitgedrukt in kans dat je het nog weet. */
const HEARD_BONUS = 0.15;
/** Van de nieuwe woorden maakt de eerste helft kennis via luisteren. */
const LISTEN_SHARE = 0.5;

export interface RideWord extends QueueItem {
  /** De kans dat je het nu nog weet. */
  recall: number;
}

export interface PickInput {
  words: Word[];
  states: Record<string, States>;
  today: string;
  /** Zoveel woorden krijgen een zin. */
  goal: number;
  /** Zoveel nieuwe woorden mogen er vandaag nog bij. */
  fresh?: number;
  /** Woorden die in de laatste les vielen. */
  heard?: ReadonlySet<string>;
  /** Woorden die je in die les niet paraat had. Die wachten niet op hun beurt. */
  missed?: ReadonlySet<string>;
}

/** De dag van de laatste getypte beurt. */
export const doneOn = (state: States, day: string): boolean =>
  state.typed_nl_it?.lastReviewedAt?.split('T')[0] === day;

export function shuffle<T>(items: T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const weakest = (a: RideWord, b: RideWord) => a.recall - b.recall || a.cardId.localeCompare(b.cardId);

/** Wie er vandaag aan de beurt is, wie nog kan wachten en wie nieuw is. Zonder loting. */
function sortOut({ words, states, today, fresh = MAX_NEW, goal, missed = new Set<string>() }: PickInput) {
  const due: RideWord[] = [];
  const later: RideWord[] = [];
  const unseen: Word[] = [];
  for (const word of words) {
    const state = states[word.id] ?? {};
    const dueDate = wordDue(state, today);
    if (dueDate === null) { unseen.push(word); continue; }
    const recall = retrievabilityToday(startingState(state, 'typed_nl_it'), today) ?? 0;
    ((dueDate <= today || missed.has(word.id)) && !doneOn(state, today) ? due : later).push({ cardId: word.id, mode: 'typed_nl_it', dueDate, recall });
  }
  // Wat je in de les miste, staat vooraan, hoe vast het volgens de planning ook zat.
  due.sort((a, b) => Number(missed.has(b.cardId)) - Number(missed.has(a.cardId)) || weakest(a, b));
  later.sort(weakest);
  unseen.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));
  const chosen = unseen.slice(0, Math.max(0, Math.min(fresh, goal)));
  const introduce = chosen.map((word, i): RideWord => ({
    cardId: word.id, dueDate: null, recall: 0, mode: i < chosen.length * LISTEN_SHARE ? 'listen_type' : 'mc',
  }));
  return { due, later, introduce };
}

/**
 * De woorden van de dagrit die een zin krijgen, in twee porties. Het eerste stuk
 * begint bij wat er in je laatste les viel; daarna gaat het zwakste voor, want
 * dat haal je zonder zin niet meer op.
 */
export function pickDay(input: PickInput): { first: RideWord[]; more: RideWord[] } {
  const { goal, heard = new Set<string>() } = input;
  const { due, later, introduce } = sortOut(input);
  const size = Math.min(goal, FIRST);

  const opening = introduce.slice(0, FIRST_NEW);
  const fromLesson = due.filter(w => heard.has(w.cardId)).slice(0, size - opening.length);
  const taken = new Set(fromLesson.map(w => w.cardId));
  const worth = (w: RideWord) => w.recall - (heard.has(w.cardId) ? HEARD_BONUS : 0);
  const rest = due.filter(w => !taken.has(w.cardId)).sort((a, b) => worth(a) - worth(b) || weakest(a, b));
  const pool = [...introduce.slice(FIRST_NEW), ...rest];

  const missing = size - opening.length - fromLesson.length;
  // De overige nieuwe woorden horen bij het tweede stuk, dus vullen we aan uit `rest`.
  const first = [...opening, ...fromLesson, ...rest.slice(0, missing)];
  const used = new Set(first.map(w => w.cardId));
  const more = pool.filter(w => !used.has(w.cardId)).slice(0, goal - first.length);

  const floor = Math.min(goal, MIN_RIDE);
  if (first.length + more.length < floor) first.push(...later.slice(0, floor - first.length - more.length));
  return { first, more };
}

/** De woorden van een rit over één ding: een thema, of wat er in de laatste les viel. */
export function pickAmong(input: PickInput, belongs: (word: Word) => boolean): RideWord[] {
  const { goal } = input;
  const { due, later, introduce } = sortOut({ ...input, words: input.words.filter(belongs) });
  const picked = [...introduce, ...due.slice(0, goal - introduce.length)];
  // Zit alles goed vast, dan wordt een rit korter, maar niet half leeg.
  const floor = Math.min(goal, Math.max(MIN_RIDE, Math.round(goal * MIN_SHARE)));
  if (picked.length < floor) picked.push(...later.slice(0, floor - picked.length));
  return picked;
}

/** Een zin op het bord, met de plekken die nog open staan. */
export interface Stage {
  sentence: Sentence;
  /** Woorden die in deze zin nog gevraagd worden; het eerste is nu aan de beurt. */
  open: string[];
}

export interface Card extends QueueItem {
  stage?: Stage;
  /** Snelrit: zodra het woord er staat, komt het volgende. */
  quick?: boolean;
}

/** Horen deze twee kaarten bij dezelfde zin op het bord? */
export const sameSentence = (a?: Card, b?: Card): boolean =>
  !!a?.stage && a.mode === 'typed_nl_it' && a.stage.sentence.id === b?.stage?.sentence.id && b.mode === 'typed_nl_it';

/** Meer dan drie gaten en er blijft geen zin over om op te steunen. */
const MAX_GAPS = 3;

export interface ComposeInput {
  picked: RideWord[];
  sentences: SentenceRow[];
  /** Woorden die nog in je lijst staan. */
  known: ReadonlySet<string>;
  seen: Seen;
  today: string;
  /** Het grammatica-onderwerp van vandaag: zinnen daarmee gaan voor. */
  topic?: ConstructionId | null;
  /** Hooguit zoveel zinnen om te rangeren. */
  wagonLimit?: number;
  rng?: Rng;
}

export interface Ride {
  cards: Card[];
  /** Aan het eind: zinnen van deze rit weer op volgorde zetten. */
  shunting: Exercise[];
}

export function composeRide({
  picked, sentences, known, seen, today, topic = null, wagonLimit, rng = Math.random,
}: ComposeInput): Ride {
  const isKnown = (id: string) => known.has(id);
  const byWord = new Map<string, Sentence[]>();
  const rowOf = new Map<string, SentenceRow>();
  for (const row of sentences) {
    const count = variantCount(row);
    const last = seen[row.id];
    const variant = last ? (last.variant + 1) % count : Math.floor(rng() * count);
    const sentence = render(row, variant, isKnown);
    rowOf.set(row.id, row);
    for (const id of wordsIn(sentence)) {
      const list = byWord.get(id);
      if (list) list.push(sentence);
      else byWord.set(id, [sentence]);
    }
  }

  const known2type = picked.filter(p => p.mode === 'typed_nl_it');
  const waiting = new Set(known2type.map(p => p.cardId));
  const used = new Set<string>();

  /** Wat deze zin nu waard is: hoeveel woorden hij dekt, en hoe vers hij is. */
  const value = (s: Sentence): number => {
    const hits = Math.min(MAX_GAPS, wordsIn(s).filter(id => waiting.has(id)).length);
    const last = seen[s.id]?.day;
    const fresh = !last ? 1.2 : last >= addDays(today, -10) ? -2 : 0;
    const row = rowOf.get(s.id)!;
    return hits + fresh + (topic && row.construction === topic ? 0.5 : 0) + rng() * 0.6;
  };
  const bestFor = (id: string): Sentence | null => {
    const options = (byWord.get(id) ?? []).filter(s => !used.has(s.id));
    return options.map(s => ({ s, v: value(s) })).sort((a, b) => b.v - a.v)[0]?.s ?? null;
  };

  const byId = new Map(picked.map(p => [p.cardId, p]));
  const card = (p: RideWord, stage?: Stage): Card => ({ cardId: p.cardId, mode: p.mode, dueDate: p.dueDate, stage });

  const groups: { cards: Card[]; recall: number }[] = [];
  for (const p of shuffle(known2type, rng)) {
    if (!waiting.has(p.cardId)) continue;
    const sentence = bestFor(p.cardId);
    if (!sentence) {
      waiting.delete(p.cardId);
      groups.push({ cards: [card(p)], recall: p.recall });
      continue;
    }
    used.add(sentence.id);
    // In leesvolgorde, met het gevraagde woord er in elk geval bij.
    const wanted = wordsIn(sentence).filter(id => waiting.has(id));
    const gaps = wanted.length <= MAX_GAPS ? wanted
      : wanted.filter(id => id === p.cardId || wanted.filter(x => x !== p.cardId).indexOf(id) < MAX_GAPS - 1);
    gaps.forEach(id => waiting.delete(id));
    const inGroup = gaps.map(id => byId.get(id)!);
    groups.push({
      cards: inGroup.map((g, i) => card(g, { sentence, open: gaps.slice(i) })),
      recall: inGroup.reduce((n, g) => n + g.recall, 0) / inGroup.length,
    });
  }

  // Beginnen met een zin die je waarschijnlijk weet rijdt prettiger weg.
  const first = groups.indexOf([...groups].sort((a, b) => b.recall - a.recall)[0]);
  if (first > 0) groups.unshift(...groups.splice(first, 1));

  // Nieuwe woorden verspreid, en vroeg genoeg om verderop nog een keer terug te komen.
  const intros = picked.filter(p => p.mode !== 'typed_nl_it').map(p => {
    const sentence = bestFor(p.cardId);
    if (sentence) used.add(sentence.id);
    return { cards: [card(p, sentence ? { sentence, open: [p.cardId] } : undefined)], recall: 0 };
  });
  intros.forEach((intro, i) => groups.splice(Math.min(groups.length, 1 + i * 3), 0, intro));

  const cards = groups.flatMap(g => g.cards);
  const staged = groups.flatMap(g => (g.cards[0].stage && g.cards[0].mode === 'typed_nl_it' ? [g.cards[0].stage.sentence] : []));
  return { cards, shunting: shuffle(staged, rng).flatMap(wagons).slice(0, wagonLimit ?? (cards.length >= MIN_RIDE ? 2 : 1)) };
}

const MIN_WAGONS = 5;
const MAX_WAGONS = 9;

/**
 * Rangeren: een zin van net, los op het spoor. De eerste wagon staat er al bij,
 * want in het Italiaans kan een zin vaak op meer manieren beginnen.
 */
export function wagons(sentence: Sentence): Exercise[] {
  const text = plain(sentence.it);
  const tiles = text.split(/\s+/);
  const inner = text.slice(0, -1);
  if (tiles.length < MIN_WAGONS || tiles.length > MAX_WAGONS || /[,;:.!?()«»"]/.test(inner)) return [];
  return [{
    id: `w_${sentence.id}`, construction: null, kind: 'order', source: 'words',
    prompt: plain(sentence.nl), hint: `Begint met "${tiles[0]}"`,
    answer: text, accept: [text],
  }];
}

/** Zoveel woorden van dit thema staan op je netvlies: de som van alle kansen. */
export interface StopTally {
  count: number;
  /** Naar schatting nu paraat. */
  known: number;
  fresh: number;
}

export function tallyStops(words: Word[], states: Record<string, States>, today: string): {
  all: StopTally; byStop: Map<string, StopTally>;
} {
  const all: StopTally = { count: 0, known: 0, fresh: 0 };
  const byStop = new Map<string, StopTally>();
  for (const word of words) {
    const key = word.category ?? '';
    const tally = byStop.get(key) ?? { count: 0, known: 0, fresh: 0 };
    byStop.set(key, tally);
    const state = startingState(states[word.id] ?? {}, 'typed_nl_it');
    const recall = state.stability === null ? 0 : retrievabilityToday(state, today) ?? 0;
    for (const t of [all, tally]) {
      t.count++;
      t.known += recall;
      if (state.stability === null) t.fresh++;
    }
  }
  return { all, byStop };
}
