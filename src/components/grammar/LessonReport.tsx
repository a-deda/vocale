import { ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useGrammar } from '@/components/GrammarProvider';
import { useStore } from '@/components/StoreProvider';
import type { LineStyle } from '@/components/tram/lines';
import LineBadge from '@/components/tram/LineBadge';
import Ticket from '@/components/tram/Ticket';
import { Button } from '@/components/vocale/Primitives';
import { studiedDays } from '@/lib/streak';
import { cn } from '@/lib/utils';

/**
 * Het einde van elke les, woorden of grammatica. Het kaartje wordt afgestempeld,
 * je ziet wat het opleverde, en de volgende halte ligt klaar.
 */
export default function LessonReport({
  line, title, sub, facts, children, extra, restFirst = false,
}: {
  line: LineStyle;
  title: string;
  sub?: React.ReactNode;
  facts: { label: string; value: string }[];
  children?: React.ReactNode;
  /** Een tweede knop, bijvoorbeeld nog een ronde. */
  extra?: React.ReactNode;
  /** Na een half uur weekles is stoppen het gewone vervolg, niet nog een halte. */
  restFirst?: boolean;
}) {
  const navigate = useNavigate();
  const { sessions, stats } = useStore();
  const { today, streak, weeks, route } = useGrammar();
  const next = route.stops.find(s => s.state === 'next');

  return (
    <main className="min-h-dvh">
      <div className={cn(line.panel, 'screen-top px-4 pb-24 sm:px-6')}>
        <div className="mx-auto max-w-[680px] pt-4">
          <LineBadge line={line} size="lg" invert />
          <h1 className="sign mt-4 text-3xl sm:text-4xl">{title}</h1>
          {sub && <p className={cn('mt-1.5 text-lg', line.soft)}>{sub}</p>}
        </div>
      </div>
      <div className="mx-auto max-w-[728px] px-4 pb-[calc(32px+env(safe-area-inset-bottom))] sm:px-6">
        <Ticket
          className="-mt-[68px]"
          today={today} studied={studiedDays(sessions)} streak={streak}
          scioperi={stats.streakFreezes} weeks={weeks} stampToday
        />

        {facts.length > 0 && (
          <dl className="mt-3 divide-y divide-hair rounded-sign bg-sheet px-5">
            {facts.map(f => (
              <div key={f.label} className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-ink-weak">{f.label}</dt>
                <dd className="tabular text-right font-semibold">{f.value}</dd>
              </div>
            ))}
          </dl>
        )}

        <div className="mt-4 grid gap-2.5">
          {next ? (
            <>
              {restFirst && <Button onClick={() => navigate('/')}>Terug naar vandaag</Button>}
              <Button variant={restFirst ? 'quiet' : 'primary'} onClick={() => navigate(next.to)}>
                Volgende halte: {next.title} <ArrowRight className="h-5 w-5 flex-none" strokeWidth={2.6} aria-hidden />
              </Button>
              {!restFirst && <Button variant="quiet" onClick={() => navigate('/')}>Terug naar vandaag</Button>}
            </>
          ) : (
            <Button onClick={() => navigate('/')}>Terug naar vandaag</Button>
          )}
          {extra}
        </div>

        {children}
      </div>
    </main>
  );
}
