import { describe, expect, it } from 'vitest';
import { buildCalendar } from './reminder';

// 2026-07-30 is een donderdag.
const calendar = (deepDay: number, today = '2026-07-30') =>
  buildCalendar({ today, time: '07:45', deepDay, url: 'https://example.com' }).split('\r\n');

describe('buildCalendar', () => {
  it('zet elke dag een les klaar op de gekozen tijd, zonder tijdzone', () => {
    const lines = calendar(5);
    expect(lines).toContain('DTSTART:20260730T074500');
    expect(lines).toContain('RRULE:FREQ=DAILY');
  });

  it('laat de weekles beginnen op de eerstvolgende gekozen dag', () => {
    expect(calendar(5)).toContain('DTSTART:20260801T074500'); // zaterdag
    expect(calendar(5)).toContain('RRULE:FREQ=WEEKLY;BYDAY=SA');
    // Maandag is deze week al geweest.
    expect(calendar(0)).toContain('DTSTART:20260803T074500');
    // Vandaag telt nog mee.
    expect(calendar(3).filter(l => l === 'DTSTART:20260730T074500')).toHaveLength(2);
  });

  it('sluit elk blok dat het opent', () => {
    const lines = calendar(6);
    for (const block of ['VCALENDAR', 'VEVENT', 'VALARM']) {
      expect(lines.filter(l => l === `BEGIN:${block}`).length).toBe(lines.filter(l => l === `END:${block}`).length);
    }
  });
});
