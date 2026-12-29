import { useEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import type { Word } from '@/types/word';
import { TypedInput } from '@/components/vocale/Input';
import { Button, ItalianText, TextAction } from '@/components/vocale/Primitives';
import type { GapNote } from '@/lib/ring/judge';
import { formatTranslationsClean, stripAnnotations } from '@/lib/translation-utils';
import { cn } from '@/lib/utils';
import AnswerDiff from './AnswerDiff';
import { useFocusOn } from './use-focus';
import WordScreen, { DutchPrompt, requiresArticle } from './WordScreen';
import type { SessionFrame } from './WordScreen';

/** Een woord dat net goed ging. */
export interface Passed {
  original: string;
  /** Eerst stond er een ander lidwoord. */
  slipped: boolean;
  /** Zoveel achter elkaar meteen goed. */
  run: number;
}

/** Het antwoord ligt open. Lezen en door: het woord komt later in de rit terug, en dan uit je hoofd. */
export interface Revealed {
  input: string;
  result: 'correct' | 'almost' | 'wrong';
  note?: GapNote;
}

/** Vanaf hier is het een reeks die je wilt zien. */
const RUN_SHOWN = 5;
/** Een Enter of tik zo vlak na het wisselen was nog voor het vorige scherm bedoeld. */
const LATE_ENTER_MS = 600;

/**
 * De snelrit. Geen knop en geen pauze: zodra het hele woord er staat, komt het
 * volgende. Het vorige woord blijft er klein onder staan, met de juiste
 * accenten. Alleen als je het niet weet, stopt de tram even: je leest het
 * antwoord en rijdt met Enter of een tik door. Overtypen hoeft niet, want dat is
 * naschrijven en geen herinneren.
 */
export default function QuickCard({
  frame, card, word, value, onType, onSubmit, onSkip, passed, revealed, onContinue, onMarkCorrect, onEdit,
}: {
  frame: SessionFrame;
  /** Verspringt bij elke kaart, ook als hetzelfde woord terugkomt. */
  card: number;
  word: Word;
  value: string;
  onType: (value: string) => void;
  onSubmit: () => void;
  onSkip: () => void;
  passed: Passed | null;
  revealed: Revealed | null;
  onContinue: () => void;
  onMarkCorrect: () => void;
  onEdit: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  useFocusOn(inputRef, `${card}|${word.id}`);

  const shownAt = useRef(0);
  const open = revealed !== null;
  useEffect(() => { shownAt.current = Date.now(); }, [card, open]);

  const answer = stripAnnotations(word.original);
  const hasInput = value.trim().length > 0;

  return (
    <WordScreen
      frame={frame}
      label={`In het Italiaans${word.partOfSpeech ? `, ${word.partOfSpeech}` : ''}`}
      requirement={requiresArticle(word.original) ? 'met lidwoord' : undefined}
      prompt={<DutchPrompt text={formatTranslationsClean(word.translation)} />}
    >
      {revealed && (
        <div role="status" className={cn('mb-3 rounded-sign p-4', { correct: 'bg-goed-tint', almost: 'bg-giallo/35', wrong: 'bg-fout-tint' }[revealed.result])}>
          <h2 className="text-sm font-semibold">
            {revealed.result === 'wrong' ? 'Nog niet, dit is het'
              : revealed.result === 'correct' ? 'Aangepast, nu goed gerekend'
                : revealed.note === 'article' ? 'Bijna, let op het lidwoord' : 'Bijna'}
          </h2>
          <ItalianText className="mt-0.5 block break-words text-2xl">{answer}</ItalianText>
          {revealed.input && (
            <p className="mt-1.5 text-ink-weak">
              Jij schreef <AnswerDiff input={revealed.input} correct={answer} result={revealed.result === 'wrong' ? 'wrong' : 'almost'} />
            </p>
          )}
        </div>
      )}

      <form
        onSubmit={e => {
          e.preventDefault();
          if (revealed) {
            // Dubbel getikt op "Ik weet het niet": dan had je het antwoord nog niet gezien.
            if (Date.now() - shownAt.current >= LATE_ENTER_MS) onContinue();
          }
          else if (hasInput) onSubmit();
          else onSkip();
        }}
      >
        {/* Bij een open antwoord is er niets te typen. Het veld gaat uit beeld maar houdt de
            focus, anders klapt het toetsenbord dicht en werkt Enter niet meer. */}
        <div className={cn(revealed && 'peer sr-only')}>
          <TypedInput
            ref={inputRef}
            value={value}
            lang="it"
            aria-label={revealed ? 'Enter voor het volgende woord' : 'Je antwoord in het Italiaans'}
            placeholder="typ het hele woord"
            onChange={e => onType(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && !hasInput && (e.repeat || Date.now() - shownAt.current < LATE_ENTER_MS)) e.preventDefault();
            }}
          />
        </div>
        {!revealed && (
          <p aria-live="polite" className="flex min-h-[40px] items-center gap-2 px-1 text-sm">
            {passed ? (
              <>
                <Check className={cn('h-4 w-4 flex-none', passed.slipped ? 'text-ink-weak' : 'text-goed')} strokeWidth={3.4} aria-hidden />
                <span className="min-w-0 flex-1 break-words">
                  <ItalianText className="text-base">{stripAnnotations(passed.original)}</ItalianText>
                  {passed.slipped && <span className="text-ink-weak">, let op het lidwoord</span>}
                </span>
                {passed.run >= RUN_SHOWN && <span className="tabular flex-none font-semibold">{passed.run} op rij</span>}
              </>
            ) : <span className="text-ink-weak">Is het goed, dan komt vanzelf het volgende woord.</span>}
          </p>
        )}
        <Button
          type="submit"
          className={revealed ? 'peer-focus-within:outline peer-focus-within:outline-[3px] peer-focus-within:outline-offset-2 peer-focus-within:outline-blu' : 'mt-1'}
          variant={revealed || hasInput ? 'primary' : 'quiet'}
          // De focus blijft in het veld, anders klapt het toetsenbord dicht.
          onMouseDown={e => e.preventDefault()}
        >
          {revealed ? 'Verder' : hasInput ? 'Nakijken' : 'Ik weet het niet'}
        </Button>
      </form>

      {revealed && (
        <div className="mt-1 flex flex-wrap justify-center gap-x-6">
          {revealed.input && revealed.result !== 'correct' && <TextAction onMouseDown={e => e.preventDefault()} onClick={onMarkCorrect}>Toch goed rekenen</TextAction>}
          <TextAction onClick={onEdit}>Woord aanpassen</TextAction>
        </div>
      )}
    </WordScreen>
  );
}
