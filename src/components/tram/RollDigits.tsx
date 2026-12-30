import { cn } from '@/lib/utils';

/**
 * Een getal op klapbordjes, zoals op het vertrekbord. Een schermlezer krijgt het
 * getal gewoon in één keer.
 */
export default function RollDigits({
  value, min = 2, size = 'md', className,
}: { value: number; min?: number; size?: 'md' | 'lg'; className?: string }) {
  const digits = String(value).padStart(min, '0').split('');
  const lead = Math.max(0, min - String(value).length);
  return (
    <span className={cn('inline-flex gap-[3px] [perspective:300px]', className)} role="img" aria-label={String(value)}>
      {digits.map((d, i) => (
        <span
          key={`${i}-${d}`}
          aria-hidden
          className={cn(
            'roll flap relative grid place-items-center overflow-hidden rounded-[5px] bg-ink pt-[0.03em] tracking-normal',
            // De regelhoogte staat ná de lettergrootte: andersom gooit cn() hem weg en zakt het cijfer.
            size === 'lg' ? 'h-[76px] w-[48px] text-[64px] leading-none' : 'h-[54px] w-[35px] text-[45px] leading-none',
            i < lead ? 'text-sheet/45' : 'text-sheet',
          )}
          style={{ animationDelay: `${i * 70}ms` }}
        >
          {d}
          <span className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 bg-ink" />
        </span>
      ))}
    </span>
  );
}
