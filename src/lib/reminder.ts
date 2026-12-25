import { addDays } from '@/lib/fsrs';
import { weekStart } from '@/lib/dates';

/**
 * Een agendabestand met twee herhalende afspraken: elke dag een halte, en één keer
 * per week de weekles. Bewust geen pushmeldingen: die werken op iPhone alleen na
 * installatie en vragen een eigen server. Je agenda heb je al.
 */

const stamp = (day: string, time: string) => `${day.replace(/-/g, '')}T${time.replace(':', '')}00`;

const ICS_DAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];

export function buildCalendar({ today, time, deepDay, url }: {
  today: string; time: string; deepDay: number; url: string;
}): string {
  const thisWeek = addDays(weekStart(today), deepDay);
  const firstDeep = thisWeek >= today ? thisWeek : addDays(thisWeek, 7);

  const event = (uid: string, day: string, title: string, minutes: number, rule: string) => [
    'BEGIN:VEVENT',
    `UID:${uid}@vocale`,
    `DTSTAMP:${stamp(today, '00:00')}Z`,
    // Zonder tijdzone: de afspraak staat dan op de klok van waar je bent.
    `DTSTART:${stamp(day, time)}`,
    `DURATION:PT${minutes}M`,
    `RRULE:${rule}`,
    `SUMMARY:${title}`,
    `URL:${url}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${title}`, 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT',
  ];

  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Vocale//NL', 'CALSCALE:GREGORIAN',
    ...event('dagelijks', today, 'Vocale: een halte Italiaans', 10, 'FREQ=DAILY'),
    ...event('weekles', firstDeep, 'Vocale: weekles', 30, `FREQ=WEEKLY;BYDAY=${ICS_DAYS[deepDay]}`),
    'END:VCALENDAR', '',
  ].join('\r\n');
}

export function downloadCalendar(content: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'vocale.ics';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
