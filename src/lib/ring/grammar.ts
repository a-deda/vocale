import type { Exercise } from '@/lib/grammar/types';
import { isPlayable } from '@/lib/grammar/validate';
import { plain, render, variantCount } from './sentence';
import type { SentenceRow } from './sentence';
import { wagons } from './ride';

/**
 * Dezelfde zinnen, maar nu gaat het om de grammatica. Zo oefen je een constructie
 * met woorden die je al leert, en zie je een woord terug in een andere rol.
 */
const LETTER = /[\p{L}\d]/u;

/** Haal het stuk op een woordgrens uit de zin; null als het er niet precies één keer staat. */
export function cutOut(text: string, form: string): string | null {
  const hits: number[] = [];
  for (let at = text.indexOf(form); at >= 0; at = text.indexOf(form, at + 1)) {
    const before = text[at - 1] ?? ' ';
    const after = text[at + form.length] ?? ' ';
    // Dell' is een ander stuk dan dell: een apostrof erachter hoort erbij.
    const open = form.endsWith("'") || (!LETTER.test(after) && after !== "'");
    if (!LETTER.test(before) && open) hits.push(at);
  }
  if (hits.length !== 1) return null;
  return `${text.slice(0, hits[0])}___${text.slice(hits[0] + form.length)}`;
}

export function grammarFromSentences(rows: SentenceRow[], rng: () => number = Math.random): Exercise[] {
  return rows.flatMap(row => {
    if (!row.construction || !row.form) return [];
    const sentence = render(row, Math.floor(rng() * variantCount(row)));
    const prompt = cutOut(plain(sentence.it), row.form);
    if (!prompt) return [];
    const exercise: Exercise = {
      id: `s_${row.id}`, construction: row.construction, kind: 'gap', source: 'words',
      prompt, hint: row.hint || undefined, nl: plain(sentence.nl),
      answer: row.form, accept: [row.form], origin: 'Met je eigen woorden',
    };
    return isPlayable(exercise) ? [exercise] : [];
  });
}

/** Voor de weekles: zinnen van de haltes waar je deze week was, weer op volgorde. */
export function weekWagons(rows: SentenceRow[], stops: string[], count: number, rng: () => number = Math.random): Exercise[] {
  const wanted = new Set(stops);
  const pool = rows.filter(r => r.theme && wanted.has(r.theme));
  const out: Exercise[] = [];
  while (pool.length > 0 && out.length < count) {
    const [row] = pool.splice(Math.floor(rng() * pool.length), 1);
    out.push(...wagons(render(row, Math.floor(rng() * variantCount(row)))));
  }
  return out.map(e => ({ ...e, origin: 'Van deze week' }));
}
