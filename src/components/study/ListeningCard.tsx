import { useEffect, useRef } from 'react';
import { Volume2 } from 'lucide-react';
import type { Word } from '@/types/word';
import { speak } from '@/lib/speak';
import { AccentRow, insertAtCursor, TypedInput } from '@/components/vocale/Input';
import { Button, TextAction } from '@/components/vocale/Primitives';
import { useFocusOn } from './use-focus';
import WordScreen from './WordScreen';
import type { SessionFrame } from './WordScreen';

interface ListeningCardProps {
  frame:        SessionFrame;
  word:         Word;
  typedAnswer:  string;
  onTypeAnswer: (v: string) => void;
  onSubmit:     () => void;
  onSkip:       () => void;
  onMute:       () => void;
  flash:        boolean;
}

export default function ListeningCard({
  frame, word, typedAnswer, onTypeAnswer, onSubmit, onSkip, onMute, flash,
}: ListeningCardProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  useFocusOn(inputRef, word.id);

  useEffect(() => {
    if (!('speechSynthesis' in window)) return;
    const play = () => speak(word.original);
    if (window.speechSynthesis.getVoices().length > 0) play();
    else window.speechSynthesis.onvoiceschanged = play;
    return () => { window.speechSynthesis.onvoiceschanged = null; };
  }, [word.id, word.original]);

  const hasInput = typedAnswer.trim().length > 0;

  return (
    <WordScreen
      frame={frame}
      label="Nieuw woord. Luister en typ wat je hoort"
      prompt={
        <button
          type="button"
          onClick={() => speak(word.original)}
          onMouseDown={e => e.preventDefault()}
          className="sign mt-2 inline-flex min-h-[60px] items-center gap-3 rounded-sign bg-ink px-6 text-xl text-sheet transition-colors duration-150 hover:bg-ink/90"
        >
          <Volume2 className="h-7 w-7" strokeWidth={2.2} aria-hidden /> Opnieuw afspelen
        </button>
      }
    >
      <form onSubmit={e => { e.preventDefault(); if (hasInput) onSubmit(); else onSkip(); }}>
        <TypedInput
          ref={inputRef}
          value={typedAnswer}
          flash={flash}
          lang="it"
          aria-label="Wat je hoort"
          placeholder="typ het Italiaans"
          onChange={e => onTypeAnswer(e.target.value)}
        />
        <AccentRow onInsert={char => insertAtCursor(inputRef.current, typedAnswer, char, onTypeAnswer)} />
        <Button type="submit" className="mt-3" variant={hasInput ? 'primary' : 'quiet'}>
          {hasInput ? 'Controleer' : 'Ik weet het niet'}
        </Button>
      </form>
      <div className="mt-1 text-center">
        <TextAction className="text-ink-weak" onClick={onMute}>Een half uur niet luisteren</TextAction>
      </div>
    </WordScreen>
  );
}
