import { Check, Pause } from 'lucide-react';
import { WEEKDAYS_NL, WEEKDAYS_NL_SHORT, weekStart } from '@/lib/dates';
import { addDays } from '@/lib/fsrs';
import { isScioperoDay } from '@/lib/streak';
import { cn } from '@/lib/utils';
import { streakLine } from '@/components/tram/Ticket';

/** De reeks in één smalle rij: hoeveel dagen, en de week in zeven vakjes. */
export default function StreakRow({ today, studied, streak, scioperi, className }: {
  today: string;
  studied: Set<string>;
  streak: { days: number; doneToday: boolean; covering: number };
  scioperi: number;
  className?: string;
}) {
  const monday = weekStart(today);
  return (
    <section aria-label="Je reeks" className={cn('rounded-sign bg-sheet px-3.5 py-2.5 max-[379px]:px-2.5', className)}>
      <div className="flex items-center gap-2.5">
        <span className="roll text-[34px] leading-none">{streak.days}</span>
        <span className="text-xs font-semibold leading-tight">{streak.days === 1 ? 'dag' : 'dagen'}<br />op rij</span>
        <ol className="ml-auto flex gap-[7px] max-[379px]:gap-[3px] sm:gap-2.5">
          {WEEKDAYS_NL_SHORT.map((label, i) => {
            const day = addDays(monday, i);
            const done = studied.has(day);
            const isToday = day === today;
            const free = day < today && isScioperoDay(day, studied, streak.days);
            return (
              <li key={day} className="grid justify-items-center gap-[3px]">
                <span className={cn('text-xs leading-none', isToday ? 'font-bold' : 'text-ink-weak')} aria-hidden>{label}</span>
                <span
                  className={cn(
                    'grid h-[23px] w-[23px] place-items-center rounded-[5px] max-[379px]:h-5 max-[379px]:w-5',
                    done ? '-rotate-[9deg] bg-goed text-sheet'
                      : isToday ? 'border-[2.5px] border-ink'
                        : free ? 'bg-paper text-ink-weak' : day < today ? 'bg-paper' : 'border-[1.5px] border-hair',
                  )}
                >
                  {done && <Check className="h-[15px] w-[15px]" strokeWidth={3.4} aria-hidden />}
                  {free && <Pause className="h-3 w-3" strokeWidth={3} aria-hidden />}
                </span>
                <span className="sr-only">
                  {WEEKDAYS_NL[i]}: {done ? 'geoefend' : free ? 'vrije dag, je reeks liep door' : day > today ? 'nog te gaan' : isToday ? 'vandaag, nog niet geoefend' : 'niet geoefend'}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
      {/* Alleen als er iets op het spel staat; anders zegt de rij het zelf al. */}
      {streak.covering > 0 && <p className="mt-2 text-sm text-ink-weak">{streakLine({ streak, scioperi })}</p>}
    </section>
  );
}
