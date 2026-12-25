import { useRef } from 'react';
import type { DecayDay } from '@/lib/vocabulary';
import { cn } from '@/lib/utils';

/**
 * Wat er de komende veertien dagen terugkomt, op een vaste schaal met één lijn op
 * de sessiegrootte.
 *
 * De schaal loopt tot anderhalve sessie: dezelfde hoogte betekent morgen
 * hetzelfde als vandaag. Een meebewegende schaal zou een rustige week net zo hoog
 * maken als een volle. Wat er bovenuit steekt krijgt een pijltje.
 */

const PLOT_HEIGHT = 112;

interface DecayChartProps {
  days:  DecayDay[];
  /** De sessiegrootte: één les is de lijn waar een dag onder hoort te blijven. */
  limit: number;
  onPickDay: (index: number) => void;
}

export default function DecayChart({ days, limit, onPickDay }: DecayChartProps) {
  const barsRef = useRef<HTMLDivElement>(null);
  const total = days.reduce((sum, day) => sum + day.count, 0);
  if (total === 0) return null;

  const scale = Math.round(limit * 1.5);
  const heaviest = days.reduce((best, day, i) => (day.count > days[best].count ? i : best), 0);

  /**
   * Eén staaf is te smal om te raken. Daarom is de hele grafiek het doel en
   * bepaalt de plek welke dag opengaat; via het toetsenbord is dat vandaag.
   */
  const pick = (event: React.MouseEvent<HTMLButtonElement>) => {
    const rect = barsRef.current?.getBoundingClientRect();
    if (event.detail === 0 || !rect || rect.width === 0) { onPickDay(0); return; }
    const ratio = (event.clientX - rect.left) / rect.width;
    onPickDay(Math.min(days.length - 1, Math.max(0, Math.floor(ratio * days.length))));
  };

  return (
    <div>
      <button
        type="button" onClick={pick} aria-label="Toon een dag"
        aria-describedby="decay-summary"
        className="block w-full rounded-bar text-left transition-colors duration-150 hover:bg-ink/[0.03]"
      >
        <div className="relative" style={{ height: PLOT_HEIGHT }}>
          <span className="absolute inset-x-0 border-t-[1.5px] border-dashed border-ink-weak/60" style={{ bottom: `${(limit / scale) * 100}%` }} />
          <span
            className="absolute right-0 z-10 bg-sheet pl-1.5 text-xs leading-none text-ink-weak"
            style={{ bottom: `calc(${(limit / scale) * 100}% + 4px)` }}
          >
            één les, {limit}
          </span>
          <div ref={barsRef} className="relative flex h-full items-end gap-[2px]">
            {days.map((day, i) => (
              <span key={day.date} className="relative flex h-full flex-1 items-end justify-center">
                <span
                  className={cn('relative block w-full max-w-[24px] rounded-t-[4px]', day.count > limit ? 'bg-fout' : i === 0 ? 'bg-ink' : 'bg-steel')}
                  style={{ height: day.count === 0 ? 2 : `${Math.max(3, (Math.min(day.count, scale) / scale) * 100)}%` }}
                >
                  {(i === 0 || i === heaviest) && day.count > 0 && (
                    <span
                      className={cn('tabular absolute inset-x-0 text-center text-xs font-bold leading-none', day.count >= scale * 0.8 ? 'top-1.5 text-sheet' : '-top-4 text-ink')}
                    >
                      {day.count}
                    </span>
                  )}
                </span>
              </span>
            ))}
          </div>
        </div>
        <div className="mt-1.5 flex gap-[2px] border-t border-hair pt-1.5">
          {days.map((day, i) => (
            <span key={day.date} className={cn('min-w-0 flex-1 text-center text-xs leading-none', i === 0 ? 'font-bold' : 'text-ink-weak')}>
              {day.label}
            </span>
          ))}
        </div>
      </button>
      <p id="decay-summary" className="mt-3 text-sm text-ink-weak">
        {total} {total === 1 ? 'woord' : 'woorden'} in veertien dagen. Tik op een dag om te zien welke.
      </p>
    </div>
  );
}
