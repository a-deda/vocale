import { useState } from 'react';
import type { Bar } from '@/lib/activity';
import { cn } from '@/lib/utils';
import { ChartTable, Legend } from './StatBlock';

const HEIGHT = 148;

const niceCeil = (n: number) => {
  for (const step of [10, 20, 30, 40, 60, 80, 100, 150, 200, 300, 400, 600, 800, 1000]) if (n <= step) return step;
  return Math.ceil(n / 500) * 500;
};

/**
 * Hoeveel je per dag of per week deed, in minuten of in aantallen. Woorden
 * onderop, grammatica erboven, met
 * het gemiddelde als stippellijn. Aanraken of aanwijzen leest een staaf voor.
 */
export default function ActivityChart({ bars, unit, measure }: { bars: Bar[]; unit: 'dag' | 'week'; measure: 'minuten' | 'aantal' }) {
  const [picked, setPicked] = useState<number | null>(null);
  const shownIndex = picked ?? bars.length - 1;
  const bar = bars[shownIndex];

  const parts = (b: Bar): [number, number] => (measure === 'minuten' ? [b.wordMinutes, b.grammarMinutes] : [b.words, b.grammar]);
  const total = (b: Bar) => { const [words, grammar] = parts(b); return words + grammar; };
  const suffix = measure === 'minuten' ? ' min' : '';
  const top = niceCeil(Math.max(...bars.map(total), 1));
  // De lopende dag of week is nog niet af en zou het gemiddelde drukken.
  const past = bars.filter(b => !b.current);
  const average = past.length > 0 ? Math.round(past.reduce((n, b) => n + total(b), 0) / past.length) : 0;

  const pick = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width === 0) return;
    setPicked(Math.min(bars.length - 1, Math.max(0, Math.floor(((e.clientX - rect.left) / rect.width) * bars.length))));
  };

  return (
    <div>
      <div className="mb-3 min-h-[52px]" aria-live="polite">
        <p className="sign text-xl first-letter:uppercase">{bar.title}</p>
        <p className="tabular text-sm text-ink-weak">
          {bar.words + bar.grammar === 0 ? 'niets geoefend' : `${bar.words} woorden, ${bar.grammar} oefeningen, ${bar.minutes} min`}
        </p>
      </div>

      <div className="relative" style={{ height: HEIGHT }}>
        {[1, 0.5].map(share => (
          <span key={share} className="absolute inset-x-0 border-t border-hair" style={{ bottom: `${share * 100}%` }}>
            <span className="absolute -top-[7px] right-0 bg-sheet pl-1.5 text-xs leading-none text-ink-weak">{top * share}</span>
          </span>
        ))}
        {average > 0 && (
          <span className="absolute inset-x-0 z-10 border-t-[1.5px] border-dashed border-ink" style={{ bottom: `${(average / top) * 100}%` }} />
        )}
        <div
          role="img"
          aria-label={`Per ${unit}: gemiddeld ${average}${suffix}. Alle cijfers staan in de tabel eronder.`}
          className="absolute inset-y-0 left-0 right-8 flex touch-pan-y items-end border-b border-ink-weak"
          onPointerMove={pick} onPointerDown={pick} onPointerLeave={e => { if (e.pointerType === 'mouse') setPicked(null); }}
        >
          {bars.map((b, i) => {
            const [words, grammar] = parts(b);
            return (
            <span key={b.key} className={cn('flex h-full flex-1 flex-col items-center justify-end gap-[2px] px-[1px]', i === shownIndex && picked !== null && 'bg-ink/5')}>
              {grammar > 0 && (
                <span className="block w-full max-w-[24px] rounded-t-[4px] bg-blu" style={{ height: `${(grammar / top) * 100}%` }} />
              )}
              {words > 0 && (
                <span className={cn('block w-full max-w-[24px] bg-arancio', grammar === 0 && 'rounded-t-[4px]')} style={{ height: `${(words / top) * 100}%` }} />
              )}
            </span>
            );
          })}
        </div>
      </div>
      <div className="mr-8 mt-1.5 flex" aria-hidden>
        {bars.map(b => (
          <span key={b.key} className={cn('min-w-0 flex-1 text-center text-xs leading-none', b.current ? 'font-bold' : 'text-ink-weak')}>{b.label}</span>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1">
        <Legend items={[{ label: 'woorden', className: 'bg-arancio' }, { label: 'grammatica', className: 'bg-blu' }]} />
        {average > 0 && (
          <span className="flex items-center gap-1.5 text-sm text-ink-weak">
            <span className="w-4 border-t-[1.5px] border-dashed border-ink" aria-hidden />gemiddeld {average}{suffix}
          </span>
        )}
      </div>
      <ChartTable
        head={[unit, 'woorden', 'oefeningen', 'min']}
        rows={[...bars].reverse().map(b => [b.title, b.words, b.grammar, b.minutes])}
      />
    </div>
  );
}
