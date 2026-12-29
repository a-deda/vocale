import { fuzzyMatch, fuzzyMatchWithAlternatives } from '@/lib/srs';
import { stripAnnotations } from '@/lib/translation-utils';

/**
 * Nakijken van een woord op zijn plek in een zin.
 *
 * Los geoefend mag elke uitgang: daar gaat het om het woord. In een zin staat het
 * in één vorm, en een andere vorm is dan het goede woord op de verkeerde manier.
 * Dat is bijna goed, geen fout: je kende het.
 */
export type GapNote = 'form' | 'article' | 'spelling';

export interface GapResult {
  result: 'correct' | 'almost' | 'wrong' | 'synonym';
  note?: GapNote;
}

const ARTICLE = /^(?:il|lo|la|i|gli|le|un|uno|una)\s+|^(?:l|un)'\s*/;

const lower = (s: string) => s.trim().toLowerCase()
  .replace(/[‘’‛`´ʼ′＇]/g, "'").replace(/[.,!?;:…"«»]/g, ' ').replace(/\s+/g, ' ').trim();
/** Accenten, apostrofs en spaties tellen bij woorden niet mee; op een telefoon typ je die zo. */
const bare = (s: string) => lower(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['\s]/g, '');
const withoutArticle = (s: string) => lower(s).replace(ARTICLE, '');

function commonStart(a: string, b: string): number {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
}

/** Zelfde stam, andere uitgang: bussa en bussare, spoglio en spoglia. */
function sameStem(a: string, b: string): boolean {
  const start = commonStart(a, b);
  const need = Math.max(3, Math.ceil(Math.min(a.length, b.length) * 0.6));
  return start >= need && a.length - start <= 5 && b.length - start <= 5;
}

/** De losse woorden, zodat "farsi male" en "si è fatto male" elkaar vinden. */
const words = (s: string) => withoutArticle(s).split(/[\s']+/).filter(w => w.length > 2);

/** Waaraan je herkent dat twee lijstwoorden hetzelfde zijn, met of zonder lidwoord. */
export const lemmaKey = (original: string): string => bare(withoutArticle(stripAnnotations(original)));

/** `bank` zijn alle woorden uit je lijst: casa typen waar casale hoort, is een ander woord en geen andere vorm. */
export function judgeGap(
  input: string, surface: string, original: string, synonyms: string[] = [], bank: ReadonlySet<string> = new Set(),
): GapResult {
  const given = bare(input);
  if (!given) return { result: 'wrong' };
  if (given === bare(surface)) return { result: 'correct' };

  const givenNoun = bare(withoutArticle(input));
  const wantedNoun = bare(withoutArticle(surface));
  if (givenNoun === wantedNoun) {
    // Het lidwoord staat er in de zin al bij; het mag er dan ook bij getypt.
    if (wantedNoun === bare(surface)) return { result: 'correct' };
    return { result: 'almost', note: 'article' };
  }

  const lemma = stripAnnotations(original);
  if (givenNoun === lemmaKey(original)) return { result: 'almost', note: 'form' };
  if (synonyms.some(s => lemmaKey(s) === givenNoun)) return { result: 'synonym' };
  if (bank.has(givenNoun)) return { result: 'wrong' };

  const spelling = fuzzyMatch(withoutArticle(input), withoutArticle(surface));

  if (spelling === 'correct') return { result: 'almost', note: 'form' };
  if (sameStem(givenNoun, wantedNoun)) {
    // Eén letter verschil middenin is een tikfout, aan het eind een andere vorm.
    const start = commonStart(givenNoun, wantedNoun);
    return { result: 'almost', note: start >= wantedNoun.length - 3 ? 'form' : spelling === 'almost' ? 'spelling' : 'form' };
  }
  if (spelling === 'almost') return { result: 'almost', note: 'spelling' };

  // Woorden van meer dan één stuk: het kernwoord goed is het woord kennen.
  const wanted = [...words(surface), ...words(lemma)];
  const core = words(input).some(w => w.length > 4 && wanted.some(x => x.length > 4 && sameStem(bare(w), bare(x))));
  if (core && words(surface).length > 1) return { result: 'almost', note: 'form' };

  if (synonyms.some(s => fuzzyMatch(withoutArticle(input), withoutArticle(stripAnnotations(s))) === 'correct')) return { result: 'synonym' };
  return { result: 'wrong' };
}

/** Een woord kan op meer manieren goed zijn: "ci vogliono; ci vuole", "il dito / le dita". */
const forms = (original: string): string[] =>
  stripAnnotations(original).split(/\s*;\s*|\s+\/\s+/).map(f => f.trim()).filter(Boolean);

/** Elke vorm zoals je hem in een gesprek hoort, dus zonder het lidwoord uit je lijst. */
export const spokenForms = (original: string): string[] => forms(original).map(withoutArticle);

/** Het goede woord, maar met een ander of zonder lidwoord. */
const sameNoun = (input: string, original: string): boolean => {
  const noun = bare(withoutArticle(input));
  return noun !== '' && forms(original).some(f => ARTICLE.test(lower(f)) && bare(withoutArticle(f)) === noun);
};

/** Een los woord, zonder zin eromheen. Alleen het lidwoord mis is bijna goed: het woord zelf wist je. */
export function judgeLoose(input: string, original: string, synonyms: string[] = []): GapResult {
  const result = fuzzyMatchWithAlternatives(input, original, [...forms(original), ...synonyms]);
  if (result !== 'correct' && sameNoun(input, original)) return { result: 'almost', note: 'article' };
  return { result };
}

/**
 * Staat het hele woord er al, terwijl je nog typt? Dan rijdt de snelrit door
 * zonder knop. `article` is het goede woord met een ander lidwoord: dat blijft
 * staan, en verbeteren maakt het bijna goed. Anders kon je lidwoorden raden tot
 * het klopte. Is het ook het begin van een langer goed antwoord, dan wachten we
 * op de knop: de rest van dat antwoord belandde anders in het volgende veld.
 */
export function typedOut(input: string, original: string, synonyms: string[] = []): 'whole' | 'article' | null {
  const given = bare(input);
  if (!given) return null;
  const accepted = [original, ...synonyms].flatMap(forms).map(bare);
  if (accepted.includes(given)) return accepted.some(f => f !== given && f.startsWith(given)) ? null : 'whole';
  return ARTICLE.test(lower(input)) && sameNoun(input, original) ? 'article' : null;
}

/** Staat dit woord, zoals het in je lijst staat, ergens in deze zin? */
export function mentions(sentence: string, original: string): boolean {
  const flat = (s: string) => ` ${lower(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]+/g, ' ').trim()} `;
  const text = flat(sentence);
  // Heel korte woorden (di, che) staan in elke zin en zeggen dan niets.
  return forms(original).map(f => flat(withoutArticle(f))).some(f => f.length >= 5 && text.includes(f));
}

/** Staat het lidwoord op de open plek zelf? Dan hoort dat erbij gezegd. */
export const wantsArticle = (surface: string): boolean => ARTICLE.test(lower(surface));

/** De eerste letter van het woord zelf, dus niet die van het lidwoord. */
export const firstLetter = (surface: string): string => withoutArticle(surface).charAt(0);
