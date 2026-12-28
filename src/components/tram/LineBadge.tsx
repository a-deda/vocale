import { cn } from '@/lib/utils';
import type { LineStyle } from './lines';

const SIZE = {
  sm: 'h-6 w-6 text-[13px]',
  md: 'h-9 w-9 text-[17px]',
  lg: 'h-11 w-11 text-[21px]',
};

/** Het ronde lijnteken. Op een bord in de eigen kleur draait hij om. */
export default function LineBadge({
  line, size = 'md', invert = false, className,
}: { line: LineStyle; size?: keyof typeof SIZE; invert?: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'sign grid flex-none place-items-center rounded-full leading-none',
        SIZE[size],
        invert ? (line.dark ? 'bg-sheet text-ink' : 'bg-ink text-sheet') : line.panel,
        className,
      )}
    >
      {line.sign}
    </span>
  );
}
