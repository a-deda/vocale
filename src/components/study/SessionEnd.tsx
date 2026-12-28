import { useGrammar } from '@/components/GrammarProvider';
import LessonReport from '@/components/grammar/LessonReport';
import { stopCount } from '@/components/ring/lap-text';
import RingFrame from '@/components/ring/RingFrame';
import { PAROLE } from '@/components/tram/lines';
import { ItalianText } from '@/components/vocale/Primitives';
import type { RideKind } from '@/lib/ring/legs';
import { ringStop } from '@/lib/ring/stops';
import { formatTranslationsClean, stripAnnotations } from '@/lib/translation-utils';
import { useStore } from '@/components/StoreProvider';

export interface SessionTally {
  words:      number;
  /** In één keer goed, zonder herkansing. */
  firstTry:   number;
  anchored:   string[];
  almost:     number;
  /** Id's van de woorden die niet meteen goed waren. */
  missed:     string[];
  minutes:    number;
}

const MISSED_SHOWN = 8;
const ANCHORED_SHOWN = 12;

/** Einde van een rit: de stempel, wat het opleverde, en waar de tram nu staat. */
export default function SessionEnd({ tally, kind, stopKey, wordId, onNextStop }: {
  tally:      SessionTally;
  kind:       RideKind;
  stopKey:    string | null;
  /** Bij het oefenen van één woord. */
  wordId?:    string;
  onNextStop: () => void;
}) {
  const { words } = useStore();
  const { lap, stops } = useGrammar();
  const stop = ringStop(stopKey);
  const next = lap && ringStop(lap.next);
  const share = tally.words > 0 ? Math.round((tally.firstTry / tally.words) * 100) : 0;
  const word = kind === 'woord' ? words.find(w => w.id === wordId) : undefined;
  const title = {
    ring: lap?.closed ? `Ronde ${lap.number} is rond` : stop ? `Halte ${stop.name} gehaald` : 'Halte gehaald',
    snel: 'Snelrit gereden',
    struikel: 'Struikelwoorden geoefend',
    woord: word ? `Geoefend: ${stripAnnotations(word.original)}` : 'Geoefend',
  }[kind];
  const missed = tally.missed.flatMap(id => words.find(w => w.id === id) ?? []);

  return (
    <LessonReport
      line={PAROLE}
      title={title}
      sub={`${tally.words} ${tally.words === 1 ? 'woord' : 'woorden'} in ${tally.minutes} ${tally.minutes === 1 ? 'minuut' : 'minuten'}`}
      facts={[
        { label: 'In één keer goed', value: `${tally.firstTry} van ${tally.words} (${share}%)` },
        ...(tally.anchored.length > 0 ? [{ label: 'Vast geworden', value: String(tally.anchored.length) }] : []),
      ]}
      extra={next && (
        <button type="button" onClick={onNextStop} className="sign min-h-[48px] text-base underline decoration-[1.5px] underline-offset-4">
          {lap!.closed ? 'Begin aan de volgende ronde' : <>Nog een halte: <span lang="it">{next.name}</span></>}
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
      {kind === 'ring' && lap && next && (
        <section className="mt-8 rounded-sign bg-sheet p-2" aria-label="De ring">
          <RingFrame stops={stops.map(s => s.key)} lap={lap} className="min-h-[240px]">
            <div className="text-center">
              <p className="text-sm font-semibold text-ink-weak">Ronde {lap.number}</p>
              <p className="sign mt-0.5 text-2xl leading-tight">{stopCount(lap, true)}</p>
              <p className="mt-2 text-ink-weak">
                {lap.closed ? 'Morgen begint een nieuwe ronde.' : <>Hierna <span lang="it" className="font-semibold text-ink">{next.name}</span></>}
              </p>
            </div>
          </RingFrame>
        </section>
      )}
    </LessonReport>
  );
}
