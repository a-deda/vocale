import { ArrowRight, Check, Plus } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useGrammar } from '@/components/GrammarProvider';
import { useStore } from '@/components/StoreProvider';
import { SentenceDiff } from '@/components/grammar/Sentence';
import LineBadge from '@/components/tram/LineBadge';
import { lineOfConstruction } from '@/components/tram/lines';
import { BackHeader, Button, Label, Notice, Screen } from '@/components/vocale/Primitives';
import { dateRelative } from '@/lib/dates';
import { construction } from '@/lib/grammar/constructions';
import type { ConstructionId } from '@/lib/grammar/constructions';
import { isClear } from '@/lib/grammar/lessons';
import { useBack } from '@/lib/use-back';
import { useLessonProgress } from '@/lib/grammar/use-lesson-progress';

/** Eén opgenomen les: wat er misging, wat je ontweek, en de woorden. */
export default function LessonDetail() {
  const { lessonId } = useParams();
  const navigate = useNavigate();
  const back = useBack('/lessen');
  const { words } = useStore();
  const { lessons, lessonState, today } = useGrammar();
  const progress = useLessonProgress();
  const lesson = lessons.find(l => l.id === lessonId);

  if (!lesson) {
    return (
      <Screen>
        <BackHeader onBack={back} label="Lessen" />
        {lessonState === 'loading'
          ? <div className="h-[320px] animate-pulse rounded-sign bg-press" aria-busy="true" aria-label="Laden" />
          : <Notice title="Deze les is er niet meer" action={<Button onClick={() => navigate('/lessen')}>Alle lessen</Button>} />}
      </Screen>
    );
  }

  const state = progress(lesson);
  const known = new Set(words.map(w => w.original.toLowerCase().trim()));
  const errors = lesson.errors.filter(isClear);
  const unclear = lesson.errors.length - errors.length;
  const missing = lesson.words.filter(w => !known.has(w.it.toLowerCase()));

  const addWords = () => navigate('/toevoegen', {
    // Een streepje in het woord zelf zou het toevoegscherm als scheiding lezen.
    state: { prefill: missing.map(w => `${w.it} - ${w.nl}`).join('\n') },
  });

  return (
    <Screen wide>
      <BackHeader
        onBack={back} label="Lessen"
        title={<span className="inline-block first-letter:uppercase">{dateRelative(lesson.date, today)}</span>}
        sub={[lesson.topic, lesson.minutes && `${lesson.minutes} min`].filter(Boolean).join(', ')}
      />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-10">
        <div className="grid min-w-0 gap-8">
          {lesson.summary && <p className="max-w-[62ch] text-lg">{lesson.summary}</p>}

          {state.total > 0 && (
            <Link
              to={`/lessen/${encodeURIComponent(lesson.id)}/oefenen`}
              className="sign flex min-h-[56px] items-center justify-center gap-2 rounded-sign bg-tramgroen px-5 text-lg text-sheet transition-colors duration-150 hover:bg-tramgroen/90 lg:hidden"
            >
              Oefen deze les <ArrowRight className="h-5 w-5" strokeWidth={2.6} aria-hidden />
            </Link>
          )}

          {lesson.errors.length > 0 && (
            <section>
              <Label>Wat er misging</Label>
              {errors.length > 0 && (
                <ul className="mt-2 divide-y divide-hair rounded-sign bg-sheet px-4">
                  {errors.map(e => (
                    <li key={e.key} className="py-4">
                      <SentenceDiff label="Je zei" said={e.said} right={e.correct} />
                      {e.nl && <p className="mt-1">{e.nl}</p>}
                      {e.explanation && <p className="mt-2 text-sm text-ink-weak">{e.explanation}</p>}
                      <Tags construction={e.construction} fixed={state.isFixed(e.key)} />
                    </li>
                  ))}
                </ul>
              )}
              {unclear > 0 && (
                <p className="mt-2 max-w-[62ch] text-sm text-ink-weak">
                  {unclear === 1 ? 'Eén fout staat' : `${unclear} fouten staan`} hier niet bij: daar was het transcript te rommelig voor.
                  Kies in Aiuto bij deze les Opnieuw analyseren, dan komen ze leesbaar terug.
                </p>
              )}
            </section>
          )}

          {lesson.avoided.length > 0 && (
            <section>
              <Label>Wat je ontweek</Label>
              <p className="mt-0.5 text-sm text-ink-weak">Hier koos je een omweg. Juist deze vormen gebruik je te weinig.</p>
              <ul className="mt-2 divide-y divide-hair rounded-sign bg-sheet px-4">
                {lesson.avoided.map(a => (
                  <li key={a.key} className="py-4">
                    {a.moment && <p lang="it" className="text-ink-weak">{a.moment}</p>}
                    <p lang="it" className="italian text-lg">{a.couldSay}</p>
                    {a.nl && <p className="mt-0.5">{a.nl}</p>}
                    <Tags construction={a.construction} fixed={state.isFixed(a.key)} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="grid min-w-0 gap-8">
          {state.total > 0 && (
            <div className="hidden lg:block">
              <Link
                to={`/lessen/${encodeURIComponent(lesson.id)}/oefenen`}
                className="sign flex min-h-[56px] items-center justify-center gap-2 rounded-sign bg-tramgroen px-5 text-lg text-sheet transition-colors duration-150 hover:bg-tramgroen/90"
              >
                Oefen deze les <ArrowRight className="h-5 w-5" strokeWidth={2.6} aria-hidden />
              </Link>
              <p className="mt-2 text-sm text-ink-weak">{state.fixed} van {state.total} zit vast.</p>
            </div>
          )}

          {lesson.focus.length > 0 && (
            <section>
              <Label>Waar je op kunt letten</Label>
              <ul className="mt-2 grid gap-4">
                {lesson.focus.map(f => (
                  <li key={f.title}>
                    <p className="font-semibold">{f.title}</p>
                    <p className="text-ink-weak">{f.how}</p>
                    {f.example && <p lang="it" className="italian mt-0.5">{f.example}</p>}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {lesson.usedWell.length > 0 && (
            <section>
              <Label>Ging goed</Label>
              <ul className="mt-2 grid gap-3">
                {lesson.usedWell.map((u, i) => (
                  <li key={i} className="flex gap-2.5">
                    <Check className="mt-1 h-[18px] w-[18px] flex-none text-goed" strokeWidth={3} aria-hidden />
                    <span><span lang="it" className="block font-semibold">{construction(u.construction).label}</span>
                      {u.example && <span lang="it" className="text-ink-weak">{u.example}</span>}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {lesson.words.length > 0 && (
            <section>
              <Label>Woorden uit deze les</Label>
              <ul className="mt-2 divide-y divide-hair rounded-sign bg-sheet px-4">
                {lesson.words.map(w => (
                  <li key={w.it} className="flex items-baseline justify-between gap-3 py-2.5">
                    <span className="min-w-0">
                      <span lang="it" className="italian block">{w.it}</span>
                      <span className="text-sm text-ink-weak">{w.nl}</span>
                    </span>
                    {known.has(w.it.toLowerCase()) && <span className="flex-none text-sm text-ink-weak">in je bank</span>}
                  </li>
                ))}
              </ul>
              {missing.length > 0 && (
                <Button variant="secondary" className="mt-3" onClick={addWords}>
                  <Plus className="h-5 w-5" strokeWidth={2.6} aria-hidden />
                  {missing.length} {missing.length === 1 ? 'woord' : 'woorden'} naar je bank
                </Button>
              )}
            </section>
          )}
        </div>
      </div>
    </Screen>
  );
}

function Tags({ construction: id, fixed }: { construction: ConstructionId | null; fixed: boolean }) {
  if (!id && !fixed) return null;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-4">
      {id && (
        <Link to={`/grammatica/${id}`} className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold underline-offset-4 hover:underline">
          <LineBadge line={lineOfConstruction(id)} size="sm" /> <span lang="it">{construction(id).label}</span>
        </Link>
      )}
      {fixed && (
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
          <Check className="h-4 w-4 text-goed" strokeWidth={3.2} aria-hidden /> zit vast
        </span>
      )}
    </div>
  );
}
