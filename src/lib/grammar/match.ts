import { variants } from './pattern';

/**
 * De nakijker voor grammatica.
 *
 * Die van de woordenkant (srs.ts) is hier onbruikbaar: die vergeeft een
 * verkeerde uitgang, en bij grammatica ís de uitgang de vraag. "Parleremo" en
 * "parleremmo" schelen één letter en een hele betekenis.
 *
 * Vergeven worden alleen dingen die niets met de vorm te maken hebben:
 * hoofdletters, leestekens, een vergeten accent en een tikfout in de stam. Die
 * laatste twee tellen als goed, maar je krijgt de juiste schrijfwijze te zien.
 */

export type Verdict = 'correct' | 'almost' | 'wrong';

export interface MatchResult {
  verdict: Verdict;
  /** Waarom het 'almost' is. */
  note?: 'accent' | 'typo';
  /** De goedgekeurde vorm waar je het dichtst bij zat. */
  closest: string;
}

export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’‘`´ʼ]/g, "'")
    .replace(/[«»"“”.,!?;:…()]/g, ' ')
    .replace(/\s*'\s*/g, "' ")
    .replace(/\s+/g, ' ')
    .trim();
}

function stripAccents(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    // e' en perche' worden op een toetsenbord zonder accenten zo getypt.
    .replace(/(^|\s)(\S*[aeiou])' ?(?=\s|$)/g, '$1$2')
    .trim();
}

function commonPrefix(a: string, b: string): number {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
}

/** Precies één letter erbij, eraf, anders, of twee buren omgewisseld. */
function isOneEdit(a: string, b: string): boolean {
  if (a === b) return false;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (long.length - short.length > 1) return false;
  const i = commonPrefix(short, long);
  if (short.length === long.length) {
    if (short.slice(i + 1) === long.slice(i + 1)) return true;
    return short[i] === long[i + 1] && short[i + 1] === long[i] && short.slice(i + 2) === long.slice(i + 2);
  }
  return short.slice(i) === long.slice(i + 1);
}

/** Zoveel letters aan het eind zijn van de vervoeging en worden nooit vergeven. */
const ENDING = 3;

/** Een tikfout in de stam van één woord. Uitgangen en korte woorden vallen af. */
function isStemTypo(given: string, wanted: string): boolean {
  const a = given.split(' ');
  const b = wanted.split(' ');
  if (a.length !== b.length) return false;
  let differing = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i] === b[i]) continue;
    if (++differing > 1) return false;
    if (b[i].length < 6 || !isOneEdit(a[i], b[i])) return false;
    if (commonPrefix(a[i], b[i]) >= b[i].length - ENDING) return false;
  }
  return differing === 1;
}

function similarity(a: string, b: string): number {
  const x = a.split(' ');
  const y = new Set(b.split(' '));
  const shared = x.filter(w => y.has(w)).length;
  return shared * 100 - Math.abs(a.length - b.length);
}

export function check(input: string, accept: string[]): MatchResult {
  const given = normalize(input);
  const all = accept.flatMap(variants);
  const closest = [...all].sort((a, b) => similarity(given, normalize(b)) - similarity(given, normalize(a)))[0] ?? '';
  if (!given) return { verdict: 'wrong', closest: all[0] ?? '' };

  const exact = all.find(v => normalize(v) === given);
  if (exact) return { verdict: 'correct', closest: exact };

  const bare = stripAccents(given);
  const accent = all.find(v => stripAccents(normalize(v)) === bare);
  if (accent) return { verdict: 'almost', note: 'accent', closest: accent };

  const typo = all.find(v => isStemTypo(bare, stripAccents(normalize(v))));
  if (typo) return { verdict: 'almost', note: 'typo', closest: typo };

  return { verdict: 'wrong', closest };
}
