import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useGrammar } from '@/components/GrammarProvider';
import LineBadge from '@/components/tram/LineBadge';
import { grammarLine, lineOfConstruction } from '@/components/tram/lines';
import NetMap, { StationMark } from '@/components/tram/NetMap';
import { Label, Screen, ScreenHeader } from '@/components/vocale/Primitives';
import { construction, CONSTRUCTIONS, constructionsOnLine, LINES } from '@/lib/grammar/constructions';
import type { ConstructionId } from '@/lib/grammar/constructions';
import { progressText } from '@/lib/grammar/progress-text';
import { progressOf } from '@/lib/grammar/schedule';
import type { Progress } from '@/lib/grammar/schedule';
import { cn } from '@/lib/utils';

const LEGEND: [Progress, string][] = [
  ['nieuw', 'nieuw'], ['onderweg', 'onderweg'], ['terug', 'nu herhalen'], ['zeker', 'zeker'],
];

/** De netkaart: twintig constructies op vijf lijnen, en welke nu het meest oplevert. */
export default function Grammar() {
  const { states, today, ranking, ready, lap, stops } = useGrammar();
  const progress = Object.fromEntries(
    CONSTRUCTIONS.map(c => [c.id, progressOf(states[c.id], today)]),
  ) as Record<ConstructionId, Progress>;
  const seen = CONSTRUCTIONS.filter(c => progress[c.id] !== 'nieuw').length;

  return (
    <Screen wide>
      <ScreenHeader
        title="Grammatica"
        sub={seen === 0 ? 'Twintig haltes, nog geen enkele bezocht' : `${seen} van de ${CONSTRUCTIONS.length} haltes bezocht`}
      />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start lg:gap-10">
        <div className="grid gap-6 lg:sticky lg:top-10">
          <div className="rounded-sign bg-sheet p-3 sm:p-5">
            <NetMap states={progress} ring={lap && { stops: stops.map(s => s.key), lap }} />
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 px-1 text-sm text-ink-weak">
              {LEGEND.map(([state, label]) => (
                <li key={state} className="flex items-center gap-1.5">
                  <svg viewBox="-9 -9 18 18" className="h-[18px] w-[18px]" aria-hidden><StationMark state={state} /></svg>{label}
                </li>
              ))}
            </ul>
            {lap && (
              <p className="mt-2 px-1 text-sm text-ink-weak">
                De oranje ring eromheen zijn <Link to="/woorden" className="font-semibold text-ink underline underline-offset-4">je woorden</Link>.
              </p>
            )}
          </div>

          {ready && (
            <section>
              <Label>Levert nu het meest op</Label>
              <ul className="mt-2 divide-y divide-hair rounded-sign bg-sheet">
                {ranking.slice(0, 3).map(r => (
                  <li key={r.id}>
                    <Link to={`/grammatica/${r.id}`} className="flex min-h-[64px] items-center gap-3 px-4 py-2.5 transition-colors duration-150 hover:bg-press/60">
                      <LineBadge line={lineOfConstruction(r.id)} />
                      <span className="min-w-0 flex-1">
                        <span lang="it" className="sign block leading-tight">{construction(r.id).label}</span>
                        <span className="block text-sm text-ink-weak">{r.reason}</span>
                      </span>
                      <ChevronRight className="h-5 w-5 flex-none text-ink-weak" strokeWidth={2.4} aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="grid gap-8">
          {LINES.map(line => {
            const style = grammarLine(line.id);
            const stops = constructionsOnLine(line.id);
            return (
              <section key={line.id} aria-labelledby={`lijn-${line.id}`}>
                <div className="flex items-center gap-3">
                  <LineBadge line={style} size="lg" />
                  <div>
                    <h2 id={`lijn-${line.id}`} lang="it" className="sign text-xl leading-tight">{line.label}</h2>
                    <p className="text-sm text-ink-weak">{line.nl}</p>
                  </div>
                </div>
                <ol className="relative mt-1">
                  {stops.map((c, i) => (
                    <li key={c.id} className="relative">
                      {/* De lijn begint in het teken hierboven en stopt bij de laatste halte. */}
                      <span aria-hidden className={cn('absolute left-[18px] w-2', style.bg, i === 0 ? '-top-2' : 'top-0', i === stops.length - 1 ? 'bottom-1/2' : 'bottom-0')} />
                      <Link
                        to={`/grammatica/${c.id}`}
                        className="relative flex min-h-[64px] items-center gap-3 rounded-sign py-2 pr-2 transition-colors duration-150 hover:bg-ink/5"
                      >
                        <span className="grid w-11 flex-none place-items-center">
                          <svg viewBox="-9 -9 18 18" className="h-6 w-6" aria-hidden><StationMark state={progress[c.id]} /></svg>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span lang="it" className="block font-semibold leading-snug">{c.label}</span>
                          <span className="block text-sm leading-snug text-ink-weak">{c.nl}</span>
                        </span>
                        <span className={cn('max-w-[84px] flex-none text-right text-sm leading-tight', progress[c.id] === 'terug' ? 'font-bold' : 'text-ink-weak')}>
                          {progressText(states[c.id], today)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ol>
              </section>
            );
          })}
        </div>
      </div>
    </Screen>
  );
}
