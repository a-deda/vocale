import { describe, expect, it } from 'vitest';
import type { Word } from '@/types/word';
import type { SentenceRow } from '@/lib/ring/sentence';
import { heardWords, missedWords, perTurn, shareOf, talkOf, trendOf, vocabularyOf } from './talk';

const TRANSCRIPT = `[0:01] Docente: Ciao, come stai oggi?
[0:04] Io: Bene, grazie.
[0:06] Io: Ho visto l'altro film.
[0:09] Docente: Ah, e com'era?
[0:12] Io: Bello.
losse regel zonder spreker`;

const word = (id: string, original: string): Word => ({
  id, original, translation: id, easeFactor: 2.5, interval: 0, repetitions: 0,
  nextReview: '', createdAt: '', status: 'review', autoTranslated: false, consecutiveErrors: 0,
});
const row = (it: string, wordIds: string[]): SentenceRow => ({
  id: it, it, nl: it, wordIds, theme: null, construction: null, hint: null, form: null,
} as SentenceRow);

describe('wie er aan het woord was', () => {
  it('telt woorden per spreker, en regels achter elkaar als één beurt', () => {
    const talk = talkOf(TRANSCRIPT)!;
    expect(talk).toEqual({ mine: 8, theirs: 8, turns: 2, distinct: 8 });
    expect(shareOf(talk)).toBeCloseTo(0.5);
    expect(perTurn(talk)).toBe(4);
  });

  it('zegt niets als de sprekers niet uit elkaar te houden zijn', () => {
    expect(talkOf('[0:01] Spreker 1: Ciao.\n[0:02] Spreker 2: Ciao.')).toBeNull();
    expect(talkOf('[0:01] Io: Ciao.')).toBeNull();
    expect(talkOf('')).toBeNull();
  });
});

describe('de trend', () => {
  it('wacht op vier lessen', () => {
    expect(trendOf([1, 2, 3])).toBeNull();
    expect(trendOf([1, 2, 3, 4])).toEqual({ from: 1, to: 4 });
  });

  it('loopt vlak als alleen de middelste les eruit springt', () => {
    const { from, to } = trendOf([10, 10, 40, 10, 10])!;
    expect(from).toBeCloseTo(to);
  });
});

describe('woorden die in de les vielen', () => {
  const said = vocabularyOf('[0:01] Docente: Hai chiuso la finestra?\n[0:03] Io: No, le finestre sono aperte e vado via.');

  it('herkent een woord ook in een vorm uit je oefenzinnen', () => {
    const words = [word('raam', 'la finestra'), word('open', 'aperto'), word('deur', 'la porta')];
    const rows = [row('Le finestre sono [1:aperte].', ['open']), row('Chiudi la [1:porta].', ['deur'])];
    expect([...heardWords(words, rows, said)].sort()).toEqual(['open', 'raam']);
  });

  it('telt een uitdrukking alleen als alles viel, en heel korte woorden nooit', () => {
    const words = [word('weg', 'andare via'), word('via', 'via'), word('sluiten', 'chiudere la porta')];
    expect(heardWords(words, [], said).size).toBe(0);
  });
});

describe('wat je in de les niet paraat had', () => {
  const typed = (day: string) => ({ typed_nl_it: { stability: 200, difficulty: 5, lastReviewedAt: `${day}T10:00:00Z`, dueDate: '2027-06-01' } });
  const lesson = {
    date: '2026-12-29',
    words: [{ it: 'cancello', nl: 'hek', pos: null, exampleIt: null, notes: null }],
    lookedUp: ['la soglia', "l'ombrello"],
  };
  const words = [
    word('hek', 'il cancello'), word('drempel', 'la soglia'), word('paraplu', "l'ombrello / gli ombrelli"),
    word('kelder', 'la cantina'), word('nieuw', 'la soglia'),
  ];
  const states = { hek: typed('2026-04-02'), drempel: typed('2026-12-29'), paraplu: typed('2026-11-01'), kelder: typed('2026-04-02') };

  it('vindt ze in je lijst, met of zonder lidwoord, en ook wat je zelf opzocht', () => {
    expect([...missedWords(words, states, lesson)].sort()).toEqual(['drempel', 'hek', 'paraplu']);
  });

  it('laat een woord los zodra je er na de les op geoefend hebt', () => {
    expect([...missedWords(words, { ...states, hek: typed('2026-12-30') }, lesson)].sort()).toEqual(['drempel', 'paraplu']);
  });

  it('redt zich bij een oudere les zonder opgezochte woorden', () => {
    expect([...missedWords(words, states, { date: lesson.date, words: lesson.words })]).toEqual(['hek']);
    expect(missedWords(words, states, { date: lesson.date, words: [] }).size).toBe(0);
  });
});
