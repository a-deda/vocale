import { useMemo, useState } from 'react';
import { ArrowRight, ChevronRight, Plus, Search } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useGrammar } from '@/components/GrammarProvider';
import { useStore } from '@/components/StoreProvider';
import ThemeRing from '@/components/ring/ThemeRing';
import LineBadge from '@/components/tram/LineBadge';
import { SNELRIT, STRUIKEL } from '@/components/tram/lines';
import type { LineStyle } from '@/components/tram/lines';
import { FIELD } from '@/components/vocale/Input';
import { Button, Label, Notice, Screen, ScreenHeader } from '@/components/vocale/Primitives';
import WordList from '@/components/vocale/WordList';
import { shareKnown } from '@/lib/ring/themes';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 30;

/** Je woorden: hoe elk thema ervoor staat, en los oefenen. Zoeken gaat door alles heen. */
export default function Words() {
  const navigate = useNavigate();
  const { words, loading } = useStore();
  const { themes, known, quickCount, stumbles } = useGrammar();

  const [query, setQuery]               = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [picked, setPicked]             = useState<string | null>(null);

  const needle = query.trim().toLowerCase();
  const found = useMemo(() => words
    // Zonder zoekwoord alleen wat nog geen thema heeft; de rest vind je bij zijn thema.
    .filter(w => (needle
      ? w.original.toLowerCase().includes(needle) || w.translation.toLowerCase().includes(needle)
      : !themes.some(t => t.key === w.category)))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [words, themes, needle]);
  const visible = found.slice(0, visibleCount);

  if (loading) {
    return (
      <Screen wide>
        <ScreenHeader title="Woorden" />
        <div className="grid gap-4" aria-busy="true" aria-label="Laden">
          {[140, 120, 320].map(h => <div key={h} className="animate-pulse rounded-sign bg-press" style={{ height: h }} />)}
        </div>
      </Screen>
    );
  }

  if (words.length === 0) {
    return (
      <Screen>
        <ScreenHeader title="Woorden" />
        <Notice title="Nog geen woorden" action={<Button onClick={() => navigate('/toevoegen')}>Woorden toevoegen</Button>}>
          Plak een lijstje, één woord per regel. De vertaling mag de app maken. Woorden uit je opgenomen lessen
          voeg je toe vanuit <Link to="/lessen" className="font-semibold text-ink underline underline-offset-4">Lessen</Link>.
        </Notice>
      </Screen>
    );
  }

  const chosen = themes.find(t => t.key === picked);
  const list = (
    <>
      <WordList className="mt-3" words={visible} />
      {found.length > visible.length && (
        <Button variant="quiet" className="mt-3" onClick={() => setVisibleCount(n => n + PAGE_SIZE)}>
          Meer tonen ({found.length - visible.length})
        </Button>
      )}
    </>
  );

  return (
    <Screen wide>
      <ScreenHeader
        title="Woorden"
        sub={<>Je kent er nu naar schatting <b className="tabular text-ink">{Math.round(known.known)}</b> van de {known.count}.</>}
      />

      {/* Op de telefoon staat zoeken bovenaan en maakt de ring plaats voor wat je vindt: anders ligt dat achter het toetsenbord. */}
      <div className="grid grid-cols-1 gap-x-8 gap-y-4 lg:grid-cols-[400px_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:items-start">
        <div className="flex gap-2 lg:col-start-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-weak" strokeWidth={2.4} aria-hidden />
            <input
              type="search" value={query} aria-label="Zoek een woord" placeholder="zoek een woord"
              onChange={e => { setQuery(e.target.value); setVisibleCount(PAGE_SIZE); }}
              className={cn(FIELD, 'h-[54px] pl-12 text-lg')}
            />
          </div>
          <Link
            to="/toevoegen" aria-label="Woorden toevoegen"
            className="grid h-[54px] w-[54px] flex-none place-items-center rounded-sign bg-sheet transition-colors duration-150 hover:bg-press"
          >
            <Plus className="h-6 w-6" strokeWidth={2.4} aria-hidden />
          </Link>
        </div>

        <div className={cn('grid gap-3 lg:sticky lg:top-10 lg:col-start-1 lg:row-span-2 lg:row-start-1', needle && 'max-lg:hidden')}>
          {themes.length > 0 && (
            <section aria-label="Je woordenschat per thema" className="rounded-sign bg-sheet p-4 sm:p-5">
              <ThemeRing
                parts={themes.map(t => ({ key: t.key, share: shareKnown(t) }))}
                total={known.count ? known.known / known.count : 0}
                picked={picked} onPick={key => setPicked(k => (k === key ? null : key))}
                className="mx-auto w-full max-w-[300px]"
              />
              <p className="mt-3 flex min-h-[44px] items-center justify-center text-center text-ink-weak" aria-live="polite">
                {chosen
                  ? (
                    <Link to={`/thema/${chosen.key}`} className="inline-flex min-h-[44px] items-center gap-1 font-semibold text-ink underline underline-offset-4">
                      <span><span lang="it">{chosen.name}</span>, {Math.round(chosen.known)} van {chosen.count}</span> <ChevronRight className="h-4 w-4" strokeWidth={2.4} aria-hidden />
                    </Link>
                  )
                  : 'Elk vak is een thema. Hoe voller, hoe meer je ervan kent.'}
              </p>
            </section>
          )}
          <nav aria-label="Anders oefenen" className="divide-y divide-hair rounded-sign bg-sheet">
            <Way to="/snelrit" line={SNELRIT} name="Snelrit" about={quickCount > 0 ? 'Losse woorden uit alle thema\'s, in hoog tempo' : 'Niets dat vandaag moet, vooruit oefenen kan'} />
            {stumbles.length > 0 && (
              <Way to="/struikelwoorden" line={STRUIKEL} name="Struikelwoorden" about={`${stumbles.length} ${stumbles.length === 1 ? 'woord dat' : 'woorden die'} vaak misging${stumbles.length === 1 ? '' : 'en'}`} />
            )}
          </nav>
        </div>

        <div className="min-w-0 lg:col-start-2">
          {needle ? (
            <section aria-label="Gevonden woorden">
              <p role="status" className={cn('px-1 text-sm text-ink-weak', found.length === 0 && 'sr-only')}>
                {found.length} {found.length === 1 ? 'woord' : 'woorden'} gevonden
              </p>
              {found.length > 0 ? list : <Notice>Geen woord gevonden met "{query.trim()}".</Notice>}
            </section>
          ) : (
            <>
              {themes.length > 0 && (
                <section aria-label="Thema's">
                  <ul className="divide-y divide-hair rounded-sign bg-sheet">
                    {themes.map(t => (
                      <li key={t.key}>
                        <Link to={`/thema/${t.key}`} className={cn('flex min-h-[64px] items-center gap-4 px-4 py-2.5 transition-colors duration-150 hover:bg-press/60', picked === t.key && 'bg-press/60')}>
                          <span className="min-w-0 flex-1">
                            <span lang="it" className="sign block text-lg leading-snug">{t.name}</span>
                            <span className="block text-sm leading-snug text-ink-weak">{t.nl}</span>
                          </span>
                          <span className="w-[92px] flex-none">
                            <span className="tabular block text-right text-sm leading-tight text-ink-weak"><b className="text-base text-ink">{Math.round(t.known)}</b> van {t.count}</span>
                            <span className="mt-1 block h-2 overflow-hidden rounded-[4px] bg-press" aria-hidden>
                              <span className="block h-full rounded-r-[4px] bg-arancio" style={{ width: `${shareKnown(t) * 100}%` }} />
                            </span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 text-sm text-ink-weak">
                    Rechts staat hoeveel woorden van dat thema je nu naar schatting kent.
                  </p>
                </section>
              )}
              {found.length > 0 && (
                <section className={themes.length > 0 ? 'mt-8' : undefined}>
                  <Label>{themes.length > 0 ? 'Nog zonder thema' : 'Alle woorden'}</Label>
                  {themes.length > 0 && <p className="mt-1 text-sm text-ink-weak">Nieuwe woorden krijgen één keer per week een thema. Oefenen kan al.</p>}
                  {list}
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </Screen>
  );
}

/** Los oefenen, buiten de rit van vandaag om. */
function Way({ to, line, name, about }: { to: string; line: LineStyle; name: string; about: string }) {
  return (
    <Link to={to} className="flex min-h-[64px] items-center gap-3 px-4 py-2.5 transition-colors duration-150 hover:bg-press/60">
      <LineBadge line={line} />
      <span className="min-w-0 flex-1">
        <span className="sign block text-lg leading-snug">{name}</span>
        <span className="block text-sm leading-snug text-ink-weak">{about}</span>
      </span>
      <ChevronRight className="h-5 w-5 flex-none text-ink-weak" strokeWidth={2.2} aria-hidden />
    </Link>
  );
}
