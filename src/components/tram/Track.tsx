import { cn } from '@/lib/utils';

/**
 * Voortgang binnen een les: een spoor met de tram op waar je bent. Bij weinig
 * vragen staan de haltes erop, bij een lange woordles is het een doorgetrokken
 * lijn.
 */
export default function Track({
  position, total, dark, className,
}: { position: number; total: number; dark: boolean; className?: string }) {
  const share = total <= 1 ? 1 : (Math.min(position, total) - 1) / (total - 1);
  const on = dark ? 'bg-sheet' : 'bg-ink';
  return (
    <div
      role="progressbar"
      aria-label="Voortgang"
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={Math.min(position, total)}
      className={cn('relative mx-[9px] h-[18px] flex-1', className)}
    >
      <span className={cn('absolute inset-x-0 top-1/2 h-[4px] -translate-y-1/2 rounded-full opacity-25', on)} />
      <span
        className={cn('absolute left-0 top-1/2 h-[4px] w-full origin-left -translate-y-1/2 rounded-full transition-transform duration-300 ease-out', on)}
        style={{ transform: `translateY(-50%) scaleX(${share})` }}
      />
      {total <= 14 && Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={cn('absolute top-1/2 h-[8px] w-[8px] -translate-x-1/2 -translate-y-1/2 rounded-full', on, i >= position && 'opacity-40')}
          style={{ left: `${total === 1 ? 100 : (i / (total - 1)) * 100}%` }}
        />
      ))}
      {/* Het schuivende vlak is even breed als het spoor; zonder afkappen maakt het de pagina te breed. */}
      <span className="absolute -inset-x-[9px] inset-y-0 overflow-hidden">
        <span
          className="absolute inset-x-[9px] inset-y-0 transition-transform duration-300 ease-out"
          style={{ transform: `translateX(${share * 100}%)` }}
        >
          <span className={cn('absolute left-0 top-1/2 h-[18px] w-[18px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[4px]', dark ? 'border-sheet bg-ink' : 'border-ink bg-sheet')} />
        </span>
      </span>
    </div>
  );
}
