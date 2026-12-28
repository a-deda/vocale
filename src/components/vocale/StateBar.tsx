import type { StateCounts } from '@/lib/vocabulary';
import { cn } from '@/lib/utils';

/**
 * Hoe je woordenschat erbij staat, als één balk van vier vakken. De breedte is
 * het aantal woorden; naam en aantal staan eronder, dus de kleur hoeft het niet
 * alleen te dragen.
 */
const SEGMENTS = [
  { key: 'lapsed',   label: 'wankel', bg: 'bg-fout' },
  { key: 'active',   label: 'actief', bg: 'bg-arancio' },
  { key: 'anchored', label: 'vast',   bg: 'bg-ink' },
  { key: 'new',      label: 'nieuw',  bg: 'bg-steel' },
] as const;

export const STATE_FILL = Object.fromEntries(SEGMENTS.map(s => [s.key, s.bg])) as Record<typeof SEGMENTS[number]['key'], string>;
export const STATE_LABEL = Object.fromEntries(SEGMENTS.map(s => [s.key, s.label])) as Record<typeof SEGMENTS[number]['key'], string>;

export default function StateBar({ counts }: { counts: StateCounts }) {
  if (counts.total === 0) return null;
  return (
    <div>
      <div className="flex h-[44px] gap-[2px] overflow-hidden rounded-bar" aria-hidden>
        {SEGMENTS.filter(s => counts[s.key] > 0).map(s => (
          <div key={s.key} className={cn('min-w-[8px]', s.bg)} style={{ flex: counts[s.key] }} />
        ))}
      </div>
      <dl className="mt-3 grid grid-cols-4 gap-x-1 min-[360px]:gap-x-2">
        {SEGMENTS.map(s => (
          <div key={s.key}>
            <dt className="flex items-center gap-1 text-[13px] text-ink-weak min-[360px]:gap-1.5 min-[360px]:text-sm">
              <span className={cn('h-2.5 w-2.5 flex-none rounded-[3px]', s.bg)} aria-hidden />{s.label}
            </dt>
            <dd className="sign text-xl">{counts[s.key]}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
