import type { StateCounts } from '@/lib/vocabulary';
import LessonReport from '@/components/grammar/LessonReport';
import { PAROLE } from '@/components/tram/lines';
import StateBar from '@/components/vocale/StateBar';
import { ItalianText } from '@/components/vocale/Primitives';

export interface SessionTally {
  words:      number;
  /** In één keer goed, zonder herkansing. */
  firstTry:   number;
  anchored:   string[];
  almost:     number;
  minutes:    number;
}

/** Einde van een woordles: de stempel, wat het opleverde, en hoe je woordenschat er nu bij staat. */
export default function SessionEnd({
  tally, counts, lapsedBefore, dueTomorrow, aheadCount, onWorkAhead,
}: {
  tally:        SessionTally;
  counts:       StateCounts;
  lapsedBefore: number;
  dueTomorrow:  number;
  aheadCount:   number;
  onWorkAhead:  () => void;
}) {
  const share = tally.words > 0 ? Math.round((tally.firstTry / tally.words) * 100) : 0;
  return (
    <LessonReport
      line={PAROLE}
      title="Halte gehaald"
      sub={`Parole, ${tally.words} ${tally.words === 1 ? 'woord' : 'woorden'}`}
      facts={[
        { label: 'In één keer goed', value: `${tally.firstTry} van ${tally.words} (${share}%)` },
        ...(tally.anchored.length > 0 ? [{ label: 'Vast geworden', value: String(tally.anchored.length) }] : []),
        { label: 'Tijd', value: `${tally.minutes} min` },
        { label: 'Morgen', value: dueTomorrow > 0 ? `${dueTomorrow} ${dueTomorrow === 1 ? 'woord' : 'woorden'}` : 'niets te herhalen' },
      ]}
      extra={aheadCount > 0 && (
        <button type="button" onClick={onWorkAhead} className="sign min-h-[48px] text-base underline decoration-[1.5px] underline-offset-4">
          Nog een ronde ({aheadCount})
        </button>
      )}
    >
      {tally.anchored.length > 0 && (
        <section className="mt-8">
          <h2 className="sign text-lg">Vast geworden</h2>
          <ItalianText className="mt-1 block text-lg">{tally.anchored.join(', ')}</ItalianText>
        </section>
      )}
      <section className="mt-8">
        <h2 className="sign mb-3 text-lg">Je woordenschat nu</h2>
        <StateBar counts={counts} />
        {lapsedBefore > counts.lapsed && (
          <p className="mt-2 text-sm text-ink-weak">Wankel was {lapsedBefore}, nu {counts.lapsed}.</p>
        )}
      </section>
    </LessonReport>
  );
}
