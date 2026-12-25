import { cn } from '@/lib/utils';

/** Eén keuze uit een paar korte opties, als rij knoppen. */
export default function Choice<T extends string | number | boolean>({
  label, options, value, onChange, className,
}: {
  /** Wordt voorgelezen; de zichtbare kop staat er meestal al boven. */
  label: string;
  options: { value: T; label: React.ReactNode; title?: string }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn('flex gap-1 rounded-sign bg-press p-1', className)}>
      {options.map(o => (
        <button
          key={String(o.value)} type="button" aria-pressed={o.value === value} aria-label={o.title}
          onClick={() => onChange(o.value)}
          className={cn(
            'tabular min-h-[44px] min-w-0 flex-1 rounded-key px-1 text-base font-semibold transition-colors duration-150',
            o.value === value ? 'bg-ink text-sheet' : 'hover:bg-ink/5',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
