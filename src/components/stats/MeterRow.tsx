import { cn } from '@/lib/utils';

/** Eén regel van een liggende staafgrafiek: label, balk, waarde. */
export default function MeterRow({
  label, share, value, fill = 'bg-ink', labelWidth = 74, valueWidth = 52,
}: {
  label: React.ReactNode;
  /** 0 tot 1; de breedte van de balk ten opzichte van de grootste in de groep. */
  share: number;
  value: string;
  /** Alleen een andere kleur kiezen waar die kleur al iets betekent. */
  fill?: string;
  labelWidth?: number;
  valueWidth?: number;
}) {
  return (
    <div className="grid items-center gap-3" style={{ gridTemplateColumns: `${labelWidth}px 1fr ${valueWidth}px` }}>
      <span className="text-sm text-ink-weak">{label}</span>
      <span className="flex h-4 border-l border-ink-weak">
        <span className={cn('rounded-r-[4px]', fill)} style={{ width: `${Math.max(share > 0 ? 2 : 0, share * 100)}%` }} />
      </span>
      <span className="tabular text-right text-sm font-semibold">{value}</span>
    </div>
  );
}
