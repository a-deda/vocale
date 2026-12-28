import { addDays, daysBetween } from '@/lib/fsrs';

/**
 * Rekenen met dagsleutels (yyyy-mm-dd) in de lokale tijdzone. Een sessie om
 * half een 's nachts hoort bij de dag waarop je hem deed, niet bij die van UTC.
 */

const DAYS_FULL = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'];
const DAYS_IT = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
const MONTHS_SHORT = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const MONTHS_IT = [
  'gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno',
  'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre',
];

export function dayKeyOf(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function parse(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** 0 = maandag tot en met 6 = zondag. */
export function weekdayIndex(key: string): number {
  return (parse(key).getDay() + 6) % 7;
}

/** De maandag van de week waar deze dag in valt. */
export function weekStart(key: string): string {
  return addDays(key, -weekdayIndex(key));
}

export const WEEKDAYS_NL = ['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'];
export const WEEKDAYS_NL_SHORT = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];

export function weekdayItalian(key: string): string {
  return DAYS_IT[parse(key).getDay()];
}

/** 24 dicembre */
export function dateItalian(key: string): string {
  const d = parse(key);
  return `${d.getDate()} ${MONTHS_IT[d.getMonth()]}`;
}

/** 24 dec */
export function dateShort(key: string): string {
  const d = parse(key);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

/** vandaag, gisteren, dinsdag 3 mrt */
export function dateRelative(key: string, today: string): string {
  if (key === today) return 'vandaag';
  if (key === addDays(today, -1)) return 'gisteren';
  const d = parse(key);
  return `${DAYS_FULL[d.getDay()]} ${dateShort(key)}`;
}

export function daysAgo(key: string, today: string): number {
  return daysBetween(key, today);
}
