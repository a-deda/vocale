import { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import type { Word } from '@/types/word';
import SentenceBoard from '@/components/ring/SentenceBoard';
import { PAROLE } from '@/components/tram/lines';
import type { GapNote } from '@/lib/ring/judge';
import type { Stage } from '@/lib/ring/ride';
import { plain, surfaceOf } from '@/lib/ring/sentence';
import { formatTranslationsClean, stripAnnotations } from '@/lib/translation-utils';
import { formatSeconds } from '@/lib/vocabulary';
import { SpeakButton } from '@/components/grammar/Sentence';
import { Button, ItalianText, TextAction } from '@/components/vocale/Primitives';
import { cn } from '@/lib/utils';
import AnswerDiff from './AnswerDiff';
import CorrectionEditor from './CorrectionEditor';
import WordScreen, { DutchPrompt, ItalianPrompt } from './WordScreen';
import type { SessionFrame } from './WordScreen';

type CorrectableMode = 'mc' | 'typed_nl_it' | 'typed_it_nl' | 'listen_type';

interface FeedbackCardProps {
  frame:       SessionFrame;
  word:        Word;
  /** Wat je typte of koos; leeg bij overslaan. */
  input:       string;
  mode:        CorrectableMode;
  result:      'correct' | 'almost' | 'wrong';
  /** Tijd van kaart tot bevestiging; null bij overslaan en bij meerkeuze. */
  responseMs:  number | null;
  /** Het interval in dagen dat deze beoordeling oplevert. */
  intervalDays: number;
  corrected:   boolean;
  /** De zin waarin het woord gevraagd werd. */
  stage?:      Stage;
  /** Wat er in die zin niet klopte aan je antwoord. */
  note?:       GapNote;
  /** Deze zin nooit meer tonen en het woord los vragen. */
  onRetire?:   () => void;
  onSave:      (original: string, translation: string) => void;
  onMarkCorrect: () => void;
  onContinue:  () => void;
}

export default function FeedbackCard({
  frame, word, input, mode, result, responseMs, intervalDays,
  corrected, stage, note, onRetire, onSave, onMarkCorrect, onContinue,
}: FeedbackCardProps) {
  const [editing, setEditing] = useState(false);
  const continueRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (editing) return;
    const timer = setTimeout(() => continueRef.current?.focus({ preventScroll: true }), 300);
    return () => clearTimeout(timer);
  }, [editing]);

  // Bij IT→NL en bij meerkeuze gaf je het Nederlands; dan is dat wat je terugziet.
  const dutchAnswer = mode === 'typed_it_nl' || mode === 'mc';
  const inSentence = stage && !dutchAnswer ? stage : null;
  const correct = mode === 'typed_it_nl'
    ? formatTranslationsClean(word.translation)
    : inSentence ? surfaceOf(inSentence.sentence, word.id) : stripAnnotations(word.original);
  const prompt = inSentence
    ? <SentenceBoard stage={inSentence} fill={correct} settled soft={PAROLE.soft} />
    : dutchAnswer
    ? <ItalianPrompt word={word.original} />
    : <DutchPrompt text={formatTranslationsClean(word.translation)} />;

  if (editing) {
    return (
      <WordScreen frame={frame} label="Woord aanpassen" prompt={prompt}>
        <CorrectionEditor
          word={word}
          input={input}
          typedDutch={mode === 'typed_it_nl'}
          showUseMyAnswer={mode !== 'mc' && !inSentence && input.trim().length > 0}
          onCancel={() => setEditing(false)}
          onSave={(original, translation) => {
            onSave(original, translation);
            setEditing(false);
          }}
        />
      </WordScreen>
    );
  }

  const good = result === 'correct';
  const wrong = result === 'wrong';

  return (
    <WordScreen frame={frame} label="Nagekeken" prompt={prompt}>
      <div className="rise" role="status">
        <div className={cn('rounded-sign p-4 sm:p-5', good ? 'bg-goed-tint' : wrong ? 'bg-fout-tint' : 'bg-giallo/35')}>
          <div className="flex items-center gap-3">
            <span className={cn('grid h-9 w-9 flex-none place-items-center rounded-full', good ? 'bg-goed text-sheet' : wrong ? 'bg-fout text-sheet' : 'bg-ink text-giallo')}>
              {wrong ? <X className="h-5 w-5" strokeWidth={3.2} aria-hidden /> : <Check className="h-5 w-5" strokeWidth={3.2} aria-hidden />}
            </span>
            <h2 className="sign flex-1 text-xl">{verdict(result, input, correct, corrected, note)}</h2>
            <SpeakButton text={inSentence ? plain(inSentence.sentence.it) : stripAnnotations(word.original)} className="-my-2 -mr-1" />
          </div>

          <dl className="mt-3 grid gap-2.5">
            <div>
              <dt className="text-sm text-ink-weak">{mode === 'mc' ? 'Jij koos' : 'Jij schreef'}</dt>
              <dd className="text-xl font-medium">
                {input
                  ? mode === 'mc' ? input : <AnswerDiff input={input} correct={correct} result={wrong ? 'wrong' : 'almost'} />
                  : <span className="text-ink-weak">niets</span>}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-ink-weak">Goed is</dt>
              <dd className="text-2xl">
                {mode === 'mc' ? <span className="sign">{formatTranslationsClean(word.translation)}</span>
                  : dutchAnswer ? <span className="sign">{correct}</span>
                    : <ItalianText>{correct}</ItalianText>}
              </dd>
            </div>
          </dl>

          {inSentence && (
            <p className="mt-3 border-t border-ink/15 pt-3">
              <ItalianText>{stripAnnotations(word.original)}</ItalianText>
              <span className="text-ink-weak">, {formatTranslationsClean(word.translation)}</span>
            </p>
          )}
          {!inSentence && word.exampleSentence && <p lang="it" className="mt-3 border-t border-ink/15 pt-3 text-lg">{word.exampleSentence}</p>}
          <p className="tabular mt-3 text-sm text-ink-weak">
            {consequence(result, responseMs, intervalDays)}
            {/* Na een correctie is de beoordeling opnieuw gemaakt; dat moet je kunnen zien. */}
            {corrected && ' Het woord aangepast en opnieuw nagekeken.'}
          </p>
        </div>

        <Button ref={continueRef} className="mt-3" onClick={onContinue}>Verder</Button>
        <div className="mt-1 flex flex-wrap justify-center gap-x-6">
          {!good && input.trim().length > 0 && <TextAction onClick={onMarkCorrect}>Toch goed rekenen</TextAction>}
          <TextAction onClick={() => setEditing(true)}>Woord aanpassen</TextAction>
          {inSentence && onRetire && <TextAction onClick={onRetire}>Zin klopt niet</TextAction>}
        </div>
      </div>
    </WordScreen>
  );
}

function verdict(
  result: 'correct' | 'almost' | 'wrong',
  input: string,
  correct: string,
  corrected: boolean,
  note?: GapNote,
): string {
  if (corrected && result === 'correct') return 'Aangepast, nu goed gerekend';
  if (result === 'correct') return 'Goed gerekend';
  if (result === 'wrong')   return 'Nog niet';
  if (note === 'form')      return 'Goed woord, andere vorm';
  if (note === 'article')   return 'Bijna, het lidwoord hoort erbij';
  return accentsOnly(input, correct) ? 'Bijna, je mist het accent' : 'Bijna';
}

function consequence(
  result: 'correct' | 'almost' | 'wrong',
  responseMs: number | null,
  intervalDays: number,
): string {
  const time = responseMs !== null ? ` Je deed er ${formatSeconds(responseMs)} over.` : '';
  if (result === 'wrong') return `Komt straks in deze les terug.${time}`;
  return `Blijft naar schatting ${intervalDays} ${intervalDays === 1 ? 'dag' : 'dagen'} hangen.${time}`;
}

const stripDiacritics = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function accentsOnly(input: string, correct: string): boolean {
  if (!input) return false;
  return input.toLowerCase() !== correct.toLowerCase()
    && stripDiacritics(input) === stripDiacritics(correct);
}
