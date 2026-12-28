import { describe, expect, it } from 'vitest';
import { addDays } from '@/lib/fsrs';
import type { FsrsState } from '@/lib/fsrs';
import type { Word } from '@/types/word';
import { judgeLoose, mentions, typedOut } from './judge';
import { besides, legMinutes, pickQuick, planRide, QUICK_SIZE, STUMBLE_SIZE, timetable } from './legs';
import type { Leg, PlanInput } from './legs';
import { pickWords } from './ride';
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
/** Een lijst zoals een echte: veel vervallen, verdeeld over haltes. */
const words = Array.from({ length: 240 }, (_, i) => word(`w${i}`, STOPS[i % STOPS.length]));
const states = Object.fromEntries(words.map((w, i) => [w.id, typed(20 + (i % 40), 25 + (i % 60))]));
const sentences = Array.from({ length: 120 }, (_, i) => row(`z${i}`, [`w${i * 2}`, `w${(i * 2 + 4) % 240}`]));
const picked = pickWords({ words, states, today: TODAY, goal: 24, stop: 'casa', lapSize: 24 });
const plan = (over: Partial<PlanInput> = {}): Leg[] => planRide({
  kind: 'ring', words, states, today: TODAY, picked, stumbles: words.slice(100, 112).map(w => w.id),
  sentences, seen: {}, rng: seeded(), ...over,
});
const ids = (leg: Leg) => [...new Set(leg.cards.map(c => c.cardId))];

describe('de dienstregeling', () => {
  it('begint bij de halte en geeft op een gewone dag een kwartier in vijf stukken', () => {
    const legs = timetable({ halt: 24, quick: 200, stumble: 8, today: TODAY });
    expect(legs[0]).toEqual({ form: 'zinnen', size: 12 });
    expect(legs).toHaveLength(5);
    expect(legs.map(l => l.form).sort()).toEqual(['rangeren', 'snel', 'snel', 'struikel', 'zinnen']);
    const minutes = legs.map(legMinutes);
    for (const m of minutes) expect(m).toBeLessThanOrEqual(4);
    expect(minutes.reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(12);
    expect(minutes.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(17);
  });

  it('wisselt per dag van volgorde, en zet twee snelritten nooit achter elkaar als er iets tussen kan', () => {
    const at = (day: string) => timetable({ halt: 24, quick: 200, stumble: 8, today: day }).map(l => l.form);
    expect(at(TODAY)).not.toEqual(at(TOMORROW));
    for (const day of [TODAY, TOMORROW]) {
      const forms = at(day);
      expect(forms.some((f, i) => f === 'snel' && forms[i + 1] === 'snel')).toBe(false);
    }
  });

  it('laat weg waar te weinig woorden voor zijn', () => {
    expect(timetable({ halt: 16, quick: 9, stumble: 3, today: TODAY })).toEqual([{ form: 'zinnen', size: 16 }]);
    expect(timetable({ halt: 0, quick: 90, stumble: 8, today: TODAY })).toEqual([]);
  });

  it('verdeelt een lange halte in gelijke stukken, zonder staartje', () => {
    const sizes = timetable({ halt: 40, quick: 0, stumble: 0, today: TODAY }).map(l => l.size);
    expect(sizes).toEqual([12, 14, 14]);
    expect(timetable({ halt: 27, quick: 0, stumble: 0, today: TODAY }).map(l => l.size)).toEqual([12, 8, 7]);
  });
});

describe('een hele rit', () => {
  it('vraagt geen enkel woord in twee stukken, en brengt iedereen van de halte langs', () => {
    for (let seed = 1; seed < 30; seed++) {
      const legs = plan({ rng: seeded(seed * 131) });
      const all = legs.flatMap(ids);
      expect(new Set(all).size).toBe(all.length);
      for (const p of picked) expect(all).toContain(p.cardId);
    }
  });

  it('knipt nooit midden in een zin', () => {
    for (let seed = 1; seed < 30; seed++) {
      const legs = plan({ rng: seeded(seed * 977) });
      for (const leg of legs) {
        const last = leg.cards[leg.cards.length - 1];
        if (last.stage) expect(last.stage.open).toHaveLength(1);
      }
    }
  });

  it('laat alleen zinnen rangeren die al langs zijn geweest', () => {
    const legs = plan();
    const passed = new Set<string>();
    for (const leg of legs) {
      if (leg.form === 'zinnen' || leg.form === 'rangeren') {
        for (const c of leg.cards) if (c.stage) passed.add(`w_${c.stage.sentence.id}`);
        for (const w of leg.shunting) expect(passed.has(w.id)).toBe(true);
      }
    }
    expect(legs.flatMap(l => l.shunting).length).toBeGreaterThan(0);
    expect(new Set(legs.flatMap(l => l.shunting.map(w => w.id))).size).toBe(legs.flatMap(l => l.shunting).length);
  });

  it('geeft een korte rit in één stuk met het rangeren aan het eind, zoals altijd', () => {
    const short = pickWords({ words: words.slice(0, 40), states, today: TODAY, goal: 10, stop: 'casa', lapSize: 24 });
    const legs = plan({ words: words.slice(0, 12), picked: short.filter(p => Number(p.cardId.slice(1)) < 12), stumbles: [] });
    expect(legs).toHaveLength(1);
    expect(legs[0].form).toBe('zinnen');
    expect(legs[0].shunting.length).toBeGreaterThan(0);
  });

  it('laat struikelwoorden eerst allemaal los langskomen en dan in een zin', () => {
    const leg = plan().find(l => l.form === 'struikel')!;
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

  it('slaat over wie al meerijdt naar de halte', () => {
    const { quick, hard } = besides({ words, states, today: TODAY, picked, stumbles: [picked[0].cardId, 'w101'] });
    expect(hard).toEqual(['w101']);
    for (const p of picked) expect(quick).not.toContain(p.cardId);
    expect(quick).not.toContain('w101');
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
