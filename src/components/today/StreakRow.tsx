import { cn } from '@/lib/utils';
import { streakLine } from '@/components/tram/Ticket';
import WeekStrip from '@/components/tram/WeekStrip';

/** De reeks in één smalle rij: hoeveel dagen, en de week als strook met stempels. */
export default function StreakRow({ today, studied, streak, scioperi, className }: {
  today: string;
  studied: Set<string>;
  streak: { days: number; doneToday: boolean; covering: number };
  scioperi: number;
  className?: string;
}) {
  return (
    <section aria-label="Je reeks" className={cn('rounded-sign bg-sheet px-3.5 py-2.5 max-[379px]:px-2.5', className)}>
      <div className="flex items-center gap-2.5">
        <span className="roll text-[34px] leading-none">{streak.days}</span>
        <span className="text-xs font-semibold leading-tight">{streak.days === 1 ? 'dag' : 'dagen'}<br />op rij</span>
        <WeekStrip today={today} studied={studied} streakDays={streak.days} field="h-[34px] sm:h-10" className="ml-auto max-w-[330px] flex-1" />
      </div>
      {/* Alleen als er iets op het spel staat; anders zegt de rij het zelf al. */}
      {streak.covering > 0 && <p className="mt-2 text-sm text-ink-weak">{streakLine({ streak, scioperi })}</p>}
    </section>
  );
}
