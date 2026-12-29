import { cn } from '@/lib/utils';
import { Legend } from './StatBlock';

/** Jouw deel van het gesprek naast dat van je docent, op één balk. */
export default function ShareBar({ label, share, strong = false }: { label: string; share: number; strong?: boolean }) {
  const mine = Math.round(share * 100);
  return (
    <div className="grid grid-cols-[58px_1fr_44px] items-center gap-2.5">
      <span className={cn('text-sm', strong ? 'font-semibold' : 'text-ink-weak')}>{label}</span>
      <span className="flex h-4 gap-[2px]" aria-hidden>
        <span className="rounded-l-[4px] bg-tramgroen" style={{ width: `${share * 100}%` }} />
        <span className="flex-1 rounded-r-[4px] bg-steel" />
      </span>
      <span className="tabular text-right text-sm font-semibold"><span className="sr-only">jij </span>{mine}%</span>
    </div>
  );
}

export const ShareLegend = () => (
  <Legend items={[{ label: 'jij', className: 'bg-tramgroen' }, { label: 'je docent', className: 'bg-steel' }]} />
);
