import { addDays } from '@/lib/fsrs';
import { dateShort, WEEKDAYS_NL_SHORT, weekStart } from '@/lib/dates';
import { cn } from '@/lib/utils';

/**
 * Een kwartaal aan stempels. Elke kolom is een week, elke rij een weekdag, dus een
 * vaste vrije avond of een week weg zie je meteen als patroon.
 */
export default function StampCalendar({ today, studied, deep, weeks = 13 }: {
  today: string;
  studied: Set<string>;
  /** Dagen waarop een weekles is afgemaakt. */
  deep: Set<string>;
  weeks?: number;
}) {
  const first = addDays(weekStart(today), -(weeks - 1) * 7);
  const columns = Array.from({ length: weeks }, (_, w) => addDays(first, w * 7));
  const days = columns.flatMap(c => Array.from({ length: 7 }, (_, d) => addDays(c, d))).filter(d => d <= today);
  const count = days.filter(d => studied.has(d)).length;

  return (
    <div>
      <div role="img" aria-label={`${count} van de laatste ${days.length} dagen geoefend, waarvan ${days.filter(d => deep.has(d)).length} keer een weekles.`}
        className="grid max-w-[430px] gap-[3px]" style={{ gridTemplateColumns: `22px repeat(${weeks}, minmax(0, 1fr))` }}
      >
        <span />
        {columns.map((c, i) => {
          const month = dateShort(c).split(' ')[1];
          const monthOf = (k: number) => (columns[k] ? dateShort(columns[k]).split(' ')[1] : month);
          // Een maand die na één kolom al voorbij is, zou tegen de volgende aan staan.
          const changed = i === 0 ? monthOf(1) === month && monthOf(2) === month : monthOf(i - 1) !== month;
          return <span key={c} className="h-4 overflow-visible whitespace-nowrap text-xs leading-none text-ink-weak">{changed && i < weeks - 1 ? month : ''}</span>;
        })}
        {WEEKDAYS_NL_SHORT.map((label, d) => [
          <span key={label} className="self-center text-xs leading-none text-ink-weak">{d % 2 === 0 ? label : ''}</span>,
          ...columns.map(c => {
            const day = addDays(c, d);
            return (
              <span
                key={day}
                className={cn(
                  'aspect-square rounded-[4px]',
                  day > today ? 'bg-transparent' : deep.has(day) ? 'bg-ink' : studied.has(day) ? 'bg-goed' : 'bg-press',
                  day === today && !studied.has(day) && 'bg-transparent shadow-[inset_0_0_0_2px_oklch(var(--ink))]',
                )}
              />
            );
          }),
        ])}
      </div>
      <p className="tabular mt-3 text-sm text-ink-weak">
        {count} van {days.length} dagen. <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-[3px] bg-goed" aria-hidden />les</span>{' '}
        <span className="ml-2 inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-[3px] bg-ink" aria-hidden />weekles</span>
      </p>
    </div>
  );
}
