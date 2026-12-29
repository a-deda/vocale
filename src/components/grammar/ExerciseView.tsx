import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import { reviewText } from '@/lib/ai';
import type { Review } from '@/lib/ai';
import { construction as info } from '@/lib/grammar/constructions';
import { check } from '@/lib/grammar/match';
import type { MatchResult } from '@/lib/grammar/match';
import { shown } from '@/lib/grammar/pattern';
import type { Step } from '@/lib/grammar/player';
import type { Exercise } from '@/lib/grammar/types';
import type { LineStyle } from '@/components/tram/lines';
import { AccentRow, insertAtCursor, SentenceInput, TypedInput } from '@/components/vocale/Input';
import { Button, SessionScreen, TextAction } from '@/components/vocale/Primitives';
import { cn } from '@/lib/utils';
import { GapSentence, SentenceDiff, SpeakButton } from './Sentence';

const TASK: Record<Exercise['kind'], string> = {
  gap: 'Vul in',
  choose: 'Kies de goede vorm',
  order: 'Zet in de goede volgorde',
  transform: 'Schrijf de zin om',
  translate: 'Schrijf in het Italiaans',
};

/** Bij je eigen fouten bouw je geen zin om, je verbetert hem. */
const taskOf = ({ kind, source }: Exercise): string =>
  kind === 'transform' && (source === 'lesson' || source === 'own') ? 'Verbeter de zin' : TASK[kind];

const shuffled = <T,>(items: T[]): T[] => {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

/** De losse woorden, zonder de hoofdletter die het begin verklapt. */
function tilesOf(answer: string): string[] {
  const words = shown(answer).replace(/[.!?,;:]/g, '').split(/\s+/).filter(Boolean);
  if (words[0] && /^\p{Lu}\p{Ll}*('|$)/u.test(words[0])) words[0] = words[0][0].toLowerCase() + words[0].slice(1);
  let mixed = shuffled(words);
  // Toevallig al goed is geen oefening.
  for (let i = 0; i < 5 && mixed.join(' ') === words.join(' '); i++) mixed = shuffled(words);
  return mixed;
}

export interface ExerciseViewProps {
  step: Step;
  line: LineStyle;
  position: number;
  total: number;
  /** Onderdeel van de weekles, of null in een korte les. */
  stageLabel?: string;
  aiReady: boolean;
  onAnswer: (correct: boolean, text: string, responseMs: number) => void;
  onTheory?: () => void;
  onClose: () => void;
}

export default function ExerciseView({
  step, line, position, total, stageLabel, aiReady, onAnswer, onTheory, onClose,
}: ExerciseViewProps) {
  const { exercise, attempt } = step;
  const { kind } = exercise;
  const answerText = useMemo(() => shown(exercise.answer), [exercise.answer]);

  const [text, setText] = useState('');
  const [placed, setPlaced] = useState<number[]>([]);
  const [result, setResult] = useState<(MatchResult & { text: string; ms: number }) | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [review, setReview] = useState<Review | 'busy' | 'failed' | null>(null);

  const options = useMemo(() => shuffled(exercise.options ?? []), [exercise]);
  const tiles = useMemo(() => (kind === 'order' ? tilesOf(exercise.answer) : []), [exercise, kind]);

  const started = useRef(Date.now());
  const fieldRef = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const typed = kind === 'gap' || kind === 'transform' || kind === 'translate';

  useEffect(() => {
    if (!typed) return;
    const timer = setTimeout(() => fieldRef.current?.focus({ preventScroll: true }), 60);
    return () => clearTimeout(timer);
  }, [typed]);

  useEffect(() => {
    if (!result) return;
    // Na het nakijken staat de knop Verder klaar onder Enter.
    const timer = setTimeout(() => nextRef.current?.focus({ preventScroll: true }), 80);
    return () => clearTimeout(timer);
  }, [result]);

  const judge = (input: string) => {
    if (result) return;
    setResult({
      ...(input.trim() ? check(input, exercise.accept, kind === 'gap' ? exercise.prompt.split('___')[1] : undefined) : { verdict: 'wrong' as const, closest: answerText }),
      text: input, ms: Date.now() - started.current,
    });
  };

  const good = !!result && (accepted || result.verdict !== 'wrong');
  const right = result?.closest || answerText;

  const askReview = async () => {
    setReview('busy');
    const made = await reviewText({
      task: kind === 'translate' ? `Vertaal: ${exercise.prompt}` : `${exercise.hint}. Beginzin: ${exercise.prompt}`,
      text: result!.text,
      label: exercise.construction ? info(exercise.construction).label : undefined,
      model: answerText,
    });
    setReview(made ?? 'failed');
    if (made && made.verdict !== 'wrong') setAccepted(true);
  };

  const orderText = placed.map(i => tiles[i]).join(' ');

  // ─── Het bord ────────────────────────────────────────────────────────────
  const board = (
    <>
      {kind === 'gap' || kind === 'choose' ? (
        <p className="italian text-2xl sm:text-[29px] sm:leading-[1.25]">
          {exercise.prompt.includes('___') ? (
            <GapSentence
              prompt={exercise.prompt}
              fill={result ? (good && !accepted ? right : result.text) : text.trim()}
              tone={!result ? 'open' : good ? 'right' : 'wrong'}
            />
          ) : <span lang="it">{exercise.prompt}</span>}
        </p>
      ) : kind === 'transform' ? (
        <p lang="it" className="italian text-2xl sm:text-[29px] sm:leading-[1.25]">{exercise.prompt}</p>
      ) : (
        <p className="text-2xl font-semibold sm:text-[29px] sm:leading-[1.25]">{exercise.prompt}</p>
      )}
      {exercise.hint && (
        <p className={cn('mt-2.5 font-semibold', kind === 'transform' ? 'text-lg' : 'text-base')}>
          {kind === 'gap' ? `(${exercise.hint})` : exercise.hint}
        </p>
      )}
      {exercise.nl && exercise.nl !== exercise.prompt && (
        <p className={cn('mt-2 text-base', line.soft)}>{exercise.nl}</p>
      )}
    </>
  );

  return (
    <SessionScreen
      line={line}
      position={position}
      total={total}
      onClose={onClose}
      label={
        <span className="flex flex-wrap items-baseline justify-between gap-x-3">
          <span>
            {stageLabel && `${stageLabel}. `}
            {attempt > 1 ? `Nog een keer: ${taskOf(exercise).toLowerCase()}` : taskOf(exercise)}
          </span>
          {exercise.origin && <span className="font-medium">{exercise.origin}</span>}
        </span>
      }
      board={board}
    >
      {!result ? (
        <form
          onSubmit={e => { e.preventDefault(); judge(kind === 'order' ? orderText : text); }}
        >
          {kind === 'choose' && (
            <div className="grid gap-2.5" role="group" aria-label="Kies een vorm">
              {options.map(option => (
                <button
                  key={option}
                  type="button"
                  lang="it"
                  onClick={() => { setText(option); judge(option); }}
                  className="italian min-h-[58px] rounded-sign bg-sheet px-5 py-3 text-left text-xl shadow-[inset_0_0_0_2px_oklch(var(--ink)/0.16)] transition-colors duration-150 hover:bg-press active:bg-press"
                >
                  {option}
                </button>
              ))}
            </div>
          )}

          {kind === 'order' && (
            <OrderTiles tiles={tiles} placed={placed} onChange={setPlaced} />
          )}

          {kind === 'gap' && (
            <TypedInput
              ref={fieldRef} value={text} lang="it" aria-label="Wat hoort op de open plek?"
              placeholder="typ wat er mist" onChange={e => setText(e.target.value)}
            />
          )}
          {(kind === 'transform' || kind === 'translate') && (
            <SentenceInput
              ref={fieldRef} value={text} lang="it" aria-label="Je Italiaanse zin"
              placeholder="typ de hele zin" onChange={e => setText(e.target.value)}
              onEnter={() => { if (text.trim()) judge(text); }}
            />
          )}
          {typed && <AccentRow onInsert={char => insertAtCursor(fieldRef.current, text, char, setText)} />}

          {kind !== 'choose' && (
            <Button
              type="submit" className="mt-3"
              disabled={kind === 'order' && placed.length < tiles.length && placed.length > 0}
              variant={(kind === 'order' ? placed.length > 0 : text.trim()) ? 'primary' : 'quiet'}
            >
              {(kind === 'order' ? placed.length > 0 : text.trim()) ? 'Nakijken' : 'Ik weet het niet'}
            </Button>
          )}
          {onTheory && (
            <div className="mt-1 text-center">
              <TextAction onClick={onTheory} className="text-ink-weak">Uitleg nalezen</TextAction>
            </div>
          )}
        </form>
      ) : (
        <div className="rise" role="status">
          <div className={cn('rounded-sign p-4 sm:p-5', good ? 'bg-goed-tint' : 'bg-fout-tint')}>
            <div className="flex items-center gap-3">
              <span className={cn('grid h-9 w-9 flex-none place-items-center rounded-full text-sheet', good ? 'bg-goed' : 'bg-fout')}>
                {good ? <Check className="h-5 w-5" strokeWidth={3.2} aria-hidden /> : <X className="h-5 w-5" strokeWidth={3.2} aria-hidden />}
              </span>
              <p className="sign flex-1 text-xl">{headline(result, accepted)}</p>
              <SpeakButton text={kind === 'gap' || kind === 'choose' ? exercise.prompt.replace('___', right) : right} className="-my-2 -mr-1" />
            </div>

            <div className="mt-3">
              {good && result.verdict === 'correct' ? (
                <p lang="it" className="italian text-xl leading-snug">
                  {kind === 'gap' || kind === 'choose' ? exercise.prompt.replace('___', right) : right}
                </p>
              ) : !result.text.trim() ? (
                <p lang="it" className="italian text-xl leading-snug">{kind === 'gap' ? exercise.prompt.replace('___', right) : right}</p>
              ) : (
                <SentenceDiff said={result.text} right={right} />
              )}
            </div>

            {exercise.why && <p className="mt-3 text-base">{exercise.why}</p>}

            {review && review !== 'busy' && review !== 'failed' && (
              <div className="mt-3 border-t border-ink/15 pt-3">
                <p className="font-semibold">{review.verdict === 'wrong' ? 'Nagekeken: er zit nog een fout in.' : 'Nagekeken: dit kan ook.'}</p>
                {review.points.map((p, i) => (
                  <p key={i} className="mt-1"><b lang="it">{p.better}</b> {p.why}</p>
                ))}
                {review.note && <p className="mt-1">{review.note}</p>}
              </div>
            )}
            {review === 'failed' && <p className="mt-3 text-sm">Nakijken lukte nu niet. Reken het zelf goed als je zeker weet dat het klopt.</p>}
          </div>

          <Button
            ref={nextRef}
            className="mt-3"
            onClick={() => onAnswer(good, result.text, result.ms)}
          >
            Verder
          </Button>

          {!good && result.text.trim() && kind !== 'choose' && (
            <div className="mt-1 flex flex-wrap justify-center gap-x-6">
              {aiReady && kind !== 'gap' && kind !== 'order' && (review === null || review === 'busy') && (
                <TextAction disabled={review === 'busy'} onClick={() => void askReview()}>
                  {review === 'busy' ? 'Wordt nagekeken' : 'Kan mijn zin ook?'}
                </TextAction>
              )}
              <TextAction onClick={() => setAccepted(true)}>Toch goed rekenen</TextAction>
            </div>
          )}
        </div>
      )}
    </SessionScreen>
  );
}

function headline(result: MatchResult, accepted: boolean): string {
  if (accepted) return 'Goed gerekend';
  if (result.verdict === 'correct') return 'Goed';
  if (result.verdict === 'wrong') return 'Nog niet';
  return result.note === 'accent' ? 'Goed, let op het accent' : 'Goed, met een tikfout';
}

/** Tikken om te plaatsen, nog eens tikken om terug te leggen. */
function OrderTiles({ tiles, placed, onChange }: {
  tiles: string[];
  placed: number[];
  onChange: (next: number[]) => void;
}) {
  const tile = 'italian min-h-[46px] rounded-key px-3.5 text-lg transition-colors duration-150';
  return (
    <div>
      <div
        className="flex min-h-[116px] flex-wrap content-start gap-2 rounded-sign bg-sheet p-3 shadow-[inset_0_0_0_2px_oklch(var(--ink)/0.28)]"
        aria-label="Je zin"
        role="group"
      >
        {placed.length === 0 && <span className="px-1 py-2.5 text-ink-weak">Tik de woorden aan, op volgorde</span>}
        {placed.map((t, i) => (
          <button
            key={t} type="button" lang="it"
            aria-label={`${tiles[t]}, terugleggen`}
            onClick={() => onChange(placed.filter((_, j) => j !== i))}
            className={cn(tile, 'bg-ink text-sheet hover:bg-ink/85')}
          >
            {tiles[t]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Losse woorden">
        {tiles.map((word, i) => {
          const used = placed.includes(i);
          return (
            <button
              key={i} type="button" lang="it"
              disabled={used}
              onClick={() => onChange([...placed, i])}
              className={cn(tile, used ? 'bg-press text-transparent' : 'bg-sheet shadow-[inset_0_0_0_2px_oklch(var(--ink)/0.16)] hover:bg-press')}
            >
              {word}
            </button>
          );
        })}
      </div>
      {placed.length > 1 && (
        <button
          type="button" onClick={() => onChange([])}
          className="mt-1 inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-ink-weak hover:text-ink"
        >
          <RotateCcw className="h-4 w-4" strokeWidth={2.4} aria-hidden /> Opnieuw leggen
        </button>
      )}
    </div>
  );
}
