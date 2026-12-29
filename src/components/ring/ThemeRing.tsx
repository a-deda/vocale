import { cn } from '@/lib/utils';

export interface RingPart { key: string; share: number }

const SIZE = 200;
const INNER = 46;
const OUTER = 98;
/** Ruimte tussen twee vakken, in graden. */
const GAP = 2.4;

const point = (r: number, deg: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return `${(SIZE / 2 + r * Math.cos(a)).toFixed(2)} ${(SIZE / 2 + r * Math.sin(a)).toFixed(2)}`;
};

/** Een taartpunt zonder de punt. De kier is langs de hele rand even breed. */
function wedge(from: number, to: number, r: number, gap = GAP): string {
  const inner = (gap / 2) * (OUTER / INNER) * 0.75;
  const outer = (gap / 2) * (OUTER / r) * 0.75;
  return `M${point(INNER, from + inner)}L${point(r, from + outer)}A${r} ${r} 0 0 1 ${point(r, to - outer)}L${point(INNER, to - inner)}A${INNER} ${INNER} 0 0 0 ${point(INNER, from + inner)}Z`;
}

/**
 * Je woordenschat als ring: elk vak is een thema en vult zich van binnen naar
 * buiten met wat je er nu van kent. In het midden staat het geheel.
 */
export default function ThemeRing({ parts, total, picked, onPick, className }: {
  parts: RingPart[];
  /** 0 tot 1: het geheel, voor in het midden. */
  total: number;
  picked?: string | null;
  /** Alleen op de grote ring; de lijst ernaast doet hetzelfde voor toetsenbord en schermlezer. */
  onPick?: (key: string) => void;
  className?: string;
}) {
  const step = 360 / parts.length;
  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className={cn('block', className)} aria-hidden>
      {parts.map((p, i) => (
        <g key={p.key} onClick={onPick && (() => onPick(p.key))} className={onPick && 'cursor-pointer'}>
          {/* Zonder kier, zodat een tik op de rand niet nergens landt. */}
          {onPick && <path d={wedge(i * step, (i + 1) * step, OUTER, 0)} fill="transparent" />}
          <path d={wedge(i * step, (i + 1) * step, OUTER)} className={cn('fill-press', picked === p.key && 'stroke-ink')} strokeWidth="2.5" />
          {/* Vullen naar oppervlak, niet naar lengte: anders lijkt een buitenste kwart veel meer. */}
          {p.share > 0.02 && (
            <path
              d={wedge(i * step, (i + 1) * step, Math.sqrt(INNER ** 2 + p.share * (OUTER ** 2 - INNER ** 2)))}
              className="pointer-events-none fill-arancio"
            />
          )}
        </g>
      ))}
      <text x={SIZE / 2} y={SIZE / 2} dy="0.36em" textAnchor="middle" className="roll fill-ink" fontSize="32">{Math.round(total * 100)}%</text>
    </svg>
  );
}
