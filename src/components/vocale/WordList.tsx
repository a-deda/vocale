import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ItalianText } from '@/components/vocale/Primitives';
import { formatTranslationsClean, stripAnnotations } from '@/lib/translation-utils';
import { cn } from '@/lib/utils';
import type { Word } from '@/types/word';

/** Woorden onder elkaar. Hoe het met een woord staat, lees je op zijn eigen pagina. */
export default function WordList({ words, className }: { words: Word[]; className?: string }) {
  return (
    <ul className={cn('divide-y divide-hair rounded-sign bg-sheet', className)}>
      {words.map(word => (
        <li key={word.id}>
          <Link
            to={`/woord/${word.id}`}
            className="flex min-h-[60px] items-center gap-3 px-4 py-2.5 transition-colors duration-150 hover:bg-press/60"
          >
            <span className="min-w-0 flex-1">
              <ItalianText className="block break-words text-lg leading-snug">{stripAnnotations(word.original)}</ItalianText>
              <span className="block break-words text-sm text-ink-weak">{formatTranslationsClean(word.translation)}</span>
            </span>
            <ChevronRight className="h-5 w-5 flex-none text-ink-weak" strokeWidth={2.2} aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}
