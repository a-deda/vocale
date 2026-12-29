import { cn } from '@/lib/utils';
import type { LineStyle } from './lines';

const SIZE = {
  sm: ['h-6 w-6', 'h-3.5 w-3.5'],
  md: ['h-9 w-9', 'h-5 w-5'],
  lg: ['h-11 w-11', 'h-6 w-6'],
};

/** Het ronde lijnteken: altijd een icoon. Op een bord in de eigen kleur draait hij om. */
export default function LineBadge({
  line, size = 'md', invert = false, className,
}: { line: LineStyle; size?: keyof typeof SIZE; invert?: boolean; className?: string }) {
  const [circle, glyph] = SIZE[size];
  return (
    <span
      aria-hidden
      className={cn(
        'grid flex-none place-items-center rounded-full',
        circle,
        invert ? (line.dark ? 'bg-sheet text-ink' : 'bg-ink text-sheet') : line.panel,
        className,
      )}
    >
      <line.icon className={glyph} strokeWidth={2.3} />
    </span>
  );
}
