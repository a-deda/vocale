import { normalize } from './match';

/**
 * Gesproken tekst leesbaar maken.
 *
 * Een les wordt letterlijk uitgeschreven, dus met elke hapering erin: "vorrei
 * vorrei prenotare", "al... alla spiaggia". Dat is geen fout in je Italiaans en
 * hoort niet in een oefening of een inzicht. Deze regels halen alleen weg wat iemand zelf
 * ook zou overslaan bij het voorlezen; aan de fout zelf komen ze niet.
 *
 * Aiuto levert sinds de vernieuwde analyse al schone zinnen. Dit vangt oudere
 * lessen op, en wat er dan nog doorheen glipt.
 */

const FILLER = /^(e+h+m*|u+h+m*|h*m{2,}|h+m+)$/;

const ARTICLES = new Set("il lo la l' i gli le un uno una un'".split(' '));
/** Voorzetsels per familie: wie "al... alla" zegt, begon opnieuw aan hetzelfde. */
const PREPOSITIONS = [
  "a al allo alla all' ai agli alle",
  "di del dello della dell' dei degli delle",
  "da dal dallo dalla dall' dai dagli dalle",
  "in nel nello nella nell' nei negli nelle",
  "su sul sullo sulla sull' sui sugli sulle",
].map(family => new Set(family.split(' ')));

/** Hier is herhalen gewoon Italiaans: piano piano, quasi quasi. */
const EMPHATIC = new Set('piano pian molto tanto sempre quasi così via subito proprio bene ben poco ora appena no sì'.split(' '));

/** Zo lang mag een herhaald stukje zijn: "non mi piace, non mi piace il mare". */
const LONGEST_REPEAT = 4;

const TRAILS_OFF = /\.{2,}$/;
const ENDS_SENTENCE = /[^.][.!?]$/;

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
const small = (word: string) => word.charAt(0).toLowerCase() + word.slice(1);

function isRepeat(words: string[], at: number, size: number, allowed: string): boolean {
  const first = words.slice(at, at + size);
  const second = words.slice(at + size, at + size * 2);
  if (second.length < size || ENDS_SENTENCE.test(first[size - 1])) return false;
  const phrase = normalize(first.join(' '));
  if (!phrase || phrase !== normalize(second.join(' '))) return false;
  if (` ${allowed} `.includes(` ${phrase} ${phrase} `)) return false;
  // "a poco a poco", "a due a due": ook dat hoort zo.
  if (/^a \S+$/.test(phrase)) return false;
  return !(size === 1 && EMPHATIC.has(phrase));
}

function dropRepeats(input: string[], allowed: string): string[] {
  const words = [...input];
  for (let size = LONGEST_REPEAT; size >= 1; size--) {
    for (let i = 0; i + size * 2 <= words.length;) {
      if (!isRepeat(words, i, size, allowed)) { i++; continue; }
      // De laatste keer blijft staan: daar loopt de zin door.
      if (/^\p{Lu}/u.test(words[i])) words[i + size] = capital(words[i + size]);
      words.splice(i, size);
    }
  }
  return words;
}

/**
 * "al... Alla spiaggia" wordt "alla spiaggia". Alleen als het volgende woord
 * echt een nieuwe poging is: in "parlo con... la vicina" is het een adempauze, en
 * zonder "con" stond er een fout die niemand maakte.
 */
function dropBrokenStarts(words: string[]): string[] {
  const out: string[] = [];
  let again = false;
  words.forEach((word, i) => {
    const now = normalize(word);
    const next = normalize(words[i + 1] ?? '').split(' ')[0];
    const restarts = [ARTICLES, ...PREPOSITIONS].some(family => family.has(now) && family.has(next));
    if (TRAILS_OFF.test(word) && restarts) {
      again = true;
      return;
    }
    out.push(again ? small(word) : word);
    again = false;
  });
  return out;
}

/**
 * @param reference de verbeterde zin, als die er is. Wat daar dubbel in staat,
 *   hoort dubbel.
 */
export function tidySpeech(text: string, reference = ''): string {
  const allowed = normalize(reference);
  const words = text.replace(/…/g, '...').split(/\s+/)
    .filter(w => w && !FILLER.test(normalize(w)))
    // De uitschrijver hoort "un, un" en maakt er "un 1" van.
    .filter((w, i, all) => !(normalize(w) === '1' && /^un[oa]?$/.test(normalize(all[i - 1] ?? ''))));
  return capital(dropRepeats(dropBrokenStarts(dropRepeats(words, allowed)), allowed).join(' '));
}

/** Een fragment uit een gesprek begint zelden met een hoofdletter; een zin op het bord wel. */
export { capital as sentenceCase };
