import { describe, expect, it } from 'vitest';
import { addDays } from '@/lib/fsrs';
import type { StudySession, Word } from '@/types/word';
import { newlyFixed, refreshed, returnedOn } from './progress';
import { themeNews } from './ring/themes';

const TODAY = '2026-12-28';
const at = (ago: number) => `${addDays(TODAY, -ago)}T10:00:00.000Z`;
const log = (cardId: string, ago: number, sBefore: number | null, sAfter: number) => ({ cardId, sBefore, sAfter, reviewedAt: at(ago) });
const session = (ago: number): StudySession => ({
  id: `s${ago}`, date: at(ago), wordsStudied: 10, correct: 8, incorrect: 2, duration: 300, completed: true,
});
const word = (id: string, category = 'casa'): Word => ({
  id, original: id, translation: id, easeFactor: 2.5, interval: 0, repetitions: 0, category,
  nextReview: '', createdAt: '', status: 'review', autoTranslated: false, consecutiveErrors: 0,
});

it('telt wat er deze week vast werd en dat ook bleef', () => {
  expect(newlyFixed([
    log('a', 1, 80, 200), log('b', 2, 70, 120), log('c', 20, 80, 200),
    // Vast geworden en weer kwijt.
    log('d', 3, 80, 200), log('d', 1, 200, 10),
    log('e', 1, 10, 20),
  ], TODAY, 90)).toBe(2);
});

describe('na een pauze', () => {
  const typed = (ago: number, due: number) => ({ typed_nl_it: { stability: 10, difficulty: 5, lastReviewedAt: at(ago), dueDate: addDays(TODAY, -due) } });

  it('vindt de dag dat je terugkwam', () => {
    expect(returnedOn([session(0), session(1), session(3), session(60)], TODAY)).toBe(addDays(TODAY, -3));
    expect(returnedOn([session(0), session(5), session(12)], TODAY)).toBeNull();
    expect(returnedOn([session(0)], TODAY)).toBeNull();
  });

  it('telt wat je ophaalde en wat er nog ligt, zonder nieuwe woorden', () => {
    const words = ['terug', 'wacht', 'nieuw', 'straks'].map(id => word(id));
    const states = { terug: typed(1, -20), wacht: typed(70, 40), nieuw: typed(1, -3), straks: typed(70, -10) };
    const logs = [log('terug', 1, 10, 30), log('nieuw', 1, null, 3), log('weg', 1, 10, 30)];
    const sessions = [session(1), session(70)];
    expect(refreshed({ words, states, logs, sessions, today: TODAY })).toEqual({ done: 1, total: 2 });
    // Alles opgehaald: dan verdwijnt het blok.
    expect(refreshed({ words, states: { ...states, wacht: typed(0, -9) }, logs: [...logs, log('wacht', 0, 5, 9)], sessions, today: TODAY })).toBeNull();
    expect(refreshed({ words, states, logs, sessions: [session(1)], today: TODAY })).toBeNull();
  });
});

it('noemt waar je vandaag vooruitging en welke thema\'s zwak staan, nooit allebei hetzelfde', () => {
  const theme = (key: string, known: number, count = 10) => ({ key, name: key, nl: key, known, count, fresh: 0 });
  const themes = [theme('casa', 9), theme('strada', 3), theme('amore', 2), theme('lavoro', 5), theme('klein', 0, 2)];
  const words = [word('a', 'amore'), word('b', 'casa')];
  const answer = (cardId: string, grade: number, ago = 0) => ({ cardId, grade, mode: 'typed_nl_it' as const, reviewedAt: at(ago) });
  const news = themeNews(themes, words, [answer('a', 3), answer('b', 1), answer('b', 3, 1)], TODAY);
  expect(news.forward.map(t => t.key)).toEqual(['amore']);
  expect(news.weak.map(t => t.key)).toEqual(['strada', 'lavoro']);
});
