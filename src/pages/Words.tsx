import { useMemo, useState } from 'react';
import { ArrowRight, ChevronRight, Plus, Search } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useGrammar } from '@/components/GrammarProvider';
import { useStore } from '@/components/StoreProvider';
import { stopCount } from '@/components/ring/lap-text';
import RingFrame from '@/components/ring/RingFrame';
import StopList from '@/components/ring/StopList';
import { FIELD } from '@/components/vocale/Input';
import { Button, Card, Label, Notice, Screen, ScreenHeader } from '@/components/vocale/Primitives';
import WordList from '@/components/vocale/WordList';
import { ringStop } from '@/lib/ring/stops';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 30;
const BEGIN = 'sign mt-4 flex min-h-[52px] items-center justify-center gap-2 rounded-sign bg-ink px-5 text-[17px] text-sheet transition-colors duration-150 hover:bg-ink/90';

/** Je woorden: de ring, twee andere manieren om te oefenen, en alles op halte. Zoeken gaat door alles heen. */
export default function Words() {
  const navigate = useNavigate();
  const { words, loading } = useStore();
  const { lap, stops, known, quickCount, stumbles } = useGrammar();

  const [query, setQuery]               = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const needle = query.trim().toLowerCase();
  const found = useMemo(() => words
    // Zonder zoekwoord alleen wat nog geen halte heeft; de rest vind je op zijn halte.
    .filter(w => (needle
      ? w.original.toLowerCase().includes(needle) || w.translation.toLowerCase().includes(needle)
      : !stops.some(s => s.key === w.category)))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [words, stops, needle]);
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

  const next = lap && ringStop(lap.next);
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
          {lap && next ? (
            <section aria-label="De ringlijn" className="rounded-sign bg-sheet p-1.5">
              <RingFrame stops={stops.map(s => s.key)} lap={lap}>
                <div className="text-center">
                  <p className="text-sm font-semibold text-ink-weak">Ronde {lap.number}, {stopCount(lap).toLowerCase()}</p>
                  {lap.closed
                    ? <h2 className="sign mt-1 text-2xl leading-tight">De ring is rond</h2>
                    : <h2 lang="it" className="sign mt-1 text-3xl leading-tight">{next.name}</h2>}
                  <p className="mt-1 text-ink-weak">{lap.closed ? 'Morgen begint een nieuwe ronde.' : next.nl}</p>
                  <Link to="/studeren" className={BEGIN}>
                    {lap.closed ? 'Toch door' : lap.today.length > 0 ? 'Nog een halte' : 'Begin'} <ArrowRight className="h-5 w-5" strokeWidth={2.6} aria-hidden />
                  </Link>
                </div>
              </RingFrame>
            </section>
          ) : (
            <Card>
              <Label>Je woorden</Label>
              <p className="mt-1 text-ink-weak">Zodra je woorden een halte hebben, ligt hier de ringlijn. Oefenen kan nu al.</p>
              <Link to="/studeren" className={BEGIN}>Begin <ArrowRight className="h-5 w-5" strokeWidth={2.6} aria-hidden /></Link>
            </Card>
          )}
          <nav aria-label="Anders oefenen" className="divide-y divide-hair rounded-sign bg-sheet">
            <Way to="/snelrit" name="Snelrit" about={quickCount > 0 ? 'Losse woorden van alle haltes, in hoog tempo' : 'Niets dat vandaag moet, vooruit oefenen kan'} />
            {stumbles.length > 0 && (
              <Way to="/struikelwoorden" name="Struikelwoorden" about={`${stumbles.length} ${stumbles.length === 1 ? 'woord dat' : 'woorden die'} vaak misging${stumbles.length === 1 ? '' : 'en'}`} />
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
              {lap && (
                <section aria-label="Haltes">
                  <StopList stops={stops} lap={lap} />
                  <p className="mt-3 text-sm text-ink-weak">
                    Rechts staat hoeveel woorden van die halte je nu naar schatting kent.
                  </p>
                </section>
              )}
              {found.length > 0 && (
                <section className={lap ? 'mt-8' : undefined}>
                  <Label>{lap ? 'Nog zonder halte' : 'Alle woorden'}</Label>
                  {lap && <p className="mt-1 text-sm text-ink-weak">Nieuwe woorden krijgen één keer per week een halte. Oefenen kan al.</p>}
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

/** Een andere manier om te oefenen dan de ring. */
function Way({ to, name, about }: { to: string; name: string; about: string }) {
  return (
    <Link to={to} className="flex min-h-[64px] items-center gap-3 px-4 py-2.5 transition-colors duration-150 hover:bg-press/60">
      <span className="min-w-0 flex-1">
        <span className="sign block text-lg leading-snug">{name}</span>
        <span className="block text-sm leading-snug text-ink-weak">{about}</span>
      </span>
      <ChevronRight className="h-5 w-5 flex-none text-ink-weak" strokeWidth={2.2} aria-hidden />
    </Link>
  );
}
