import { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useGrammar } from '@/components/GrammarProvider';
import { useStore } from '@/components/StoreProvider';
import DayLine from '@/components/tram/DayLine';
import Ticket from '@/components/tram/Ticket';
import { Notice, Screen, ScreenHeader } from '@/components/vocale/Primitives';
import { dateItalian, dayKeyOf, weekdayItalian } from '@/lib/dates';
import { ringStop } from '@/lib/ring/stops';
import { studiedDays, kindOf } from '@/lib/streak';

/** Vandaag: het kaartje met je reeks, en de lijn met wat er te doen is. */
export default function Today() {
  const { words, sessions, stats, loading } = useStore();
  const { today, route, streak, weeks, ready, lap } = useGrammar();
  const nextStop = lap && !lap.closed ? ringStop(lap.next) : null;

  const studied = useMemo(() => studiedDays(sessions), [sessions]);
  const todays = useMemo(() => sessions.filter(s => dayKeyOf(s.date) === today), [sessions, today]);

  const header = <ScreenHeader lang="it" title={<><span className="block">{weekdayItalian(today)}</span><span className="block text-ink-weak">{dateItalian(today)}</span></>} />;

  if (loading || !ready) {
    return (
      <Screen wide>
        {header}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]" aria-busy="true" aria-label="Laden">
          <div className="h-[206px] animate-pulse rounded-sign bg-press lg:order-2" />
          <div className="grid gap-3">
            <div className="h-[232px] animate-pulse rounded-sign bg-press" />
            <div className="h-16 animate-pulse rounded-sign bg-press" />
            <div className="h-[180px] animate-pulse rounded-sign bg-press" />
          </div>
        </div>
      </Screen>
    );
  }

  const wordCount = todays.filter(s => kindOf(s) === 'words').reduce((n, s) => n + s.wordsStudied, 0);
  const exerciseCount = todays.filter(s => kindOf(s) !== 'words').reduce((n, s) => n + s.wordsStudied, 0);
  const done = [
    wordCount > 0 && `${wordCount} ${wordCount === 1 ? 'woord' : 'woorden'}`,
    exerciseCount > 0 && `${exerciseCount} ${exerciseCount === 1 ? 'oefening' : 'oefeningen'}`,
  ].filter(Boolean).join(' en ');

  return (
    <Screen wide>
      {header}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-10">
        <div className="grid gap-4 lg:sticky lg:top-10 lg:order-2">
          <Ticket
            today={today} studied={studied} streak={streak}
            scioperi={stats.streakFreezes} weeks={weeks}
          />
          {weeks.weeks > 0 && stats.streakFreezes > 0 && (
            <p className="px-1 text-sm text-ink-weak">
              Weekles: {weeks.weeks} {weeks.weeks === 1 ? 'week' : 'weken'} op rij{weeks.doneThisWeek ? '.' : ', deze week nog niet.'}
            </p>
          )}
          {done && <p className="hidden px-1 text-sm text-ink-weak lg:block">Vandaag geoefend: {done}.</p>}
        </div>

        <div className="min-w-0">
          {route.finished && (
            <Notice title="Alle haltes van vandaag gedaan." className="mb-3">
              {done && `Je oefende ${done}. `}
              Morgen staat er een nieuwe lijn klaar. Wil je door,{' '}
              {nextStop
                ? <>rijd dan vast naar <Link to="/studeren" className="font-semibold text-ink underline underline-offset-4"><span lang="it">{nextStop.name}</span></Link> of doe een <Link to="/snelrit" className="font-semibold text-ink underline underline-offset-4">snelrit</Link>.</>
                : <>kies dan zelf een onderwerp bij <Link to="/grammatica" className="font-semibold text-ink underline underline-offset-4">Grammatica</Link>.</>}
            </Notice>
          )}
          <DayLine route={route} />
          {words.length === 0 && (
            <Notice
              className="mt-4"
              title="Nog geen woorden"
              action={
                <Link to="/toevoegen" className="sign inline-flex min-h-[44px] items-center gap-2 underline decoration-2 underline-offset-4">
                  Woorden toevoegen <ArrowRight className="h-5 w-5" strokeWidth={2.4} aria-hidden />
                </Link>
              }
            >
              De ringlijn vult zich zodra je woorden toevoegt. Eén per regel, de vertaling mag de app maken.
            </Notice>
          )}
        </div>
      </div>
    </Screen>
  );
}
