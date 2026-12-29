import LessonReport from '@/components/grammar/LessonReport';
import { LEZIONE, PAROLE, SNELRIT, STRUIKEL } from '@/components/tram/lines';
import type { LineStyle } from '@/components/tram/lines';
import { ItalianText } from '@/components/vocale/Primitives';
import type { RideKind } from '@/lib/ring/legs';
import { ringStop } from '@/lib/ring/stops';
import { formatTranslationsClean, stripAnnotations } from '@/lib/translation-utils';
import { useStore } from '@/components/StoreProvider';
import { RIDE_DONE } from './leg-text';

export interface SessionTally {
  words:      number;
  /** In één keer goed, zonder herkansing. */
  firstTry:   number;
  anchored:   string[];
  almost:     number;
  /** Id's van de woorden die niet meteen goed waren. */
  missed:     string[];
  /** Oefeningen tussen de woorden door, en hoeveel daarvan in één keer goed. */
  exercises:  number;
  exercisesRight: number;
  minutes:    number;
}

/** "12 woorden en 4 oefeningen" */
export const doneText = ({ words, exercises }: Pick<SessionTally, 'words' | 'exercises'>): string => [
  words > 0 && `${words} ${words === 1 ? 'woord' : 'woorden'}`,
  exercises > 0 && `${exercises} ${exercises === 1 ? 'oefening' : 'oefeningen'}`,
].filter(Boolean).join(' en ');

const outOf = (right: number, all: number) => `${right} van ${all} (${Math.round((right / all) * 100)}%)`;

/** Hetzelfde teken als op de tegel waarmee je vertrok. */
const RIDE_LINE: Partial<Record<RideKind, LineStyle>> = { les: LEZIONE, snel: SNELRIT, struikel: STRUIKEL };

const MISSED_SHOWN = 8;
const ANCHORED_SHOWN = 12;

/** Einde van een rit: de stempel, en wat het opleverde. */
export default function SessionEnd({ tally, kind, theme, wordId, onAnother }: {
  tally:      SessionTally;
  kind:       RideKind;
  /** Bij een rit over één thema. */
  theme?:     string;
  /** Bij het oefenen van één woord. */
  wordId?:    string;
  onAnother:  () => void;
}) {
  const { words } = useStore();
  const word = kind === 'woord' ? words.find(w => w.id === wordId) : undefined;
  const title = kind === 'thema' ? `${ringStop(theme)?.name ?? 'Thema'} geoefend`
    : kind === 'woord' ? (word ? `Geoefend: ${stripAnnotations(word.original)}` : 'Geoefend')
      : RIDE_DONE[kind];
  const missed = tally.missed.flatMap(id => words.find(w => w.id === id) ?? []);

  return (
    <LessonReport
      line={RIDE_LINE[kind] ?? PAROLE}
      title={title}
      sub={`${doneText(tally)} in ${tally.minutes} ${tally.minutes === 1 ? 'minuut' : 'minuten'}`}
      facts={[
        ...(tally.words > 0 ? [{ label: tally.exercises > 0 ? 'Woorden meteen goed' : 'In één keer goed', value: outOf(tally.firstTry, tally.words) }] : []),
        ...(tally.exercises > 0 ? [{ label: 'Oefeningen meteen goed', value: outOf(tally.exercisesRight, tally.exercises) }] : []),
        ...(tally.anchored.length > 0 ? [{ label: 'Vast geworden', value: String(tally.anchored.length) }] : []),
      ]}
      ride={kind === 'dag'}
      extra={kind === 'dag' && (
        <button type="button" onClick={onAnother} className="sign min-h-[48px] text-base underline decoration-[1.5px] underline-offset-4">
          Nog een rit
        </button>
      )}
    >
      {missed.length > 0 && (
        <section className="mt-8">
          <h2 className="sign text-lg">Komt eerder terug</h2>
          <ul className="mt-2 divide-y divide-hair rounded-sign bg-sheet px-4">
            {missed.slice(0, MISSED_SHOWN).map(w => (
              <li key={w.id} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2.5">
                <ItalianText className="break-words text-lg">{stripAnnotations(w.original)}</ItalianText>
                <span className="break-words text-sm text-ink-weak">{formatTranslationsClean(w.translation)}</span>
              </li>
            ))}
          </ul>
          {missed.length > MISSED_SHOWN && <p className="mt-2 text-sm text-ink-weak">En nog {missed.length - MISSED_SHOWN}.</p>}
        </section>
      )}
      {tally.anchored.length > 0 && (
        <section className="mt-8">
          <h2 className="sign text-lg">Vast geworden</h2>
          <p className="mt-1 text-lg">
            <ItalianText>{tally.anchored.slice(0, ANCHORED_SHOWN).join(', ')}</ItalianText>
            {tally.anchored.length > ANCHORED_SHOWN && <span className="text-ink-weak"> en nog {tally.anchored.length - ANCHORED_SHOWN}</span>}
          </p>
        </section>
      )}
    </LessonReport>
  );
}
