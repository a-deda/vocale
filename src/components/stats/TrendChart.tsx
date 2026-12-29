import { useLayoutEffect, useRef, useState } from 'react';

const HEIGHT = 150;
const PAD = { top: 14, right: 48, bottom: 10, left: 8 };

/** Een ronde bovenkant voor de as, met wat lucht. */
const ceilTo = (max: number, step: number) => Math.ceil(max / step) * step;

/** Eén maat over je lessen heen, met de lijn die erdoorheen loopt. Eén reeks, dus geen legenda. */
export default function TrendChart({ points, trend, format, step, label }: {
  points: { key: string; title: string; value: number }[];
  /** Waarde van de trendlijn bij de eerste en de laatste les. */
  trend: { from: number; to: number };
  format: (value: number) => string;
  /** De as eindigt op een veelvoud hiervan. */
  step: number;
  label: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);
  const [picked, setPicked] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => { if (el.clientWidth > 0) setWidth(el.clientWidth); };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const last = points.length - 1;
  const top = ceilTo(Math.max(...points.map(p => p.value), trend.from, trend.to), step);
  const innerW = width - PAD.left - PAD.right;
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (i / last) * innerW;
  const y = (v: number) => PAD.top + (1 - Math.max(0, v) / top) * innerH;
  const index = picked ?? last;

  const pick = (e: React.PointerEvent) => {
    const rect = ref.current!.getBoundingClientRect();
    setPicked(Math.min(last, Math.max(0, Math.round(((e.clientX - rect.left - PAD.left) / innerW) * last))));
  };

  return (
    <div>
      <div className="mb-2 flex min-h-[28px] items-baseline gap-2" aria-live="polite">
        <b className="tabular text-xl">{format(points[index].value)}</b>
        <span className="text-sm text-ink-weak">{points[index].title}</span>
      </div>
      <div
        ref={ref} className="touch-pan-y"
        onPointerMove={pick} onPointerDown={pick} onPointerLeave={e => { if (e.pointerType === 'mouse') setPicked(null); }}
      >
        <svg width={width} height={HEIGHT} className="block" role="img" aria-label={`${label}, per les. Alle cijfers staan in de tabel eronder.`}>
          {[0, top / 2, top].map(v => (
            <g key={v}>
              <line x1={0} x2={width - PAD.right + 8} y1={y(v)} y2={y(v)} className={v === 0 ? 'stroke-ink-weak' : 'stroke-hair'} strokeWidth="1" />
              <text x={width} y={y(v)} dy="4" textAnchor="end" className="fill-ink-weak" fontSize="12">{format(v)}</text>
            </g>
          ))}
          {picked !== null && <line x1={x(index)} x2={x(index)} y1={PAD.top} y2={y(0)} className="stroke-ink" strokeWidth="1" />}
          <line x1={x(0)} x2={x(last)} y1={y(trend.from)} y2={y(trend.to)} className="stroke-ink" strokeWidth="1.5" strokeDasharray="5 4" />
          <path d={points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join('')} fill="none" className="stroke-tramgroen" strokeWidth="2" strokeLinejoin="round" />
          {points.map((p, i) => (
            <circle key={p.key} cx={x(i)} cy={y(p.value)} r={i === index ? 5.5 : 4} className="fill-tramgroen stroke-sheet" strokeWidth="2" />
          ))}
        </svg>
      </div>
      <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-weak">
        <span className="w-4 border-t-[1.5px] border-dashed border-ink" aria-hidden />de lijn door al je lessen
      </p>
    </div>
  );
}
