import { describe, expect, it } from 'vitest';
import { addDays } from '@/lib/fsrs';
import { stampDate, stampSpot } from './stamp';

const YEAR = Array.from({ length: 366 }, (_, i) => addDays('2028-01-01', i));

describe('stampSpot', () => {
  it('legt een dag altijd op dezelfde plek', () => {
    expect(stampSpot('2028-05-04')).toEqual(stampSpot('2028-05-04'));
  });

  it('blijft binnen de perken en ligt nooit recht', () => {
    for (const day of YEAR) {
      const { angle, dx, dy } = stampSpot(day);
      expect(Math.abs(angle)).toBeGreaterThanOrEqual(4);
      expect(Math.abs(angle)).toBeLessThanOrEqual(14);
      expect(Math.abs(dx)).toBeLessThanOrEqual(7);
      expect(Math.abs(dy)).toBeLessThanOrEqual(20);
    }
  });

  it('valt niet steeds naar dezelfde kant', () => {
    const mean = (pick: (day: string) => number) => YEAR.reduce((sum, d) => sum + pick(d), 0) / YEAR.length;
    expect(Math.abs(mean(d => stampSpot(d).angle))).toBeLessThan(1.5);
    expect(Math.abs(mean(d => stampSpot(d).dx))).toBeLessThan(1);
    expect(Math.abs(mean(d => stampSpot(d).dy))).toBeLessThan(2.5);
  });
});

describe('stampDate', () => {
  it('zet de datum er in het Italiaans op, zonder voorloopnul', () => {
    expect(stampDate('2028-01-03')).toBe('3 GEN');
    expect(stampDate('2028-08-15')).toBe('15 AGO');
    expect(stampDate('2028-12-30')).toBe('30 DIC');
  });
});
