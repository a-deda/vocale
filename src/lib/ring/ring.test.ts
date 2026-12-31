import { beforeEach, describe, expect, it } from 'vitest';
import type { FsrsState } from '@/lib/fsrs';
import { addDays } from '@/lib/fsrs';
import type { Word } from '@/types/word';
import { cutOut, grammarFromSentences, weekWagons } from './grammar';
import { firstLetter, judgeGap, wantsArticle } from './judge';
import { composeRide, FIRST, MAX_NEW, MIN_RIDE, pickAmong, pickDay, tallyStops, wagons } from './ride';
import type { PickInput } from './ride';
import { markSeen, readSeen } from './seen';
import { plain, render, surfaceOf, variantCount, wordsIn } from './sentence';
import type { SentenceRow } from './sentence';
import { RING } from './stops';

const TODAY = '2026-12-28';
const STOPS = ['casa', 'cucina', 'strada'];

const word = (id: string, category?: string, over: Partial<Word> = {}): Word => ({
  id, original: `parola ${id}`, translation: `woord ${id}`, category,
  easeFactor: 2.5, interval: 0, repetitions: 0, nextReview: '', createdAt: '2026-01-01T00:00:00Z',
  status: 'review', autoTranslated: false, consecutiveErrors: 0, ...over,
});
/** `ago` dagen geleden gedaan, met deze stabiliteit; vervalt dus na `stability` dagen. */
const typed = (stability: number, ago: number): { typed_nl_it: FsrsState } => ({
  typed_nl_it: { stability, difficulty: 5, lastReviewedAt: `${addDays(TODAY, -ago)}T10:00:00Z`, dueDate: addDays(TODAY, Math.round(stability) - ago) },
});
const row = (over: Partial<SentenceRow> = {}): SentenceRow => ({
  id: 'z1', it: 'Il [1:portone] è sempre [2:aperto].', nl: 'De [1:poort] staat altijd [2:open].',
  wordIds: ['a', 'b'], theme: 'casa', construction: null, hint: null, form: null, ...over,
});
/** Voorspelbaar, zodat een mislukking te herhalen is. */
const seeded = (seed = 7) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

describe('de ring', () => {
  it('heeft vierentwintig thema\'s met een eigen naam', () => {
    expect(RING).toHaveLength(24);
    expect(new Set(RING.map(s => s.key)).size).toBe(24);
    expect(new Set(RING.map(s => s.name)).size).toBe(24);
  });
});

describe('wie er instapt', () => {
  const base = (over: Partial<PickInput>): PickInput => ({ words: [], states: {}, today: TODAY, goal: 20, ...over });
  const all = (over: Partial<PickInput>) => { const { first, more } = pickDay(base(over)); return [...first, ...more]; };

  it('geeft na een lange pauze een gewone rit, geen berg', () => {
    const words = Array.from({ length: 400 }, (_, i) => word(`w${i}`, STOPS[i % 3]));
    const states = Object.fromEntries(words.map((w, i) => [w.id, typed(5 + (i % 60), 200)]));
    const { first, more } = pickDay(base({ words, states }));
    expect(first).toHaveLength(FIRST);
    expect(first.length + more.length).toBe(20);
  });

  it('zet voorop wat in je les viel, en daarna het zwakste', () => {
    const words = Array.from({ length: 30 }, (_, i) => word(`w${String(i).padStart(2, '0')}`));
    const states = Object.fromEntries(words.map((w, i) => [w.id, typed(5, 6 + i)]));
    const heard = new Set(['w00', 'w01', 'w02']);
    const { first } = pickDay(base({ words, states, heard }));
    // w00 staat het sterkst van allemaal, maar viel in de les.
    expect(first.slice(0, 3).map(p => p.cardId).sort()).toEqual(['w00', 'w01', 'w02']);
    expect(first[3].cardId).toBe('w29');
  });

  it('haalt terug wat je in de les niet paraat had, ook als het nog weken kon wachten', () => {
    const words = Array.from({ length: 30 }, (_, i) => word(`w${String(i).padStart(2, '0')}`));
    const states = { ...Object.fromEntries(words.map((w, i) => [w.id, typed(5, 6 + i)])), w10: typed(200, 40), w11: typed(200, 40) };
    // Er vielen meer woorden dan er in het eerste stuk passen; het gemiste mag daar niet achter verdwijnen.
    const heard = new Set(words.map(w => w.id));
    expect(all({ words, states, heard }).map(p => p.cardId)).not.toContain('w10');
    const missed = new Set(['w10', 'w11']);
    expect(pickDay(base({ words, states, heard, missed })).first.slice(0, 2).map(p => p.cardId)).toEqual(['w10', 'w11']);
    expect(pickAmong(base({ words, states, goal: 10, missed }), () => true).slice(0, 2).map(p => p.cardId)).toEqual(['w10', 'w11']);
    // Vandaag al gedaan? Dan is het klaar.
    expect(all({ words, states: { ...states, w10: typed(200, 0) }, heard, missed }).map(p => p.cardId)).not.toContain('w10');
  });

  it('haalt een woord uit de les niet naar voren als het nog niet hoeft', () => {
    const words = Array.from({ length: 20 }, (_, i) => word(`w${i}`)).concat(word('vast'));
    const states = { ...Object.fromEntries(words.map(w => [w.id, typed(5, 9)])), vast: typed(200, 3) };
    expect(all({ words, states, heard: new Set(['vast']) }).map(p => p.cardId)).not.toContain('vast');
  });

  it('is nooit leeg: anders komen de zwakste woorden langs', () => {
    const words = Array.from({ length: 30 }, (_, i) => word(`w${i}`, 'casa'));
    const states = Object.fromEntries(words.map((w, i) => [w.id, typed(100 + i, 3)]));
    const picked = all({ words, states });
    expect(picked).toHaveLength(MIN_RIDE);
    expect(picked[0].cardId).toBe('w0');
  });

  it('laat nieuwe woorden kennismaken, met een maximum per dag', () => {
    const words = [
      ...Array.from({ length: 30 }, (_, i) => word(`oud${i}`, 'casa')),
      ...Array.from({ length: 9 }, (_, i) => word(`nieuw${i}`)),
    ];
    const states = Object.fromEntries(words.slice(0, 30).map(w => [w.id, typed(3, 30)]));
    const fresh = (left?: number) => all({ words, states, fresh: left }).filter(p => p.mode !== 'typed_nl_it');
    expect(all({ words, states })).toHaveLength(20);
    expect(fresh()).toHaveLength(MAX_NEW);
    expect(fresh(2)).toHaveLength(2);
    expect(fresh(0)).toHaveLength(0);
    // In het eerste stuk hooguit drie: elk nieuw woord komt daar nog eens terug.
    expect(pickDay(base({ words, states })).first.filter(p => p.mode !== 'typed_nl_it')).toHaveLength(3);
  });

  it('typt alles wat al eens gezien is, en neemt geen woord dubbel', () => {
    const words = Array.from({ length: 60 }, (_, i) => word(`w${i}`, STOPS[i % 3]));
    const states = Object.fromEntries(words.slice(0, 50).map((w, i) => [w.id,
      i % 2 ? typed(2 + i, 20) : { mc: typed(2, 5).typed_nl_it }]));
    const picked = all({ words, states, goal: 40 });
    expect(new Set(picked.map(p => p.cardId)).size).toBe(picked.length);
    for (const p of picked) if (states[p.cardId]) expect(p.mode).toBe('typed_nl_it');
  });

  it('blijft bij een thema binnen dat thema, ook als er weinig vervallen is', () => {
    const words = Array.from({ length: 60 }, (_, i) => word(`w${i}`, STOPS[i % 3]));
    const states = Object.fromEntries(words.map(w => [w.id, typed(60, 3)]));
    const picked = pickAmong(base({ words, states }), w => w.category === 'casa');
    expect(picked).toHaveLength(12);
    expect(picked.every(p => Number(p.cardId.slice(1)) % 3 === 0)).toBe(true);
  });

  it('schat wat je nu paraat hebt', () => {
    const words = [word('a', 'casa'), word('b', 'casa'), word('c', 'cucina')];
    const { all, byStop } = tallyStops(words, { a: typed(100, 1), c: typed(5, 400) }, TODAY);
    expect(all).toMatchObject({ count: 3, fresh: 1 });
    expect(all.known).toBeGreaterThan(1);
    expect(all.known).toBeLessThan(2);
    expect(byStop.get('casa')!.count).toBe(2);
  });
});

describe('een zin', () => {
  it('weet welk stuk bij welk woord hoort', () => {
    const s = render(row());
    expect(plain(s.it)).toBe('Il portone è sempre aperto.');
    expect(plain(s.nl)).toBe('De poort staat altijd open.');
    expect(wordsIn(s)).toEqual(['a', 'b']);
    expect(surfaceOf(s, 'b')).toBe('aperto');
  });

  it('wisselt blokken in beide talen tegelijk', () => {
    const blocks = row({
      it: 'Vieni {alle sette|alle otto} {in [1:treno]|a [2:piedi]}.',
      nl: 'Kom je {om zeven uur|om acht uur} {met de [1:trein]|[2:lopend]}?',
    });
    expect(variantCount(blocks)).toBe(4);
    const all = [0, 1, 2, 3].map(v => { const s = render(blocks, v); return [plain(s.it), plain(s.nl)]; });
    expect(all[0]).toEqual(['Vieni alle sette in treno.', 'Kom je om zeven uur met de trein?']);
    expect(all[3]).toEqual(['Vieni alle otto a piedi.', 'Kom je om acht uur lopend?']);
    expect(new Set(all.map(a => a[0])).size).toBe(4);
    expect(wordsIn(render(blocks, 2))).toEqual(['b']);
  });

  it('maakt van een weggehaald woord gewone tekst', () => {
    const s = render(row(), 0, id => id === 'b');
    expect(plain(s.it)).toBe('Il portone è sempre aperto.');
    expect(wordsIn(s)).toEqual(['b']);
  });
});

describe('nakijken in een zin', () => {
  it('rekent de vorm uit de zin goed, met of zonder accent', () => {
    expect(judgeGap('scatola', 'scatola', 'la scatola')).toEqual({ result: 'correct' });
    expect(judgeGap(" L’Affitto ", "L'affitto", "l'affitto")).toEqual({ result: 'correct' });
    expect(judgeGap('e', 'è', 'essere')).toEqual({ result: 'correct' });
  });

  it('laat het lidwoord weg waar de zin het al heeft, en vraagt erom waar het hoort', () => {
    expect(judgeGap('la scatola', 'scatola', 'la scatola').result).toBe('correct');
    expect(judgeGap('scatola', 'La scatola', 'la scatola')).toEqual({ result: 'almost', note: 'article' });
    expect(wantsArticle("L'affitto")).toBe(true);
    expect(wantsArticle('illusione')).toBe(false);
  });

  it('ziet het goede woord in de verkeerde vorm als bijna goed', () => {
    expect(judgeGap('bussare', 'bussa', 'bussare')).toEqual({ result: 'almost', note: 'form' });
    expect(judgeGap('bussano', 'bussa', 'bussare')).toEqual({ result: 'almost', note: 'form' });
    expect(judgeGap('spoglio', 'spoglia', 'spoglio')).toEqual({ result: 'almost', note: 'form' });
    expect(judgeGap('scatole', 'scatola', 'la scatola')).toEqual({ result: 'almost', note: 'form' });
  });

  it('noemt een tikfout een tikfout', () => {
    expect(judgeGap('sctola', 'scatola', 'la scatola')).toEqual({ result: 'almost', note: 'spelling' });
  });

  it('vraagt bij een synoniem om het andere woord in plaats van het fout te rekenen', () => {
    expect(judgeGap('la camera', 'stanza', 'la stanza', ['la camera']).result).toBe('synonym');
  });

  it('rekent een ander woord fout, ook als het er een stuk van is', () => {
    expect(judgeGap('casa', 'casale', 'il casale').result).toBe('almost');
    expect(judgeGap('casa', 'casale', 'il casale', [], new Set(['casa', 'casale'])).result).toBe('wrong');
    expect(judgeGap('finestra', 'scatola', 'la scatola').result).toBe('wrong');
    expect(judgeGap('', 'scatola', 'la scatola').result).toBe('wrong');
  });

  it('geeft de eerste letter van het woord, niet van het lidwoord', () => {
    expect(firstLetter("L'affitto")).toBe('a');
    expect(firstLetter('gli occhiali')).toBe('o');
  });
});

describe('de rit', () => {
  const words = ['a', 'b', 'c', 'd'].map(id => word(id, 'casa'));
  const states = Object.fromEntries(words.map(w => [w.id, typed(5, 6)]));
  const picked = pickAmong({ words, states, today: TODAY, goal: 20 }, () => true);
  const known = new Set(words.map(w => w.id));

  it('zet woorden die in één zin passen samen op het bord, in leesvolgorde', () => {
    const { cards } = composeRide({ picked, sentences: [row()], known, seen: {}, today: TODAY, rng: seeded() });
    expect(cards).toHaveLength(4);
    const at = cards.findIndex(c => c.cardId === 'a');
    expect(cards[at].stage!.open).toEqual(['a', 'b']);
    expect(cards[at + 1]).toMatchObject({ cardId: 'b' });
    expect(cards[at + 1].stage!.open).toEqual(['b']);
  });

  it('oefent een woord zonder zin los', () => {
    const { cards } = composeRide({ picked, sentences: [row()], known, seen: {}, today: TODAY, rng: seeded() });
    expect(cards.find(c => c.cardId === 'c')!.stage).toBeUndefined();
  });

  it('kiest een andere zin dan die van vorige week, en een met het onderwerp van vandaag', () => {
    const sentences = [
      row({ id: 'oud', it: 'Ho una [1:casa].', wordIds: ['a'] }),
      row({ id: 'nieuw', it: 'Vedo la [1:casa].', wordIds: ['a'] }),
    ];
    for (let seed = 1; seed < 20; seed++) {
      const { cards } = composeRide({
        picked: picked.slice(0, 1), sentences, known, today: TODAY, rng: seeded(seed * 991),
        seen: { oud: { day: addDays(TODAY, -3), variant: 0 } },
      });
      expect(cards[0].stage!.sentence.id).toBe('nieuw');
    }
  });

  it('vraagt elk woord precies één keer, hoeveel zinnen er ook overlappen', () => {
    const sentences = [
      row({ id: '1' }),
      row({ id: '2', it: '[1:Uno] e [2:due] e [3:tre] e [4:quattro].', wordIds: ['a', 'b', 'c', 'd'] }),
      row({ id: '3', it: '[1:Tre] o [2:quattro].', wordIds: ['c', 'd'] }),
    ];
    for (let seed = 1; seed < 40; seed++) {
      const { cards } = composeRide({ picked, sentences, known, seen: {}, today: TODAY, rng: seeded(seed * 77) });
      expect(cards.map(c => c.cardId).sort()).toEqual(['a', 'b', 'c', 'd']);
      for (const c of cards) {
        if (!c.stage) continue;
        expect(c.stage.open[0]).toBe(c.cardId);
        expect(c.stage.open.length).toBeLessThanOrEqual(3);
      }
    }
  });

  it('laat een nieuw woord kennismaken in een zin', () => {
    const fresh = [...words, word('n', 'casa')];
    const mix = pickAmong({ words: fresh, states, today: TODAY, goal: 20 }, () => true);
    const { cards } = composeRide({
      picked: mix, sentences: [row({ id: 'n1', it: 'Ecco il [1:gatto].', wordIds: ['n'] })],
      known: new Set(fresh.map(w => w.id)), seen: {}, today: TODAY, rng: seeded(),
    });
    expect(cards.find(c => c.cardId === 'n')!.stage!.sentence.id).toBe('n1');
  });
});

describe('rangeren', () => {
  it('maakt van een zin een oefening waarvan het begin vaststaat', () => {
    const [exercise] = wagons(render(row()));
    expect(exercise).toMatchObject({ kind: 'order', answer: 'Il portone è sempre aperto.', hint: 'Begint met "Il"' });
  });

  it('slaat zinnen over die te kort zijn of een komma hebben', () => {
    expect(wagons(render(row({ it: 'Ho [1:fame].' })))).toEqual([]);
    expect(wagons(render(row({ it: 'Se piove, resto a [1:casa] con te.' })))).toEqual([]);
  });
});

describe('grammatica uit dezelfde zinnen', () => {
  it('knipt de vorm op een woordgrens uit de zin', () => {
    expect(cutOut('Che cosa ha detto Ada?', 'ha')).toBe('Che cosa ___ detto Ada?');
    expect(cutOut("Dell'olio e dell'aceto.", 'dell')).toBeNull();
    expect(cutOut('Va e va.', 'va')).toBe('Va e ___.');
    expect(cutOut('va e va', 'va')).toBeNull();
  });

  it('maakt alleen een oefening van zinnen met een constructie', () => {
    const made = grammarFromSentences([
      row(),
      row({ id: 'g', it: 'Vorrei [1:dormire] ancora.', nl: 'Ik zou nog willen [1:slapen].', construction: 'condizionale_presente', hint: 'volere, io', form: 'Vorrei' }),
    ]);
    expect(made).toHaveLength(1);
    expect(made[0]).toMatchObject({ id: 's_g', prompt: '___ dormire ancora.', answer: 'Vorrei', hint: 'volere, io', source: 'words' });
  });

  it('pakt voor de weekles zinnen met woorden die je die week oefende', () => {
    const rows = [row({ id: '1' }), row({ id: '2', wordIds: ['c', 'd'] }), row({ id: '3', wordIds: ['x', 'a'] })];
    expect(weekWagons(rows, new Set(['a']), 4, seeded()).map(e => e.id).sort()).toEqual(['w_1', 'w_3']);
    expect(weekWagons(rows, new Set(), 4)).toEqual([]);
  });
});

describe('gezien', () => {
  beforeEach(() => localStorage.clear());

  it('schuift per keer één gedaante op, en telt een dag één keer', () => {
    markSeen('u', 'z', '2026-12-01');
    markSeen('u', 'z', '2026-12-01');
    expect(readSeen('u')).toEqual({ z: { day: '2026-12-01', variant: 0 } });
    markSeen('u', 'z', '2026-12-20');
    expect(readSeen('u').z.variant).toBe(1);
  });

  it('valt niet om over kapotte opslag', () => {
    localStorage.setItem('vocale.zinnen.u', 'x{');
    expect(readSeen('u')).toEqual({});
    expect(readSeen(null)).toEqual({});
  });
});
