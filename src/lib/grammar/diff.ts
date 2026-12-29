import { normalize, plainWords } from './match';

/** Een stuk van beide zinnen: gelijk, of juist de plek waar ze uiteenlopen. */
export interface Part {
  same: boolean;
  wrong: string[];
  right: string[];
}

/**
 * Twee zinnen woord voor woord naast elkaar, met de langste gemeenschappelijke
 * rij als houvast. Zo komen twee losse verschillen er ook als twee uit, en niet
 * als één stuk met alles wat ertussen staat. Hoofdletters, leestekens en
 * het verschil tussen a en ad tellen niet mee.
 */
export function diffParts(said: string, correct: string): Part[] {
  const a = said.split(/\s+/).filter(Boolean);
  const b = correct.split(/\s+/).filter(Boolean);
  const x = plainWords(a.map(normalize));
  const y = plainWords(b.map(normalize));

  const common = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      common[i][j] = x[i] === y[j] ? common[i + 1][j + 1] + 1 : Math.max(common[i + 1][j], common[i][j + 1]);
    }
  }

  const parts: Part[] = [];
  const add = (same: boolean, wrong: string[], right: string[]) => {
    let last = parts[parts.length - 1];
    if (last?.same !== same) {
      last = { same, wrong: [], right: [] };
      parts.push(last);
    }
    last.wrong.push(...wrong);
    last.right.push(...right);
  };

  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && x[i] === y[j]) add(true, [a[i++]], [b[j++]]);
    else if (j >= b.length || (i < a.length && common[i + 1][j] >= common[i][j + 1])) add(false, [a[i++]], []);
    else add(false, [], [b[j++]]);
  }
  return parts;
}

/** Van 0 (niets gemeen) tot 1 (gelijk): welk deel van de langste zin overeenkomt. */
export function overlap(parts: Part[]): number {
  const total = (list: Part[], side: 'wrong' | 'right') => list.reduce((n, p) => n + p[side].length, 0);
  const longest = Math.max(total(parts, 'wrong'), total(parts, 'right'));
  return longest === 0 ? 1 : total(parts.filter(p => p.same), 'right') / longest;
}

/**
 * Is de goede zin nog te herkennen als verbetering van de jouwe? Meer dan de
 * helft gelijk is genoeg. Precies de helft ook, als er maar één plek anders is of
 * als het woord voor woord past: "il mela è rosso" en "la mela è rossa" zijn
 * duidelijk dezelfde zin. Daaronder is het een andere zin, en zegt een markering
 * per woord niets meer.
 */
export function recognisable(parts: Part[]): boolean {
  const same = overlap(parts);
  if (same !== 0.5) return same > 0.5;
  return parts.filter(p => !p.same).length === 1 || parts.every(p => p.wrong.length === p.right.length);
}
