import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useGrammar } from '@/components/GrammarProvider';
import MeterRow from '@/components/stats/MeterRow';
import { EmptyNote, StatBlock } from '@/components/stats/StatBlock';
import { BackHeader, Screen } from '@/components/vocale/Primitives';
import { dateShort } from '@/lib/dates';
import { construction } from '@/lib/grammar/constructions';
import { ASPECTS, HELD, rangeText, stepIndex, STEPS, topicsAt } from '@/lib/level';
import type { Step } from '@/lib/level';
import { useBack } from '@/lib/use-back';
import { useLevel } from '@/lib/use-level';
import { cn } from '@/lib/utils';

/** De plus-treden staan er als streepje tussen; anders past de schaal niet op een telefoon. */
const MAIN = STEPS.filter(s => !s.endsWith('+'));

/** De schaal van A1 tot C2, met jouw bereik ingekleurd. */
function Scale({ from, to }: { from: Step; to: Step }) {
  const [low, high] = [stepIndex(from), stepIndex(to)];
  return (
    <ol className="mt-5 flex gap-[3px]" aria-label={`Schaal van A1 tot C2, jij staat op ${rangeText({ from, to })}`}>
      {STEPS.map((s, i) => (
        <li key={s} className={MAIN.includes(s) ? 'flex-[2]' : 'flex-1'}>
          <span className={cn('block h-5', i >= low && i <= high ? 'bg-ink' : 'bg-press', i === 0 && 'rounded-l-[4px]', i === STEPS.length - 1 && 'rounded-r-[4px]')} />
          <span className={cn('tabular mt-1.5 block text-center text-sm', i >= low && i <= high ? 'font-bold' : 'text-ink-weak')}>
            {MAIN.includes(s) ? s : <span aria-hidden>+</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Waar je ongeveer staat, waar dat op rust, en wat het volgende niveau vraagt. */
export default function Level() {
  const back = useBack('/cijfers');
  const { lessons, known } = useGrammar();
  const { rows, grammar, spoken, range } = useLevel();
  const latest = lessons.find(l => l.level);
  const detail = latest?.level;
  const measured = rows.some(r => r.asked > 0);
  // Bovenaan telt het midden van je laatste lessen, hieronder staat alleen de laatste.
  const spokenNote = latest && detail && (
    `Uit je les van ${dateShort(latest.date)}${detail.overall === spoken ? '.' : `: die les ${detail.overall}, over je laatste lessen samen ${spoken}.`}`
  );

  return (
    <Screen wide>
      <BackHeader onBack={back} title="Je niveau" sub="Een schatting uit je lessen en je antwoorden, geen examen." />

      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <section aria-label="Schatting" className="rounded-sign bg-sheet p-4 sm:p-5 lg:col-span-2">
          {range
            ? (
              <>
                <p className="roll text-[64px] leading-[0.9]">{rangeText(range)}</p>
                <Scale {...range} />
                {range.from !== range.to && spoken && grammar && (
                  <p className="mt-4 text-ink-weak">
                    {stepIndex(spoken) > stepIndex(grammar.step)
                      ? 'In je lessen spreek je beter dan je op de grammaticavragen scoort.'
                      : 'Je grammatica is verder dan wat je in je lessen laat horen.'}
                  </p>
                )}
                {!(spoken && grammar) && (
                  <p className="mt-4 text-ink-weak">Dit rust nog op één meting: {spoken ? 'je lessen' : 'je grammatica'}.</p>
                )}
              </>
            )
            : <EmptyNote title="Nog niet genoeg om iets te zeggen." body="Doe hieronder de meting van twintig vragen. Je spreekvaardigheid volgt uit je volgende les." />}
          <Link to="/les/livello" className="sign mt-5 flex min-h-[54px] items-center justify-center gap-2 rounded-sign bg-ink px-5 text-[17px] text-sheet transition-colors duration-150 hover:bg-ink/90 sm:max-w-[340px]">
            Meet het nu, 20 vragen <ArrowRight className="h-5 w-5" strokeWidth={2.6} aria-hidden />
          </Link>
        </section>

        <StatBlock label="Spreken" note={spokenNote}>
          {detail
            ? (
              <>
                <ul className="-mt-2 divide-y divide-hair">
                  {detail.aspects.map(a => (
                    <li key={a.id} className="flex items-start gap-3 py-2.5">
                      <span className="min-w-0 flex-1">
                        <b className="block leading-snug">{ASPECTS.find(x => x.id === a.id)!.label}</b>
                        {a.evidence && <span className="block text-sm text-ink-weak">{a.evidence}</span>}
                      </span>
                      <span className="roll flex-none text-xl">{a.level}</span>
                    </li>
                  ))}
                </ul>
                {detail.next && <p className="mt-3"><b>Voor de volgende stap:</b> {detail.next}</p>}
              </>
            )
            : <EmptyNote title="Komt bij je volgende les." body="Aiuto legt het gesprek dan langs de niveaubeschrijvingen: woordenschat, correctheid, vlotheid, het gesprek voeren en samenhang." />}
        </StatBlock>

        <StatBlock label="Grammatica" note={`Een niveau zit erin vanaf ${Math.round(HELD * 100)}% goed. Alleen getypte antwoorden op vragen die je niet pas nog zag tellen mee.`}>
          {measured
            ? (
              <div className="grid gap-4">
                {rows.map(r => (
                  <div key={r.level}>
                    <MeterRow
                      label={<b className="text-ink">{r.level}</b>} labelWidth={30} valueWidth={72}
                      share={r.share ?? 0} value={r.share === null ? 'te weinig' : `${Math.round(r.share * 100)}%`} fill="bg-blu"
                    />
                    <p className="ml-[42px] mt-1 text-sm text-ink-weak">
                      {r.topics} van de {topicsAt(r.level)} onderwerpen gemeten.
                      {r.weak.length > 0 && <> Zwak: {r.weak.slice(0, 2).map((id, i) => (
                        <span key={id}>{i > 0 && ', '}<Link to={`/grammatica/${id}`} lang="it" className="font-semibold text-ink underline underline-offset-4">{construction(id).label}</Link></span>
                      ))}.</>}
                    </p>
                  </div>
                ))}
                {!grammar && <p className="text-ink-weak">Dit is nog te weinig voor een niveau. De meting hierboven stelt bij elk onderwerp één vraag en vult de gaten.</p>}
                {grammar?.more && <p className="text-ink-weak">Dit is een ondergrens: hoger is nog niet gemeten{grammar.step === 'B2' ? ', en boven B2 heeft deze app geen vragen' : ''}.</p>}
              </div>
            )
            : <EmptyNote title="Nog niet gemeten." body="Eén vraag over elk van de twintig onderwerpen is genoeg voor een eerste schatting." />}
        </StatBlock>

        <StatBlock label="Woorden">
          <p>
            Van je eigen lijst ken je er nu naar schatting <b className="tabular">{Math.round(known.known)}</b> van de {known.count}. Daar hangt geen
            niveau aan: de lijst laat zien wat je hier leerde, niet wat je al kende.
          </p>
        </StatBlock>
      </div>
    </Screen>
  );
}
