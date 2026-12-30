import { Pause } from 'lucide-react';
import { WEEKDAYS_NL, WEEKDAYS_NL_SHORT, weekStart } from '@/lib/dates';
import { addDays } from '@/lib/fsrs';
import { isScioperoDay } from '@/lib/streak';
import { cn } from '@/lib/utils';
import Stamp from './Stamp';

/** De week als strook van het kaartje: zeven vakken, met een stempel op elke geoefende dag. */
export default function WeekStrip({ today, studied, streakDays, stampToday, className, field }: {
  today: string;
  studied: Set<string>;
  streakDays: number;
  /** Alleen direct na een les: de stempel valt dan zichtbaar op vandaag. */
  stampToday?: boolean;
  className?: string;
  /** Hoogte van een vak. */
  field: string;
}) {
  const monday = weekStart(today);
  return (
    <ol className={cn('flex', className)}>
      {WEEKDAYS_NL_SHORT.map((label, i) => {
        const day = addDays(monday, i);
        const done = studied.has(day);
        const isToday = day === today;
        const free = day < today && isScioperoDay(day, studied, streakDays);
        return (
          <li key={day} className="group min-w-0 flex-1 text-center">
            <span className={cn('block text-xs leading-none', isToday ? 'font-bold' : 'text-ink-weak')} aria-hidden>{label}</span>
            <span
              className={cn(
                'relative mt-1.5 grid place-items-center border-y-[1.5px] border-r-[1.5px] border-hair group-first:rounded-l-[6px] group-first:border-l-[1.5px] group-last:rounded-r-[6px]',
                field,
                day < today && !done && 'bg-paper',
                isToday && !done && 'shadow-[inset_0_0_0_2px_oklch(var(--ink))]',
              )}
            >
              {done && <Stamp day={day} fall={isToday && stampToday} />}
              {free && <Pause className="h-4 w-4 text-ink-weak" strokeWidth={3} aria-hidden />}
            </span>
            <span className="sr-only">
              {WEEKDAYS_NL[i]}: {done ? 'geoefend' : free ? 'vrije dag, je reeks liep door' : day > today ? 'nog te gaan' : isToday ? 'vandaag, nog niet geoefend' : 'niet geoefend'}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
