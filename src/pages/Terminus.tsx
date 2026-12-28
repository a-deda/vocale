import { useMemo } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useGrammar } from '@/components/GrammarProvider';
import { useStore } from '@/components/StoreProvider';
import LineBadge from '@/components/tram/LineBadge';
import { lineOfConstruction } from '@/components/tram/lines';
import { BackHeader, Label, Screen } from '@/components/vocale/Primitives';
import { WEEKDAYS_NL, weekStart } from '@/lib/dates';
import { construction } from '@/lib/grammar/constructions';
import { readDeep } from '@/lib/grammar/resume';
import { useBack } from '@/lib/use-back';
import { cn } from '@/lib/utils';

const STAGES: [string, string, ('les' | 'zinnen')?][] = [
  ['Uitleg', 'Hoe het werkt en waar je op moet letten'],
  ['Vorm', 'De goede vorm kiezen en invullen'],
  ['Gebruik', 'Zinnen bouwen en ombouwen'],
  ['Vertalen', 'Van Nederlands naar Italiaans'],
  ['Uit je les', 'Wat je toen zei, nu goed', 'les'],
  ['Door elkaar', 'Zelf kiezen welke vorm je nodig hebt'],
  ['Je woorden', 'Zinnen van de haltes van deze week', 'zinnen'],
  ['Zelf schrijven', 'Een paar zinnen over jezelf'],
];

/** Het eindpunt van de week: waar de weekles over gaat, wat erin zit, en een ander onderwerp kiezen. */
export default function Terminus() {
  const back = useBack('/');
  const { userId } = useStore();
  const { route, weeks, ranking, choose, openSentences, sentences, today } = useGrammar();
  const { terminus } = route;
  const topic = construction(terminus.construction);

  const saved = useMemo(
    () => (userId ? readDeep(userId, weekStart(today), terminus.construction) : null),
    [userId, today, terminus.construction],
  );
  const stages = STAGES.filter(([, , needs]) => (needs === 'les' ? openSentences > 0 : needs === 'zinnen' ? sentences.length > 0 : true));

  return (
    <Screen wide>
      <BackHeader onBack={back} />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-10">
        <section className="rubber on-dark rounded-sign p-5 text-sheet sm:p-7">
          <p className="font-semibold text-sheet/85">Weekles, het eindpunt van deze week</p>
          <h1 lang="it" className="sign mt-1.5 text-3xl sm:text-4xl">{topic.label}</h1>
          <p className="mt-2 text-lg text-sheet/90">{topic.nl}. {terminus.reason && `${terminus.reason}.`}</p>

          <ol className="mt-6" aria-label="Wat erin zit">
            {stages.map(([title, text], i) => {
              const done = saved ? saved.plan.stages.findIndex(s => s.title === title) < saved.stage : false;
              return (
                <li key={title} className="relative flex gap-4 pb-4 last:pb-0">
                  {i < stages.length - 1 && <span aria-hidden className="absolute bottom-0 left-[11px] top-3 w-[4px] bg-sheet/35" />}
                  <span aria-hidden className={cn('relative mt-0.5 grid h-[26px] w-[26px] flex-none place-items-center rounded-full border-[4px] border-sheet', done ? 'bg-sheet text-ink' : 'bg-ink')}>
                    {done && <Check className="h-4 w-4" strokeWidth={3.6} />}
                  </span>
                  <span className="min-w-0">
                    <span className="sign block text-lg leading-tight">{title}{done && <span className="sr-only">, gedaan</span>}</span>
                    <span className="block text-sm text-sheet/85">{text}</span>
                  </span>
                </li>
              );
            })}
          </ol>

          <Link
            to="/capolinea/les"
            className="sign mt-6 flex min-h-[56px] items-center justify-center gap-2 rounded-sign bg-sheet px-5 text-lg text-ink transition-colors duration-150 hover:bg-sheet/90"
          >
            {saved ? 'Verder waar je was' : terminus.done ? 'Nog een keer doen' : 'Begin de weekles'}
            <ArrowRight className="h-5 w-5" strokeWidth={2.6} aria-hidden />
          </Link>
          <p className="mt-3 text-sm text-sheet/85">
            Reken op een kwartier tot een half uur. Tussendoor stoppen kan, je gaat later deze week verder waar je was.
          </p>
        </section>

        <div className="grid gap-6">
          <section>
            <Label>Weekreeks</Label>
            <p className="mt-1">
              {weeks.weeks > 0
                ? <><b>{weeks.weeks} {weeks.weeks === 1 ? 'week' : 'weken'} op rij.</b> {weeks.doneThisWeek ? 'Deze week is binnen.' : `Voor ${WEEKDAYS_NL[6]}avond doen, dan loopt hij door.`}</>
                : 'Doe deze week een weekles en je weekreeks begint.'}
            </p>
            <p className="mt-1 text-sm text-ink-weak">Een gemiste weekles kost je geen dagen op je dagreeks.</p>
          </section>

          {!terminus.done && (
            <section>
              <Label>Liever iets anders?</Label>
              <ul className="mt-2 divide-y divide-hair rounded-sign bg-sheet">
                {ranking.filter(r => r.id !== terminus.construction).slice(0, 4).map(r => (
                  <li key={r.id}>
                    <button
                      type="button" onClick={() => { choose('week', r.id); window.scrollTo(0, 0); }}
                      className="flex min-h-[64px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors duration-150 hover:bg-press/60"
                    >
                      <LineBadge line={lineOfConstruction(r.id)} />
                      <span className="min-w-0 flex-1">
                        <span lang="it" className="sign block leading-tight">{construction(r.id).label}</span>
                        <span className="block text-sm text-ink-weak">{r.reason}</span>
                      </span>
                      <span className="flex-none text-sm font-semibold underline underline-offset-4">kies</span>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-sm text-ink-weak">
                Alle twintig onderwerpen staan bij <Link to="/grammatica" className="font-semibold text-ink underline underline-offset-4">Grammatica</Link>.
                {saved && ' Kies je iets anders, dan begint de les opnieuw.'}
              </p>
            </section>
          )}
        </div>
      </div>
    </Screen>
  );
}
