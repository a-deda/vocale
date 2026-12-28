import type { ConstructionId } from '@/lib/grammar/constructions';

/**
 * Een oefenzin zoals hij is opgeslagen.
 *
 * De tekst heeft twee soorten haken:
 *
 *   [1:scatola]      hoort bij het eerste woord uit `wordIds`
 *   {alle sette|alle otto}   een blok dat wisselt; het zoveelste blok in het
 *                    Italiaans hoort bij het zoveelste blok in het Nederlands
 *
 * Eén zin komt zo in een paar gedaantes langs, en de vertaling wisselt mee.
 */
export interface SentenceRow {
  id: string;
  it: string;
  nl: string;
  wordIds: string[];
  theme: string | null;
  /** Grammatica die in deze zin zit, als dat er een van de twintig is. */
  construction: ConstructionId | null;
  /** Bij de grammatica: het hele werkwoord, eventueel met persoon. */
  hint: string | null;
  /** Bij de grammatica: het stuk zin dat op de open plek hoort. */
  form: string | null;
}

/** Een stuk zin; met `wordId` als het bij een woord uit je lijst hoort. */
export interface Piece {
  text: string;
  wordId: string | null;
}

/** Een zin in één gedaante, klaar om te tonen. */
export interface Sentence {
  id: string;
  it: Piece[];
  nl: Piece[];
}

const BLOCK = /\{([^{}]*)\}/g;
const WORD = /\[(\d+):([^\]]+)\]/g;

const blocks = (text: string): number[] => [...text.matchAll(BLOCK)].map(m => m[1].split('|').length);

/** In hoeveel gedaantes deze zin kan voorkomen. */
export const variantCount = (row: SentenceRow): number => blocks(row.it).reduce((n, size) => n * size, 1);

function fill(text: string, choice: number[]): string {
  let i = 0;
  return text.replace(BLOCK, (_, body: string) => {
    const options = body.split('|');
    return options[(choice[i++] ?? 0) % options.length];
  });
}

function pieces(text: string, wordIds: string[], known: (id: string) => boolean): Piece[] {
  const out: Piece[] = [];
  let last = 0;
  for (const m of text.matchAll(WORD)) {
    if (m.index! > last) out.push({ text: text.slice(last, m.index), wordId: null });
    const id = wordIds[Number(m[1]) - 1];
    // Een woord dat je hebt weggehaald, is weer gewone tekst.
    out.push({ text: m[2], wordId: id && known(id) ? id : null });
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), wordId: null });
  return out;
}

export function render(row: SentenceRow, variant = 0, known: (id: string) => boolean = () => true): Sentence {
  let rest = variant;
  const choice = blocks(row.it).map(size => {
    const pick = rest % size;
    rest = Math.floor(rest / size);
    return pick;
  });
  return {
    id: row.id,
    it: pieces(fill(row.it, choice), row.wordIds, known),
    nl: pieces(fill(row.nl, choice), row.wordIds, known),
  };
}

export const plain = (parts: Piece[]): string => parts.map(p => p.text).join('');

/** De woorden die in deze gedaante echt in de zin staan. */
export const wordsIn = (sentence: Sentence): string[] =>
  [...new Set(sentence.it.flatMap(p => (p.wordId ? [p.wordId] : [])))];

/** Het stuk Italiaans dat bij dit woord hoort. */
export const surfaceOf = (sentence: Sentence, wordId: string): string =>
  sentence.it.find(p => p.wordId === wordId)?.text ?? '';
