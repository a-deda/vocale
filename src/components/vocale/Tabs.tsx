import { cn } from '@/lib/utils';

/** Tabbladen met pijltjestoetsen. Het paneel eronder krijgt `id={panel}`. */
export default function Tabs<T extends string>({ label, tabs, value, onChange, panel, className }: {
  label: string;
  tabs: readonly { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
  panel: string;
  className?: string;
}) {
  const onKey = (e: React.KeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    const next = tabs[(tabs.findIndex(t => t.id === value) + step + tabs.length) % tabs.length].id;
    onChange(next);
    document.getElementById(`tab-${next}`)?.focus();
  };
  return (
    <div
      role="tablist" aria-label={label} onKeyDown={onKey}
      className={cn('grid gap-1 rounded-sign bg-press p-1', className)}
      style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
    >
      {tabs.map(t => (
        <button
          key={t.id} id={`tab-${t.id}`} role="tab" type="button"
          aria-selected={value === t.id} aria-controls={panel} tabIndex={value === t.id ? 0 : -1}
          onClick={() => onChange(t.id)}
          className={cn(
            'sign min-h-[44px] rounded-key px-1 text-base transition-colors duration-150 max-[359px]:text-sm',
            value === t.id ? 'bg-ink text-sheet' : 'hover:bg-ink/5',
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
