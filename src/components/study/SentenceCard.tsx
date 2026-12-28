import { useRef } from 'react';
import type { Word } from '@/types/word';
import SentenceBoard from '@/components/ring/SentenceBoard';
import { PAROLE } from '@/components/tram/lines';
import { AccentRow, insertAtCursor, TypedInput } from '@/components/vocale/Input';
import IntervalNote from '@/components/vocale/IntervalNote';
import { Button, TextAction } from '@/components/vocale/Primitives';
import { firstLetter, wantsArticle } from '@/lib/ring/judge';
import type { Stage } from '@/lib/ring/ride';
import { surfaceOf } from '@/lib/ring/sentence';
import { useFocusOn } from './use-focus';
import WordScreen from './WordScreen';
import type { SessionFrame } from './WordScreen';

interface SentenceCardProps {
  frame:        SessionFrame;
  word:         Word;
  stage:        Stage;
  typedAnswer:  string;
  onTypeAnswer: (v: string) => void;
  onSubmit:     () => void;
  onSkip:       () => void;
  /** De eerste letter staat erbij. */
  hinted:       boolean;
  onHint:       () => void;
  /** Wat je typte, als dat een ander woord met dezelfde betekenis was. */
  synonym:      string | null;
  flash:        boolean;
  intervalNote: { text: string; tone: number } | null;
}

/** Het gewone oefenen: je eigen woord op de open plek in een zin. */
export default function SentenceCard({
  frame, word, stage, typedAnswer, onTypeAnswer, onSubmit, onSkip, hinted, onHint, synonym, flash, intervalNote,
}: SentenceCardProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  useFocusOn(inputRef, `${stage.sentence.id}|${word.id}`);

  const surface = surfaceOf(stage.sentence, word.id);
  const hasInput = typedAnswer.trim().length > 0;

  return (
    <WordScreen
      frame={frame}
      label="Welk woord hoort hier?"
      requirement={wantsArticle(surface) ? 'met lidwoord' : undefined}
      prompt={<SentenceBoard stage={stage} fill={typedAnswer.trim()} soft={PAROLE.soft} />}
    >
      <form onSubmit={e => { e.preventDefault(); if (hasInput) onSubmit(); else onSkip(); }}>
        {synonym && (
          <p role="status" className="mb-3 rounded-sign bg-giallo/35 px-4 py-3">
            <b lang="it">{synonym}</b> kan ook. We zoeken hier een ander woord uit je lijst, met een <b>{firstLetter(surface)}</b>.
          </p>
        )}
        <div className="relative">
          <TypedInput
            ref={inputRef}
            value={typedAnswer}
            flash={flash}
            lang="it"
            aria-label="Het woord op de open plek"
            placeholder={hinted || synonym ? `begint met ${firstLetter(surface)}` : 'typ het Italiaans'}
            onChange={e => onTypeAnswer(e.target.value)}
          />
          {intervalNote && <IntervalNote text={intervalNote.text} tone={intervalNote.tone} />}
        </div>
        <AccentRow onInsert={char => insertAtCursor(inputRef.current, typedAnswer, char, onTypeAnswer)} />
        <Button type="submit" className="mt-3" variant={hasInput ? 'primary' : 'quiet'}>
          {hasInput ? 'Nakijken' : 'Ik weet het niet'}
        </Button>
      </form>

      <div className="mt-1 text-center">
        {hinted || synonym
          ? <p className="flex min-h-[44px] items-center justify-center text-sm text-ink-weak">Het begint met een&nbsp;<b className="text-ink">{firstLetter(surface)}</b></p>
          : <TextAction className="text-ink-weak" onMouseDown={e => e.preventDefault()} onClick={onHint}>Eerste letter</TextAction>}
      </div>
    </WordScreen>
  );
}
