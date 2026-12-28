import { useLayoutEffect, useRef, useState } from 'react';
import type { FirstTryWeek } from '@/lib/activity';
import { ChartTable, Legend } from './StatBlock';

const HEIGHT = 150;
const PAD = { top: 12, right: 44, bottom: 10, left: 8 };
const percent = (n: number) => `${Math.round(n * 100)}%`;

type Series = 'words' | 'grammar';
const SERIES: { key: Series; label: string; stroke: string; fill: string }[] = [
  { key: 'words', label: 'woorden', stroke: 'stroke-arancio', fill: 'fill-arancio' },
  { key: 'grammar', label: 'grammatica', stroke: 'stroke-blu', fill: 'fill-blu' },
];

/** Welk deel je in één keer goed had, per week. Een week zonder antwoorden is een gat, geen nul. */
export default function FirstTryChart({ weeks }: { weeks: FirstTryWeek[] }) {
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

  const innerW = width - PAD.left - PAD.right;
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (weeks.length === 1 ? innerW : (i / (weeks.length - 1)) * innerW);
  const y = (share: number) => PAD.top + (1 - share) * innerH;

  const index = picked ?? weeks.length - 1;
  const week = weeks[index];

  const pick = (e: React.PointerEvent) => {
    const rect = ref.current!.getBoundingClientRect();
    const raw = ((e.clientX - rect.left - PAD.left) / innerW) * (weeks.length - 1);
    setPicked(Math.min(weeks.length - 1, Math.max(0, Math.round(raw))));
  };

  const pathOf = (key: Series) => weeks.reduce((d, w, i) => {
    const share = w[key].share;
    if (share === null) return d;
    const joined = i > 0 && weeks[i - 1][key].share !== null;
    return `${d}${joined ? 'L' : 'M'}${x(i).toFixed(1)} ${y(share).toFixed(1)}`;
  }, '');

  return (
    <div>
      <div className="mb-3 min-h-[52px]" aria-live="polite">
        <p className="sign text-xl first-letter:uppercase">{week.title}</p>
        <p className="tabular text-sm text-ink-weak">
          {SERIES.map(s => week[s.key].share !== null && `${s.label} ${percent(week[s.key].share!)}`).filter(Boolean).join(', ') || 'geen antwoorden'}
        </p>
      </div>
      <div
        ref={ref} className="touch-pan-y"
        onPointerMove={pick} onPointerDown={pick} onPointerLeave={e => { if (e.pointerType === 'mouse') setPicked(null); }}
      >
        <svg width={width} height={HEIGHT} className="block" role="img" aria-label="In één keer goed per week. Alle cijfers staan in de tabel eronder.">
          {[0, 0.5, 1].map(share => (
            <g key={share}>
              <line x1={0} x2={width - PAD.right + 8} y1={y(share)} y2={y(share)} className={share === 0 ? 'stroke-ink-weak' : 'stroke-hair'} strokeWidth="1" />
              <text x={width} y={y(share)} dy="4" textAnchor="end" className="fill-ink-weak" fontSize="12">{percent(share)}</text>
            </g>
          ))}
          {picked !== null && <line x1={x(index)} x2={x(index)} y1={PAD.top} y2={y(0)} className="stroke-ink" strokeWidth="1" />}
          {SERIES.map(s => <path key={s.key} d={pathOf(s.key)} fill="none" className={s.stroke} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />)}
          {SERIES.map(s => weeks.map((w, i) => w[s.key].share !== null && (
            <circle key={s.key + w.key} cx={x(i)} cy={y(w[s.key].share!)} r={i === index ? 5.5 : 4} className={`${s.fill} stroke-sheet`} strokeWidth="2" />
          )))}
        </svg>
      </div>
      <div className="mt-3"><Legend items={SERIES.map(s => ({ label: s.label, className: s.key === 'words' ? 'bg-arancio' : 'bg-blu' }))} /></div>
      <ChartTable
        head={['week', 'woorden', 'grammatica']}
        rows={[...weeks].reverse().map(w => [
          w.title,
          w.words.share === null ? 'geen' : `${percent(w.words.share)} van ${w.words.count}`,
          w.grammar.share === null ? 'geen' : `${percent(w.grammar.share)} van ${w.grammar.count}`,
        ])}
      />
    </div>
  );
}
