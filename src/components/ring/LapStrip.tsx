import type { Lap } from '@/lib/ring/lap';
import { cn } from '@/lib/utils';

/** De ronde als rijtje van alle haltes, voor plekken waar de hele ring niet past. */
export default function LapStrip({ stops, lap, className }: { stops: string[]; lap: Lap; className?: string }) {
  return (
    <div className={cn('flex gap-[3px]', className)} aria-hidden>
      {stops.map(key => (
        <span
          key={key}
          className={cn(
            'h-2 min-w-0 flex-1 rounded-full',
            lap.visited.has(key) ? 'bg-ink' : key === lap.next && !lap.closed ? 'bg-sheet ring-[1.5px] ring-ink' : 'bg-ink/25',
          )}
        />
      ))}
    </div>
  );
}
