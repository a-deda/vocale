import { useLayoutEffect, useRef, useState } from 'react';
import type { Lap } from '@/lib/ring/lap';
import { cn } from '@/lib/utils';
import { RingLine } from './RingLine';

/** Ruimte tussen de rand en het hart van het spoor. */
const INSET = 18;

/**
 * De ringlijn, om de inhoud heen gelegd. Het spoor meet zichzelf: bij een lange
 * halte of een grotere letter wordt de ring gewoon hoger, in plaats van dat hij
 * door de tekst loopt.
 */
export default function RingFrame({ stops, lap, children, className }: {
  /** Sleutels van de haltes, in rijrichting. */
  stops: string[];
  lap: Lap;
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<[number, number]>([328, 320]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const measure = () => setSize([el.clientWidth, el.clientHeight]);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const [w, h] = size;
  return (
    <div ref={ref} className={cn('relative grid min-h-[312px] place-items-center px-[46px] py-[52px] sm:px-[60px]', className)}>
      <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} className="absolute inset-0" aria-hidden>
        <RingLine stops={stops} lap={lap} box={[INSET, INSET, w - INSET, h - INSET]} />
      </svg>
      <div className="relative w-full">{children}</div>
    </div>
  );
}
