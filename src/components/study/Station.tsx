import { useEffect, useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import { useStore } from '@/components/StoreProvider';
import Tram from '@/components/tram/Tram';
import { PAROLE } from '@/components/tram/lines';
import { Button, ItalianText, Label } from '@/components/vocale/Primitives';
import { construction } from '@/lib/grammar/constructions';
import { legMinutes } from '@/lib/ring/legs';
import type { Leg } from '@/lib/ring/legs';
import { formatTranslationsClean, stripAnnotations } from '@/lib/translation-utils';
import { cn } from '@/lib/utils';
import { LEG_TEXT } from './leg-text';
import { doneText } from './SessionEnd';
import type { SessionTally } from './SessionEnd';

const MISSED_SHOWN = 4;

/**
 * Een tussenhalte: wat je net deed, en de keuze tussen doorrijden en uitstappen.
 * Alles tot hier is al bewaard.
 */
export default function Station({ legs, leg, tally, ride, onRideOn, onGetOff }: {
  legs: Leg[];
  /** Het stuk dat net klaar is, vanaf 0. */
  leg: number;
  /** Wat dit stuk opleverde. */
  tally: SessionTally;
  /** De hele rit tot nu toe. */
  ride: SessionTally;
  onRideOn: () => void;
  onGetOff: () => void;
}) {
  const { words } = useStore();
  const goRef = useRef<HTMLButtonElement>(null);
  // Even wachten: een laatste Enter mag je niet voorbij de halte rijden.
  useEffect(() => {
    const timer = setTimeout(() => goRef.current?.focus({ preventScroll: true }), 350);
    return () => clearTimeout(timer);
  }, []);

  const next = legs[leg + 1];
  const minutes = legMinutes(next);
  const missed = tally.missed.flatMap(id => words.find(w => w.id === id) ?? []);

  return (
    <main className="min-h-dvh">
      <div className={cn(PAROLE.panel, 'screen-top px-4 pb-7 sm:px-6')}>
        <div className="mx-auto max-w-[680px] pt-5">
          <p className="text-sm font-semibold">Tussenhalte {leg + 1} van {legs.length - 1}</p>
          <h1 className="sign mt-1 text-3xl leading-tight">
            {tally.firstTry + tally.exercisesRight} van de {tally.words + tally.exercises} in één keer goed
          </h1>
          <p className={cn('mt-1.5', PAROLE.soft)}>
            {leg === 0
              ? 'Bewaard. Dit telt al voor je reeks.'
              : `Al ${doneText(ride)} in ${ride.minutes} ${ride.minutes === 1 ? 'minuut' : 'minuten'}. Alles is bewaard.`}
          </p>
          <RideTrack legs={legs} done={leg + 1} />
        </div>
      </div>

      <div className="mx-auto max-w-[728px] px-4 pb-[calc(32px+env(safe-area-inset-bottom))] pt-5 sm:px-6">
        <p className="text-sm text-ink-weak">Hierna, ongeveer {minutes} {minutes === 1 ? 'minuut' : 'minuten'}</p>
        <h2 className="sign mt-0.5 text-2xl">{LEG_TEXT[next.form].name}</h2>
        <p className="mt-1 text-ink-weak">
          {next.topic ? <><span lang="it">{construction(next.topic.id).label}</span>. {construction(next.topic.id).nl}.</> : LEG_TEXT[next.form].about}
        </p>
        <div className="mt-4 grid gap-2.5">
          <Button ref={goRef} onClick={onRideOn}>
            Rijd door <ArrowRight className="h-5 w-5 flex-none" strokeWidth={2.6} aria-hidden />
          </Button>
          <Button variant="quiet" onClick={onGetOff}>Stap uit</Button>
        </div>

        {missed.length > 0 && (
          <section className="mt-8">
            <Label>Komt nog terug</Label>
            <ul className="mt-2 divide-y divide-hair rounded-sign bg-sheet px-4">
              {missed.slice(0, MISSED_SHOWN).map(w => (
                <li key={w.id} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2.5">
                  <ItalianText className="break-words text-lg">{stripAnnotations(w.original)}</ItalianText>
                  <span className="break-words text-sm text-ink-weak">{formatTranslationsClean(w.translation)}</span>
                </li>
              ))}
            </ul>
            {missed.length > MISSED_SHOWN && <p className="mt-2 text-sm text-ink-weak">En nog {missed.length - MISSED_SHOWN}.</p>}
          </section>
        )}
      </div>
    </main>
  );
}

/** De rit als spoor: elke stip is een tussenhalte, de tram staat waar jij bent. */
function RideTrack({ legs, done }: { legs: Leg[]; done: number }) {
  const at = (i: number) => `${(i / legs.length) * 100}%`;
  return (
    <div className="relative mx-3 mt-5 h-10" role="img" aria-label={`${done} van de ${legs.length} stukken gereden`}>
      <span className="absolute inset-x-0 top-1/2 h-[5px] -translate-y-1/2 rounded-full bg-ink/25" />
      <span className="absolute left-0 top-1/2 h-[5px] -translate-y-1/2 rounded-full bg-ink" style={{ width: at(done) }} />
      {Array.from({ length: legs.length + 1 }, (_, i) => i !== done && (
        <span
          key={i} style={{ left: at(i) }}
          className={cn('absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-ink', i < done ? 'bg-ink' : 'bg-arancio')}
        />
      ))}
      <span className="absolute top-0 -translate-x-1/2" style={{ left: at(done) }}><Tram className="h-10 w-[30px]" /></span>
    </div>
  );
}
