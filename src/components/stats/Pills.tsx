import { cn } from '@/lib/utils';

/** Een paar standen van dezelfde grafiek, waarvan er één aanstaat. */
export default function Pills<T extends string>({ label, options, value, onChange, className }: {
  label: string;
  options: readonly { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn('flex flex-wrap gap-2', className)}>
      {options.map(o => (
        <button
          key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)}
          className={cn('min-h-[44px] rounded-key px-3.5 text-sm font-semibold transition-colors duration-150', value === o.id ? 'bg-ink text-sheet' : 'bg-paper hover:bg-press')}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
