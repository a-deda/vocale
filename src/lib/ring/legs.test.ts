import { describe, expect, it } from 'vitest';
import { addDays } from '@/lib/fsrs';
import type { FsrsState } from '@/lib/fsrs';
import type { Word } from '@/types/word';
import { judgeLoose, mentions, typedOut } from './judge';
import { DAY_POINTS, legMinutes, pickQuick, planRide, QUICK_SIZE, STUMBLE_SIZE, timeForExercise } from './legs';
import type { Leg, PlanInput } from './legs';
import type { Exercise } from '@/lib/grammar/types';
import { FIRST } from './ride';
import type { SentenceRow } from './sentence';
import { errorDaysOf, stumblingWords } from './stumbles';

const TODAY = '2026-12-28';
const TOMORROW = addDays(TODAY, 1);

const word = (id: string, category?: string): Word => ({
  id, original: id, translation: id, easeFactor: 2.5, interval: 0, repetitions: 0,
  nextReview: TODAY, createdAt: '2026-01-01', status: 'review', autoTranslated: false, consecutiveErrors: 0, category,
});
const typed = (stability: number, daysAgo: number): { typed_nl_it: FsrsState } => ({
  typed_nl_it: {
    stability, difficulty: 5, lastReviewedAt: `${addDays(TODAY, -daysAgo)}T10:00:00.000Z`,
    dueDate: addDays(TODAY, Math.round(stability) - daysAgo),
  },
});
function seeded(seed = 7) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}
const row = (id: string, ids: string[]): SentenceRow => ({
  id, it: `Ecco ${ids.map((w, i) => `[${i + 1}:${w}]`).join(' e poi ')} davvero bene.`,
  nl: `Hier ${ids.map((w, i) => `[${i + 1}:${w}]`).join(' en dan ')} echt goed.`,
  wordIds: ids, theme: 'casa', construction: null, hint: null, form: null,
});

const STOPS = ['casa', 'cucina', 'strada', 'viaggi'];
/** Een lijst zoals een echte: veel vervallen, verdeeld over thema's. */
const words = Array.from({ length: 240 }, (_, i) => word(`w${i}`, STOPS[i % STOPS.length]));
const states = Object.fromEntries(words.map((w, i) => [w.id, typed(20 + (i % 40), 25 + (i % 60))]));
const sentences = Array.from({ length: 120 }, (_, i) => row(`z${i}`, [`w${i * 2}`, `w${(i * 2 + 4) % 240}`]));
const exercise = (id: string, over: Partial<Exercise> = {}): Exercise => ({
  id, construction: 'futuro', kind: 'gap', source: 'bank', prompt: 'Domani ___ .', answer: 'andrò', accept: ['andrò'], ...over,
} as Exercise);
const points = Array.from({ length: 20 }, (_, i) => exercise(`l_punt${i}_a`, { source: 'lesson' }));
const grammar = { id: 'futuro' as const, first: false, waits: false, exercises: Array.from({ length: 6 }, (_, i) => exercise(`f${i}`)) };
/** Een derde van je lijst viel in de les. */
const heard = new Set(words.filter((_, i) => i % 3 === 0).map(w => w.id));
const plan = (over: Partial<PlanInput> = {}): Leg[] => planRide({
  kind: 'dag', words, states, today: TODAY, goal: 24, stumbles: words.slice(100, 112).map(w => w.id),
  points: points.slice(0, DAY_POINTS), grammar, heard, sentences, seen: {}, rng: seeded(), ...over,
});
const ids = (leg: Leg) => [...new Set(leg.cards.map(c => c.cardId))];
const forms = (legs: Leg[]) => legs.map(l => l.form);

describe('de rit van vandaag', () => {
  it('mengt alles, en duurt met vijf stukken een kwartier', () => {
    const legs = plan();
    expect(legs).toHaveLength(5);
    expect(new Set(forms(legs))).toEqual(new Set(['zinnen', 'snel', 'rangeren', 'grammatica', 'struikel']));
    const minutes = legs.map(legMinutes);
    for (const m of minutes) expect(m).toBeLessThanOrEqual(5);
    expect(minutes.reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(12);
    expect(minutes.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(18);
  });

  it('begint altijd met iets uit je les: woorden die vielen, met je fouten ertussen', () => {
    const [first] = plan();
    expect(first.form).toBe('zinnen');
    expect(ids(first)).toHaveLength(FIRST);
    expect(ids(first).every(id => heard.has(id))).toBe(true);
    expect(first.between.map(e => e.id)).toEqual(points.slice(0, 4).map(e => e.id));
  });

  it('wisselt per dag van volgorde, en haalt grammatica naar voren als die te lang bleef liggen', () => {
    expect(forms(plan())).not.toEqual(forms(plan({ today: TOMORROW })));
    for (const today of [TODAY, TOMORROW]) {
      expect(forms(plan({ today, grammar: { ...grammar, waits: true } }))[1]).toBe('grammatica');
    }
  });

  it('vraagt geen enkel woord in twee stukken', () => {
    for (let seed = 1; seed < 30; seed++) {
      const all = plan({ rng: seeded(seed * 131) }).flatMap(ids);
      expect(new Set(all).size).toBe(all.length);
    }
  });

  it('slaat over wat je vandaag al deed', () => {
    const done = new Set(words.slice(0, 60).map(w => w.id));
    const now = Object.fromEntries(words.map(w => [w.id, done.has(w.id) ? typed(4, 0) : states[w.id]]));
    for (const id of plan({ states: now }).flatMap(ids)) expect(done.has(id)).toBe(false);
  });

  it('knipt nooit midden in een zin', () => {
    for (let seed = 1; seed < 30; seed++) {
      for (const leg of plan({ rng: seeded(seed * 977) })) {
        const last = leg.cards[leg.cards.length - 1];
        if (last?.stage) expect(last.stage.open).toHaveLength(1);
      }
    }
  });

  it('laat alleen zinnen rangeren die in hetzelfde stuk langs zijn geweest', () => {
    const legs = plan();
    const wagons = legs.filter(l => l.form === 'rangeren');
    expect(wagons.length).toBeGreaterThan(0);
    for (const leg of wagons) {
      const passed = new Set(leg.cards.flatMap(c => (c.stage ? [`w_${c.stage.sentence.id}`] : [])));
      for (const w of leg.after) expect(passed.has(w.id)).toBe(true);
    }
  });

  it('is zonder les, struikelwoorden en grammatica gewoon een rit met woorden', () => {
    const legs = plan({ points: [], heard: undefined, stumbles: [], grammar: null });
    expect(legs.length).toBeGreaterThan(2);
    expect(legs.every(l => l.between.length === 0 && l.form !== 'grammatica')).toBe(true);
  });

  it('is er ook met alleen grammatica, en is leeg als er echt niets is', () => {
    expect(forms(plan({ words: [], points: [], stumbles: [] }))).toEqual(['grammatica']);
    expect(plan({ words: [], points: [], stumbles: [], grammar: null })).toEqual([]);
  });

  it('knoopt een korte rit in één stuk aan elkaar, met het rangeren aan het eind', () => {
    const legs = plan({ words: words.slice(0, 12), goal: 10, stumbles: [], points: [], grammar: null });
    expect(legs).toHaveLength(1);
    expect(legs[0].after.length).toBeGreaterThan(0);
  });
});

describe('een oefening tussen de woorden', () => {
  const free = (n: number) => Array.from({ length: n }, (_, i) => ({ cardId: `w${i}`, mode: 'typed_nl_it' as const, dueDate: null }));

  it('komt nooit als eerste, en laat steeds drie woorden ertussen', () => {
    const queue = free(9);
    expect(timeForExercise(queue, 0, null)).toBe(false);
    expect(timeForExercise(queue, 1, null)).toBe(true);
    expect(timeForExercise(queue, 3, 1)).toBe(false);
    expect(timeForExercise(queue, 4, 1)).toBe(true);
  });

  it('breekt geen zin af waar nog een plek openstaat', () => {
    for (const leg of plan()) {
      for (let i = 1; i < leg.cards.length; i++) {
        const [a, b] = [leg.cards[i - 1], leg.cards[i]];
        if (a.stage && b.stage && a.stage.sentence.id === b.stage.sentence.id) expect(timeForExercise(leg.cards, i, null)).toBe(false);
      }
    }
  });
});

describe('een rit over één ding', () => {
  it('oefent na een les je fouten en de woorden die vielen, en niets anders', () => {
    const legs = plan({ kind: 'les', points: points.slice(0, 15), grammar: null });
    expect(legs).toHaveLength(3);
    expect(legs.flatMap(l => l.between)).toHaveLength(15);
    expect(legs.flatMap(ids).every(id => heard.has(id))).toBe(true);
  });

  it('gaat na een les ook zonder woorden of zonder fouten door', () => {
    expect(plan({ kind: 'les', heard: new Set(), points: points.slice(0, 3), grammar: null })).toHaveLength(1);
    expect(plan({ kind: 'les', points: [], grammar: null }).length).toBeGreaterThan(0);
    expect(plan({ kind: 'les', heard: new Set(), points: [], grammar: null })).toEqual([]);
  });

  it('houdt een thema zuiver', () => {
    const legs = plan({ kind: 'thema', theme: 'strada', grammar: null, points: [] });
    const all = legs.flatMap(ids);
    expect(all).toHaveLength(24);
    expect(all.every(id => words.find(w => w.id === id)!.category === 'strada')).toBe(true);
    expect(plan({ kind: 'thema', theme: 'teatro', grammar: null, points: [] })).toEqual([]);
  });

  it('laat struikelwoorden eerst allemaal los langskomen en dan in een zin', () => {
    const [leg] = plan({ kind: 'struikel', grammar: null, points: [] });
    const n = leg.cards.length / 2;
    expect(n).toBe(STUMBLE_SIZE);
    expect(leg.cards.slice(0, n).every(c => !c.stage)).toBe(true);
    expect(leg.cards.slice(n).some(c => c.stage)).toBe(true);
    expect(new Set(leg.cards.slice(0, n).map(c => c.cardId))).toEqual(new Set(leg.cards.slice(n).map(c => c.cardId)));
  });
});

describe('de snelrit', () => {
  it('neemt vervallen woorden die je nog kunt weten, het wankelste eerst', () => {
    const list = ['stevig', 'wankel', 'kwijt', 'later', 'nieuw', 'vandaag'].map(id => word(id));
    const s = { stevig: typed(20, 21), wankel: typed(20, 60), kwijt: typed(2, 200), later: typed(90, 5), vandaag: typed(3, 0) };
    expect(pickQuick({ words: list, states: s, today: TODAY })).toEqual(['stevig', 'wankel', 'kwijt'].sort((a, b) =>
      ({ wankel: 0, stevig: 1, kwijt: 2 })[a]! - ({ wankel: 0, stevig: 1, kwijt: 2 })[b]!));
    expect(pickQuick({ words: list, states: s, today: TODAY, atLeast: 4 })).toEqual(['wankel', 'stevig', 'kwijt', 'later']);
  });

  it('is op zichzelf een kwartier, met elk woord één keer en als snelle kaart', () => {
    const legs = plan({ kind: 'snel' });
    expect(legs).toHaveLength(5);
    for (const leg of legs) {
      expect(leg.cards).toHaveLength(QUICK_SIZE);
      expect(leg.cards.every(c => c.quick && !c.stage)).toBe(true);
    }
    expect(new Set(legs.flatMap(ids)).size).toBe(QUICK_SIZE * 5);
  });
});

describe('één woord', () => {
  it('komt drie keer langs, met andere woorden ertussen en niet twee keer in dezelfde zin', () => {
    const extra = [...sentences, row('extra', ['w8'])];
    const [leg] = plan({ kind: 'woord', wordId: 'w8', sentences: extra });
    const at = leg.cards.flatMap((c, i) => (c.cardId === 'w8' ? [i] : []));
    expect(at).toEqual([0, 3, 6]);
    expect(leg.cards[0].stage).toBeUndefined();
    const used = [3, 6].map(i => leg.cards[i].stage?.sentence.id);
    expect(used[0]).toBeDefined();
    expect(used[0]).not.toBe(used[1]);
  });

  it('begint bij een nieuw woord met een kennismaking', () => {
    const [leg] = plan({ kind: 'woord', wordId: 'vers', words: [...words, word('vers', 'casa')] });
    expect(leg.cards[0]).toMatchObject({ cardId: 'vers', mode: 'mc' });
    expect(plan({ kind: 'woord', wordId: 'weg' })).toEqual([]);
  });
});

describe('struikelwoorden', () => {
  const log = (cardId: string, day: string) => ({ cardId, reviewedAt: `${day}T12:00:00.000Z` });

  it('telt dagen, geen fouten, en laat los zodra het woord een maand blijft hangen', () => {
    const days = errorDaysOf([
      ...['2026-10-01', '2026-11-01', '2026-12-01'].flatMap(d => [log('mis', d), log('vast', d)]),
      ...Array.from({ length: 5 }, () => log('eendag', '2026-12-01')),
      ...['2026-09-01', '2026-10-01', '2026-11-01', '2026-12-01'].map(d => log('erger', d)),
    ]);
    const s = { mis: typed(4, 10), vast: typed(45, 10), eendag: typed(3, 10), erger: typed(6, 10) };
    expect(stumblingWords(Object.keys(s).map(id => word(id)), s, days)).toEqual(['erger', 'mis']);
  });
});

describe('nakijken zonder zin', () => {
  it('gaat pas door als het hele woord er staat, accenten en apostrof daargelaten', () => {
    expect(typedOut('la sogli', 'la soglia')).toBeNull();
    expect(typedOut('soglia', 'la soglia')).toBeNull();
    expect(typedOut('La Soglia ', 'la soglia')).toBe('whole');
    expect(typedOut('l affitto', "l'affitto")).toBe('whole');
    expect(typedOut('perche', 'perché')).toBe('whole');
    expect(typedOut('mio', 'mio (agg.)')).toBe('whole');
  });

  it('neemt elke vorm die in je lijst staat', () => {
    expect(typedOut('ci vuole', 'ci vogliono; ci vuole')).toBe('whole');
    expect(typedOut('il dito', 'il dito / le dita')).toBe('whole');
    expect(typedOut('la camera', 'la stanza', ['la camera'])).toBe('whole');
  });

  it('herkent een ander lidwoord, en wacht als er nog een langer antwoord mogelijk is', () => {
    expect(typedOut('il soglia', 'la soglia')).toBe('article');
    expect(typedOut('il porta', 'la soglia')).toBeNull();
    expect(typedOut('portare', 'portare via', ['portare'])).toBeNull();
    expect(typedOut('portare via', 'portare via', ['portare'])).toBe('whole');
  });

  it('noemt alleen het lidwoord als alleen dat mis is', () => {
    expect(judgeLoose('soglia', 'la soglia')).toEqual({ result: 'almost', note: 'article' });
    expect(judgeLoose('il soglia', 'la soglia')).toEqual({ result: 'almost', note: 'article' });
    expect(judgeLoose('la porta', 'la soglia').result).toBe('wrong');
    expect(judgeLoose('la soglia', 'la soglia').result).toBe('correct');
  });

  it('vindt een woord terug in een zin uit de les, maar niet als deel van een ander woord', () => {
    expect(mentions('Ho visto la soglia rotta.', 'la soglia')).toBe(true);
    expect(mentions("Era l'armadio di mia nonna.", "l'arma")).toBe(false);
    expect(mentions('Vado di fretta.', 'di')).toBe(false);
  });
});
