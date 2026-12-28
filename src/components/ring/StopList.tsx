import { Link } from 'react-router-dom';
import type { Lap } from '@/lib/ring/lap';
import type { StopTally } from '@/lib/ring/ride';
import type { RingStop } from '@/lib/ring/stops';
import Tram from '@/components/tram/Tram';
import { cn } from '@/lib/utils';

export type StopInfo = RingStop & StopTally;

/** Alle haltes van de ring onder elkaar, met hoeveel woorden je er nu paraat hebt. */
export default function StopList({ stops, lap }: { stops: StopInfo[]; lap: Lap }) {
  return (
    <ol className="relative">
      {stops.map((stop, i) => {
        const done = lap.visited.has(stop.key);
        const next = stop.key === lap.next && !lap.closed;
        return (
          <li key={stop.key} className="relative">
            <span
              aria-hidden
              className={cn('absolute left-[18px] w-2 bg-arancio', i === 0 ? 'top-1/2' : 'top-0', i === stops.length - 1 ? 'bottom-1/2' : 'bottom-0')}
            />
            <Link
              to={`/halte/${stop.key}`}
              className="relative flex min-h-[64px] items-center gap-3 rounded-sign py-2 pr-2 transition-colors duration-150 hover:bg-ink/5"
            >
              <span className="grid w-11 flex-none place-items-center">
                {next
                  ? <Tram className="h-10 w-[30px]" />
                  : <span className={cn('h-[18px] w-[18px] rounded-full border-[3px] border-ink', done ? 'bg-ink' : 'bg-sheet')} />}
              </span>
              <span className="min-w-0 flex-1">
                <span lang="it" className="sign block text-lg leading-snug">{stop.name}</span>
                <span className="block text-sm leading-snug text-ink-weak">{stop.nl}</span>
                <span className="sr-only">{done ? ', deze ronde gedaan' : next ? ', de volgende halte' : ''}</span>
              </span>
              <span className="tabular flex-none text-right text-sm leading-tight text-ink-weak">
                <b className="text-base text-ink">{Math.round(stop.known)}</b> van {stop.count}
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
