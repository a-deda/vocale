/**
 * Waar en hoe een stempel op het kaartje belandt. Het oogt als toeval, maar hangt
 * alleen van de datum af: dezelfde dag staat elke keer op dezelfde plek.
 */

const MONTHS_IT = ['GEN', 'FEB', 'MAR', 'APR', 'MAG', 'GIU', 'LUG', 'AGO', 'SET', 'OTT', 'NOV', 'DIC'];

export interface Speck { x: number; y: number; r: number }

export interface StampSpot {
  /** Draai in graden. Nooit bijna recht: dan lijkt het weer een vakje. */
  angle: number;
  /** Verschuiving vanuit het midden, in procenten van de stempel zelf. */
  dx: number;
  dy: number;
  /** De kant waar minder druk op stond, in graden. */
  press: number;
  /** Plekjes waar geen inkt kwam. */
  specks: Speck[];
}

/** FNV-1a om de datum te mengen, mulberry32 om er getallen uit te trekken. */
function dice(seed: string): () => number {
  let a = 2166136261;
  for (const c of seed) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function stampSpot(day: string): StampSpot {
  const roll = dice(day);
  const between = (min: number, max: number) => min + roll() * (max - min);
  return {
    angle: (roll() < 0.5 ? -1 : 1) * between(4, 14),
    dx: between(-7, 7),
    dy: between(-20, 20),
    press: between(0, 360),
    specks: Array.from({ length: 22 }, () => ({ x: between(0, 40), y: between(6, 34), r: 0.2 + roll() * roll() * 0.9 })),
  };
}

/** De datum zoals de automaat hem stempelt: "30 DIC". */
export function stampDate(day: string): string {
  return `${Number(day.slice(8, 10))} ${MONTHS_IT[Number(day.slice(5, 7)) - 1]}`;
}
