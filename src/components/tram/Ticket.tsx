import { SCIOPERO_INTERVAL } from '@/lib/streak';
import { cn } from '@/lib/utils';
import RollDigits from './RollDigits';
import WeekStrip from './WeekStrip';

export interface TicketProps {
  today: string;
  /** Dagen met een afgemaakte les. */
  studied: Set<string>;
  streak: { days: number; doneToday: boolean; covering: number };
  scioperi: number;
  weeks: { weeks: number; doneThisWeek: boolean };
  /** Alleen direct na een les: de stempel valt dan zichtbaar op vandaag. */
  stampToday?: boolean;
  className?: string;
}

/** Wat de reeks nu van je vraagt, in één zin. */
export function streakLine({ streak, scioperi }: Pick<TicketProps, 'streak' | 'scioperi'>): string {
  if (streak.doneToday) {
    return streak.days === 1 ? 'Gestempeld. Dag één van je reeks.' : 'Vandaag gestempeld.';
  }
  if (streak.covering > 0) {
    const left = scioperi - streak.covering;
    return `Je miste ${streak.covering === 1 ? 'gisteren' : `${streak.covering} dagen`}. Doe je vandaag een les, dan telt dat als sciopero en loopt je reeks door. Daarna ${left === 0 ? 'geen vrije dag' : left === 1 ? 'nog één vrije dag' : `nog ${left} vrije dagen`} over.`;
  }
  if (streak.days > 0) return 'Eén korte les stempelt vandaag af.';
  return 'Eén korte les en je reeks begint.';
}

/**
 * Het weekkaartje: de reeks op klapcijfers en de week om af te stempelen.
 */
export default function Ticket({ today, studied, streak, scioperi, weeks, stampToday, className }: TicketProps) {
  return (
    <section aria-label="Je reeks" className={cn('ticket bg-sheet', className)} style={{ ['--tear' as string]: '86px' }}>
      <div className="flex h-[86px] items-center gap-4 border-b-2 border-dashed border-hair px-6">
        <RollDigits value={streak.days} />
        <div className="min-w-0">
          <div className="sign text-lg leading-tight">{streak.days === 1 ? 'dag op rij' : 'dagen op rij'}</div>
          <div className="mt-0.5 text-sm leading-tight text-ink-weak">
            {scioperi > 0
              ? `${scioperi} vrije ${scioperi === 1 ? 'dag' : 'dagen'} achter de hand`
              : weeks.weeks > 0
                ? `weekles ${weeks.weeks} ${weeks.weeks === 1 ? 'week' : 'weken'} op rij`
                : `elke ${SCIOPERO_INTERVAL} dagen een vrije dag erbij`}
          </div>
        </div>
      </div>
      <div className="px-6 pb-4 pt-3.5">
        <WeekStrip today={today} studied={studied} streakDays={streak.days} stampToday={stampToday} field="h-11" className="max-w-[364px]" />
        <p className="mt-3 text-sm text-ink-weak">{streakLine({ streak, scioperi })}</p>
      </div>
    </section>
  );
}
