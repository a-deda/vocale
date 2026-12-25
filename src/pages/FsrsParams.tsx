import {
  ANCHOR_DAYS, DESIRED_RETENTION, LAPSED_RETRIEVABILITY, MAX_INTERVAL_DAYS,
  SPEED_SWING, THINK_FAST_MS, THINK_NEUTRAL_MS, THINK_SLOW_MS, W,
} from '@/lib/fsrs';
import { BackHeader, Label, Screen } from '@/components/vocale/Primitives';
import { useBack } from '@/lib/use-back';

/**
 * De parameters waarmee het algoritme rekent, uitgeschreven. Het algoritme is
 * zichtbaar, niet verborgen, maar de gewichten zijn geijkt en dus niet te wijzigen.
 */
export default function FsrsParams() {
  const back = useBack('/menu');
  return (
    <Screen>
      <BackHeader onBack={back} title="Hoe de planning rekent" />
      <div className="grid gap-8">
        <p className="max-w-[62ch]">
          Vocale plant met FSRS-5. Voor elk woord en elke constructie schat het hoe lang je het nog weet, en het laat iets
          terugkomen op de dag dat je kans om het te weten naar {Math.round(DESIRED_RETENTION * 100)}% zakt.
        </p>

        <section>
          <Label>Drempels</Label>
          <dl className="mt-2 divide-y divide-hair rounded-sign bg-sheet px-4">
            <Line label="Gewenste kans dat je het weet">{Math.round(DESIRED_RETENTION * 100)}%</Line>
            <Line label="Wankel onder">{Math.round(LAPSED_RETRIEVABILITY * 100)}%</Line>
            <Line label="Vast vanaf">{ANCHOR_DAYS} dagen</Line>
            <Line label="Langste tussenpoos">{MAX_INTERVAL_DAYS} dagen</Line>
          </dl>
        </section>

        <section>
          <Label>Denktijd</Label>
          <p className="mt-0.5 max-w-[62ch] text-ink-weak">
            De tijd tot je eerste toets, tikken telt niet mee. Snel weten schuift de beoordeling iets omhoog, lang zoeken iets
            omlaag. Bij de eerste beurt op een woord telt hij niet.
          </p>
          <dl className="mt-3 divide-y divide-hair rounded-sign bg-sheet px-4">
            <Line label="Moeiteloos tot">{THINK_FAST_MS / 1000} s</Line>
            <Line label="Neutraal vanaf">{THINK_NEUTRAL_MS / 1000} s</Line>
            <Line label="Met moeite vanaf">{THINK_SLOW_MS / 1000} s</Line>
            <Line label="Grootste verschuiving">± {String(SPEED_SWING).replace('.', ',')}</Line>
          </dl>
        </section>

        <section>
          <Label>Gewichten</Label>
          <p className="mt-0.5 max-w-[62ch] text-ink-weak">
            De standaardwaarden van FSRS-5. Ze worden nog niet op jouw eigen antwoorden bijgesteld.
          </p>
          <dl className="tabular mt-3 grid grid-cols-2 gap-x-6 rounded-sign bg-sheet px-4 py-2 text-sm min-[380px]:grid-cols-3">
            {W.map((weight, i) => (
              <div key={i} className="flex justify-between py-1.5">
                <dt className="text-ink-weak">w{i}</dt>
                <dd className="font-semibold">{String(weight).replace('.', ',')}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </Screen>
  );
}

function Line({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3">
      <dt>{label}</dt>
      <dd className="tabular flex-none font-semibold">{children}</dd>
    </div>
  );
}
