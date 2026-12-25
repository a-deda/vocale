import { Check, X } from 'lucide-react';
import type { Word } from '@/types/word';
import { TextAction } from '@/components/vocale/Primitives';
import { cn } from '@/lib/utils';
import WordScreen, { ItalianPrompt } from './WordScreen';
import type { SessionFrame } from './WordScreen';

interface IntroCardProps {
  frame:    SessionFrame;
  word:     Word;
  options:  string[];
  selected: string | null;
  correct:  string;
  onSelect: (option: string) => void;
  onEdit:   () => void;
}

/** Meerkeuze, alleen om kennis te maken. Daarna wordt dit woord getypt. */
export default function IntroCard({
  frame, word, options, selected, correct, onSelect, onEdit,
}: IntroCardProps) {
  return (
    <WordScreen frame={frame} label="Nieuw woord. Wat betekent het?" prompt={<ItalianPrompt word={word.original} />}>
      <div className="grid gap-2.5" role="group" aria-label="Kies de betekenis">
        {options.map(option => {
          const isRight = selected !== null && option === correct;
          const isMiss = selected === option && option !== correct;
          return (
            <button
              key={option}
              type="button"
              disabled={selected !== null}
              onClick={() => onSelect(option)}
              className={cn(
                'flex min-h-[58px] items-center justify-between gap-3 rounded-sign px-5 py-3 text-left text-lg font-semibold transition-colors duration-150',
                isRight ? 'bg-goed text-sheet'
                  : isMiss ? 'bg-fout text-sheet'
                    : 'bg-sheet shadow-[inset_0_0_0_2px_oklch(var(--ink)/0.16)]',
                selected === null ? 'hover:bg-press active:bg-press' : !isRight && !isMiss && 'text-ink-weak',
              )}
            >
              {option}
              {isRight && <Check className="h-6 w-6 flex-none" strokeWidth={3} aria-label="goed" />}
              {isMiss && <X className="h-6 w-6 flex-none" strokeWidth={3} aria-label="niet goed" />}
            </button>
          );
        })}
      </div>
      <div className="mt-1 text-center">
        <TextAction className="text-ink-weak" onClick={onEdit}>Woord aanpassen</TextAction>
      </div>
    </WordScreen>
  );
}
