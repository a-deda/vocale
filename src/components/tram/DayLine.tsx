import { ArrowRight, Check } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useGrammar } from '@/components/GrammarProvider';
import LapStrip from '@/components/ring/LapStrip';
import { WEEKDAYS_NL } from '@/lib/dates';
import { construction } from '@/lib/grammar/constructions';
import type { Route, Stop } from '@/lib/route';
import { cn } from '@/lib/utils';
import LineBadge from './LineBadge';
import { lineName, lineOfStop } from './lines';
import Tram from './Tram';

/**
 * De lijn van vandaag, van boven naar beneden. De eerstvolgende halte staat als
 * bord uitgeklapt met de knop erop; de rest zijn regels. Onderaan ligt het
 * eindpunt van de week.
 */

const LINK_BUTTON =
  'sign flex min-h-[52px] items-center justify-center gap-2 rounded-sign px-5 text-[17px] transition-colors duration-150';

export default function DayLine({ route }: { route: Route }) {
  return (
    <ol aria-label="De lijn van vandaag">
      {route.stops.map((stop, i) => (
        <StopRow key={stop.id} stop={stop} first={i === 0} />
      ))}
      <TerminusRow route={route} />
    </ol>
  );
}

/** Het spoor loopt door het midden van het lijnteken. */
function Rail({ top, bottom }: { top: 'none' | 'done' | 'ahead'; bottom: 'done' | 'ahead' | 'none' }) {
  const tone = { done: 'bg-ink', ahead: 'bg-steel/70', none: 'bg-transparent' };
  return (
    <>
      <span aria-hidden className={cn('absolute left-1/2 top-0 h-8 w-[6px] -translate-x-1/2', tone[top])} />
      <span aria-hidden className={cn('absolute bottom-0 left-1/2 top-8 w-[6px] -translate-x-1/2', tone[bottom])} />
    </>
  );
}

function StopRow({ stop, first }: { stop: Stop; first: boolean }) {
  const { lap, stops } = useGrammar();
  const line = lineOfStop(stop.id, stop.construction);
  const passed = stop.state === 'done' || stop.state === 'free';

  if (stop.state === 'next') {
    return (
      <li className="flex gap-3">
        <div className="relative w-11 flex-none">
          <Rail top={first ? 'none' : 'done'} bottom="ahead" />
          <Tram className="tram-in absolute left-1/2 top-2 h-[50px] w-[37px] -translate-x-1/2" />
        </div>
        <div className="min-w-0 flex-1 pb-3 pt-2">
          <div className={cn('rounded-sign p-4 sm:p-5', line.panel)}>
            <div className="flex items-center gap-3">
              <LineBadge line={line} size="lg" invert />
              <div className="min-w-0">
                <h2 lang={stop.id === 'parole' ? 'it' : undefined} className="sign text-2xl leading-tight">{stop.title}</h2>
                {stop.lap && <p className={cn('text-sm font-medium', line.soft)}>Ringlijn, halte {stop.lap.position} van {stop.lap.size}</p>}
                {stop.construction && <p className={cn('text-sm font-medium', line.soft)}>{lineName(stop.construction)}</p>}
              </div>
            </div>
            {stop.lap && lap && <LapStrip stops={stops.map(s => s.key)} lap={lap} className="mt-4" />}
            <p className="mt-3.5 text-lg font-semibold leading-snug">
              {stop.construction ? <span lang="it">{stop.detail}</span> : stop.detail}
            </p>
            <p className={cn('mt-0.5 text-sm', line.soft)}>
              {stop.construction && <>{construction(stop.construction).nl}. </>}
              {stop.reason && <>{stop.reason}. </>}
              Ongeveer {stop.minutes} {stop.minutes === 1 ? 'minuut' : 'minuten'}{stop.upTo ? `, en doorrijden kan tot ${stop.upTo}.` : '.'}
            </p>
            <Link
              to={stop.to}
              className={cn(LINK_BUTTON, 'mt-4', line.dark ? 'bg-sheet text-ink hover:bg-sheet/90' : 'bg-ink text-sheet hover:bg-ink/90')}
            >
              Begin <ArrowRight className="h-5 w-5" strokeWidth={2.6} aria-hidden />
            </Link>
          </div>
        </div>
      </li>
    );
  }

  const body = (
    <>
      <div className="min-w-0 flex-1">
        <h2 lang={stop.id === 'parole' ? 'it' : undefined} className="sign text-lg leading-tight">{stop.title}</h2>
        <p className="mt-0.5 text-sm text-ink-weak">
          {stop.construction ? <span lang="it">{stop.detail}</span> : stop.detail}
        </p>
      </div>
      <span className="flex-none text-sm font-semibold">
        {stop.state === 'done' ? 'gedaan' : stop.state === 'open' ? `${stop.minutes} min` : ''}
      </span>
    </>
  );

  return (
    <li className="flex gap-3">
      <div className="relative w-11 flex-none">
        <Rail top={first ? 'none' : passed ? 'done' : 'ahead'} bottom={passed ? 'done' : 'ahead'} />
        <span className="absolute left-0 top-[10px] grid h-11 w-11 place-items-center rounded-full bg-paper">
          {stop.state === 'done' ? (
            <span className="grid h-9 w-9 place-items-center rounded-full bg-ink text-sheet">
              <Check className="h-5 w-5" strokeWidth={3} aria-hidden />
            </span>
          ) : stop.state === 'free' ? (
            <span className="h-[18px] w-[18px] rounded-full border-[4px] border-ink bg-sheet" />
          ) : (
            <LineBadge line={line} />
          )}
        </span>
      </div>
      {stop.state === 'free' ? (
        <div className="flex min-h-[64px] flex-1 items-center gap-3 py-2">{body}</div>
      ) : (
        <Link
          to={stop.to}
          className="-mx-2 flex min-h-[64px] flex-1 items-center gap-3 rounded-sign px-2 py-2 transition-colors duration-150 hover:bg-ink/5 active:bg-ink/10"
        >
          {body}
        </Link>
      )}
    </li>
  );
}

function TerminusRow({ route }: { route: Route }) {
  const { terminus, finished } = route;
  const topic = construction(terminus.construction);
  return (
    <li className="flex gap-3">
      <div className="relative w-11 flex-none">
        <span aria-hidden className={cn('absolute left-1/2 top-0 h-7 w-[6px] -translate-x-1/2', finished ? 'bg-ink' : 'bg-steel/70')} />
        <span aria-hidden className="absolute left-1/2 top-6 h-[8px] w-8 -translate-x-1/2 rounded-[2px] bg-ink" />
      </div>
      <div className="min-w-0 flex-1 pt-1.5">
        <div className="rubber on-dark rounded-sign p-4 text-sheet sm:p-5">
          <p className="text-sm font-semibold text-sheet/85">Weekles, het eindpunt van deze week</p>
          <h2 lang="it" className="sign mt-1 text-2xl leading-tight">{topic.label}</h2>
          <p className="mt-1.5 text-sm text-sheet/85">
            {terminus.done
              ? 'Gedaan. Volgende week ligt er een nieuw onderwerp.'
              : <>
                {topic.nl}. {terminus.reason && `${terminus.reason}. `}
                {terminus.ready ? 'Neem er een kwartier tot een half uur voor.' : `Staat klaar voor ${WEEKDAYS_NL[terminus.day]}, eerder mag ook.`}
              </>}
          </p>
          {!terminus.done && (
            <Link
              to={terminus.to}
              className={cn(
                LINK_BUTTON, 'mt-4',
                terminus.ready
                  ? 'bg-sheet text-ink hover:bg-sheet/90'
                  : 'text-sheet shadow-[inset_0_0_0_2px_oklch(var(--sheet)/0.45)] hover:bg-sheet/10',
              )}
            >
              Bekijk de weekles <ArrowRight className="h-5 w-5" strokeWidth={2.6} aria-hidden />
            </Link>
          )}
        </div>
      </div>
    </li>
  );
}
