import React, { forwardRef, useLayoutEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

/** De accenten die een Nederlands toetsenbord niet zomaar geeft. */
const ACCENTS = ['à', 'è', 'é', 'ì', 'ò', 'ù', "'"];

export function AccentRow({ onInsert }: { onInsert: (char: string) => void }) {
  return (
    <div className="mt-2 flex gap-1.5" role="group" aria-label="Accenten invoegen">
      {ACCENTS.map(char => (
        <button
          key={char}
          type="button"
          // De focus mag het invoerveld niet verlaten, anders klapt het toetsenbord dicht.
          onMouseDown={e => e.preventDefault()}
          onClick={() => onInsert(char)}
          aria-label={char === "'" ? 'apostrof' : char}
          className="h-11 min-w-0 flex-1 rounded-key bg-press text-[19px] font-semibold transition-colors duration-150 hover:bg-steel/50 active:bg-steel/70"
        >
          {char}
        </button>
      ))}
    </div>
  );
}

/** Voegt een teken in op de plek van de cursor en zet de cursor erachter. */
export function insertAtCursor(
  field: HTMLInputElement | HTMLTextAreaElement | null, value: string, char: string, onChange: (v: string) => void,
) {
  if (!field) return;
  const start = field.selectionStart ?? value.length;
  const end = field.selectionEnd ?? value.length;
  onChange(value.slice(0, start) + char + value.slice(end));
  requestAnimationFrame(() => {
    field.focus();
    field.setSelectionRange(start + char.length, start + char.length);
  });
}

/** Zonder hulp van het toetsenbord: dat zou het antwoord voor je invullen. */
export const PLAIN_TYPING = {
  autoComplete: 'off', autoCorrect: 'off', autoCapitalize: 'off', spellCheck: false,
} as const;

export const FIELD =
  'w-full rounded-sign bg-sheet px-4 text-xl font-semibold caret-ink outline-none placeholder:font-medium placeholder:text-ink-weak ' +
  'shadow-[inset_0_0_0_2px_oklch(var(--ink)/0.28)] focus:shadow-[inset_0_0_0_3px_oklch(var(--ink))] transition-[box-shadow,background-color] duration-150';

interface TypedInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  /** Kleurt het veld kort groen: het antwoord was goed. */
  flash?: boolean;
}

export const TypedInput = forwardRef<HTMLInputElement, TypedInputProps>(
  ({ flash = false, className, ...props }, ref) => (
    <input
      ref={ref}
      type="text"
      enterKeyHint="go"
      {...PLAIN_TYPING}
      {...props}
      className={cn(FIELD, 'h-[60px]', flash && 'bg-goed-tint shadow-[inset_0_0_0_3px_oklch(var(--goed))] focus:shadow-[inset_0_0_0_3px_oklch(var(--goed))]', className)}
    />
  ),
);
TypedInput.displayName = 'TypedInput';

/** Meegroeiend veld voor hele zinnen. Enter rondt af; een zin heeft geen nieuwe regel nodig. */
export const SentenceInput = forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  onEnter?: () => void;
}>(({ onEnter, className, value, ...props }, ref) => {
  const own = useRef<HTMLTextAreaElement | null>(null);
  useLayoutEffect(() => {
    const el = own.current;
    if (!el) return;
    el.style.height = '0';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return (
    <textarea
      ref={el => {
        own.current = el;
        if (typeof ref === 'function') ref(el);
        else if (ref) ref.current = el;
      }}
      rows={2}
      value={value}
      enterKeyHint={onEnter ? 'go' : undefined}
      {...PLAIN_TYPING}
      {...props}
      onKeyDown={e => {
        if (onEnter && e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          onEnter();
        }
      }}
      className={cn(FIELD, 'block min-h-[84px] resize-none overflow-hidden py-3.5', className)}
    />
  );
});
SentenceInput.displayName = 'SentenceInput';
