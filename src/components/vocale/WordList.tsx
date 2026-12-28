import { ItalianText } from '@/components/vocale/Primitives';
import { STATE_FILL, STATE_LABEL } from '@/components/vocale/StateBar';
import type { WordState } from '@/lib/fsrs';
import { formatTranslationsClean, stripAnnotations } from '@/lib/translation-utils';
import { cn } from '@/lib/utils';
import type { Word } from '@/types/word';

export interface WordRow {
  word: Word;
  state: WordState;
  /** Zoveel dagen onthoud je het naar schatting. */
  stability: number | null;
}

/** Woorden onder elkaar: hoe het staat, het woord, en hoe lang het blijft hangen. */
export default function WordList({ rows, onPick, className }: {
  rows: WordRow[];
  onPick: (id: string) => void;
  className?: string;
}) {
  return (
    <ul className={cn('divide-y divide-hair rounded-sign bg-sheet', className)}>
      {rows.map(({ word, state, stability }) => (
        <li key={word.id}>
          <button
            type="button" onClick={() => onPick(word.id)}
            className="flex min-h-[60px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors duration-150 hover:bg-press/60"
          >
            <span className={cn('h-3 w-3 flex-none rounded-[3px]', STATE_FILL[state])} role="img" aria-label={STATE_LABEL[state]} />
            <span className="min-w-0 flex-1">
              <ItalianText className="block break-words text-lg leading-snug">{stripAnnotations(word.original)}</ItalianText>
              <span className="block break-words text-sm text-ink-weak">{formatTranslationsClean(word.translation)}</span>
            </span>
            {stability != null && <span className="tabular flex-none text-sm text-ink-weak">{Math.round(stability)} d</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}
