import { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { dayTitle } from '@/lib/vocabulary';
import type { DecayDay } from '@/lib/vocabulary';
import { IconButton, ItalianText } from './Primitives';

/**
 * Eén dag uit de grafiek, uitgeklapt onder de grafiek zelf. Met twee knoppen loop
 * je langs de dagen; de staven zijn te smal om op te mikken.
 */
export default function DayPanel({
  days, index, limit, today, onIndex, onClose,
}: {
  days:    DecayDay[];
  index:   number;
  limit:   number;
  today:   string;
  onIndex: (index: number) => void;
  onClose: () => void;
}) {
  const day  = days[index];
  const over = day.count - limit;
  const ref = useRef<HTMLElement>(null);

  useEffect(() => { ref.current?.focus({ preventScroll: true }); }, []);

  return (
    <section
      ref={ref} tabIndex={-1} aria-label={dayTitle(day.date, today)}
      onKeyDown={e => {
        if (e.key === 'Escape') onClose();
        if (e.key === 'ArrowLeft' && index > 0) onIndex(index - 1);
        if (e.key === 'ArrowRight' && index < days.length - 1) onIndex(index + 1);
      }}
      className="rise mt-3 rounded-sign bg-paper p-3 outline-none"
    >
      <div className="flex items-center">
        <IconButton label="Vorige dag" disabled={index === 0} onClick={() => onIndex(index - 1)} className="disabled:opacity-30">
          <ChevronLeft className="h-6 w-6" strokeWidth={2.4} aria-hidden />
        </IconButton>
        <div className="flex-1 text-center" aria-live="polite">
          <p className="sign text-lg leading-tight">{dayTitle(day.date, today)}</p>
          <p className="text-sm text-ink-weak">
            {day.count === 1 ? '1 woord' : `${day.count} woorden`}{over > 0 && `, ${over} meer dan één les`}
          </p>
        </div>
        <IconButton label="Volgende dag" disabled={index === days.length - 1} onClick={() => onIndex(index + 1)} className="disabled:opacity-30">
          <ChevronRight className="h-6 w-6" strokeWidth={2.4} aria-hidden />
        </IconButton>
        <IconButton label="Sluiten" onClick={onClose}><X className="h-5 w-5" strokeWidth={2.4} aria-hidden /></IconButton>
      </div>

      {day.words.length === 0 ? (
        <p className="px-2 py-4 text-center text-ink-weak">Deze dag is leeg.</p>
      ) : (
        <ul className="mt-2 max-h-[264px] divide-y divide-hair overflow-y-auto px-2" tabIndex={0} aria-label="Woorden, zwakste eerst">
          {day.words.map(word => (
            <li key={word.id} className="flex items-baseline justify-between gap-3 py-2.5">
              <ItalianText className="min-w-0 break-words">{word.original}</ItalianText>
              <span className="tabular flex-none text-sm text-ink-weak">{Math.round(word.stability)} d</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
