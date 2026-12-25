import { useRef } from 'react';
import type { Word } from '@/types/word';
import { formatTranslationsClean } from '@/lib/translation-utils';
import { AccentRow, insertAtCursor, TypedInput } from '@/components/vocale/Input';
import IntervalNote from '@/components/vocale/IntervalNote';
import { Button, TextAction } from '@/components/vocale/Primitives';
import { useFocusOn } from './use-focus';
import WordScreen, { DutchPrompt, ItalianPrompt, requiresArticle } from './WordScreen';
import type { SessionFrame } from './WordScreen';

interface ProductionCardProps {
  frame:        SessionFrame;
  word:         Word;
  /** nl_it = toon NL, typ IT (standaard); it_nl = toon IT, typ NL */
  direction:    'nl_it' | 'it_nl';
  typedAnswer:  string;
  onTypeAnswer: (v: string) => void;
  onSubmit:     () => void;
  onSkip:       () => void;
  onEdit:       () => void;
  /** Kleurt het veld kort groen: het antwoord was goed. */
  flash:        boolean;
  /** Wanneer dit woord terugkomt ("+4 wk") plus de kleursterkte. Alleen bij goed. */
  intervalNote: { text: string; tone: number } | null;
}

export default function ProductionCard({
  frame, word, direction, typedAnswer, onTypeAnswer, onSubmit, onSkip, onEdit, flash, intervalNote,
}: ProductionCardProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  useFocusOn(inputRef, word.id + direction);

  const hasInput = typedAnswer.trim().length > 0;
  const toItalian = direction === 'nl_it';

  return (
    <WordScreen
      frame={frame}
      label={`${toItalian ? 'In het Italiaans' : 'In het Nederlands'}${word.partOfSpeech ? `, ${word.partOfSpeech}` : ''}`}
      requirement={toItalian && requiresArticle(word.original) ? 'met lidwoord' : undefined}
      prompt={toItalian ? <DutchPrompt text={formatTranslationsClean(word.translation)} /> : <ItalianPrompt word={word.original} />}
    >
      <form onSubmit={e => { e.preventDefault(); if (hasInput) onSubmit(); else onSkip(); }}>
        {/* Relatief, zodat het briefje op het veld zelf kan liggen. */}
        <div className="relative">
          <TypedInput
            ref={inputRef}
            value={typedAnswer}
            flash={flash}
            lang={toItalian ? 'it' : 'nl'}
            aria-label={toItalian ? 'Je antwoord in het Italiaans' : 'Je antwoord in het Nederlands'}
            placeholder={toItalian ? 'typ het Italiaans' : 'typ het Nederlands'}
            onChange={e => onTypeAnswer(e.target.value)}
          />
          {intervalNote && <IntervalNote text={intervalNote.text} tone={intervalNote.tone} />}
        </div>

        {toItalian && <AccentRow onInsert={char => insertAtCursor(inputRef.current, typedAnswer, char, onTypeAnswer)} />}

        <Button type="submit" className="mt-3" variant={hasInput ? 'primary' : 'quiet'}>
          {hasInput ? 'Controleer' : 'Ik weet het niet'}
        </Button>
      </form>

      <div className="mt-1 text-center">
        <TextAction className="text-ink-weak" onClick={onEdit}>Woord aanpassen</TextAction>
      </div>
    </WordScreen>
  );
}
