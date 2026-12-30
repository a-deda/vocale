import { useId } from 'react';
import { stampDate, stampSpot } from '@/lib/stamp';
import { cn } from '@/lib/utils';

/**
 * De datumstempel van de kaartjesautomaat. Puur beeld: wie de dag wil weten, leest
 * het dagvak zelf. Het bovenliggende vak moet `relative` zijn.
 */
export default function Stamp({ day, fall }: { day: string; /** Laat de stempel zichtbaar vallen. */ fall?: boolean }) {
  const id = useId().replace(/:/g, '');
  const { angle, dx, dy, press, specks } = stampSpot(day);
  return (
    <svg
      aria-hidden
      viewBox="-1.5 6 43 28"
      className={cn('pointer-events-none absolute left-1/2 top-1/2 w-[max(90%,27px)] overflow-visible text-stempel mix-blend-multiply', fall && 'stamp')}
      style={{ translate: `${(dx - 50).toFixed(1)}% ${(dy - 50).toFixed(1)}%`, rotate: `${angle.toFixed(1)}deg` }}
      fill="none" stroke="currentColor"
    >
      <defs>
        <linearGradient id={`${id}p`} gradientTransform={`rotate(${press.toFixed(0)} .5 .5)`}>
          <stop offset="0" stopColor="#fff" stopOpacity="0.66" />
          <stop offset="0.45" stopColor="#fff" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.92" />
        </linearGradient>
        <mask id={`${id}m`} maskUnits="userSpaceOnUse" x="-4" y="2" width="48" height="36">
          <rect x="-4" y="2" width="48" height="36" fill={`url(#${id}p)`} stroke="none" />
          {specks.map((s, i) => <circle key={i} cx={s.x.toFixed(1)} cy={s.y.toFixed(1)} r={s.r.toFixed(2)} fill="#000" stroke="none" />)}
        </mask>
      </defs>
      <g mask={`url(#${id}m)`}>
        <path d="M2.6 7.5h34.8l2.6 2.6v19.8l-2.6 2.6H2.6L0 29.9V10.1z" strokeWidth="2.3" strokeLinejoin="round" />
        <path d="M3.6 11.2h32.8M3.6 28.8h32.8" strokeWidth="1.1" />
        <text x="20" y="25.1" textAnchor="middle" fontSize="14.4" fill="currentColor" stroke="none" className="font-extrabold tracking-[0.02em] [font-stretch:66%]">
          {stampDate(day)}
        </text>
      </g>
    </svg>
  );
}
