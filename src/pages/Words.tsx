import { useMemo, useState } from 'react';
import { ArrowRight, Plus, Search } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useGrammar } from '@/components/GrammarProvider';
import { useStore } from '@/components/StoreProvider';
import { stopCount } from '@/components/ring/lap-text';
import RingFrame from '@/components/ring/RingFrame';
import StopList from '@/components/ring/StopList';
import CorrectionEditor from '@/components/study/CorrectionEditor';
import { FIELD } from '@/components/vocale/Input';
import {
  BackHeader, Button, Card, Label, Notice, Screen, ScreenHeader,
} from '@/components/vocale/Primitives';
import StateBar, { STATE_FILL, STATE_LABEL } from '@/components/vocale/StateBar';
import Tabs from '@/components/vocale/Tabs';
import WordList from '@/components/vocale/WordList';
import { strongestState, wordState } from '@/lib/fsrs';
import type { WordState } from '@/lib/fsrs';
import { ringStop } from '@/lib/ring/stops';
import { cn } from '@/lib/utils';
import { countStates } from '@/lib/vocabulary';

const PAGE_SIZE = 30;
const FILTERS: (WordState | 'all')[] = ['all', 'lapsed', 'active', 'anchored', 'new'];
const BEGIN = 'sign mt-4 flex min-h-[52px] items-center justify-center gap-2 rounded-sign bg-ink px-5 text-[17px] text-sheet transition-colors duration-150 hover:bg-ink/90';
const TABS = [{ id: 'haltes', label: 'Haltes' }, { id: 'lijst', label: 'Alle woorden' }] as const;

/** Je woorden: de ring met zijn haltes, hoe ze ervoor staan, en de hele lijst. */
export default function Words() {
  const navigate = useNavigate();
  const { words, fsrsStates, updateWord, loading } = useStore();
  const { today, lap, stops, known } = useGrammar();

  const [tab, setTab]                   = useState<typeof TABS[number]['id']>('haltes');
  const [query, setQuery]               = useState('');
  const [filter, setFilter]             = useState<WordState | 'all'>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [editingId, setEditingId]       = useState<string | null>(null);

  const counts = useMemo(() => countStates(words, fsrsStates, today), [words, fsrsStates, today]);

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const all = words.map(word => {
      const states = fsrsStates[word.id] ?? {};
      const times = Object.values(states).map(s => (s?.lastReviewedAt ? new Date(s.lastReviewedAt).getTime() : 0));
      return {
        word, state: wordState(states, today) as WordState,
        stability: strongestState(states)?.stability ?? null,
        seen: Math.max(0, ...times),
      };
    });
    return all
      .filter(r => filter === 'all' || r.state === filter)
      .filter(r => !needle || r.word.original.toLowerCase().includes(needle) || r.word.translation.toLowerCase().includes(needle))
      .sort((a, b) => {
        // Bij wankel en actief staat vooraan wat het eerst verdwijnt.
        if (filter === 'lapsed' || filter === 'active') return (a.stability ?? 0) - (b.stability ?? 0);
        return b.seen - a.seen || b.word.createdAt.localeCompare(a.word.createdAt);
      });
  }, [words, fsrsStates, query, filter, today]);

  const visible = rows.slice(0, visibleCount);
  const editing = editingId ? words.find(w => w.id === editingId) : undefined;

  if (editing) {
    return (
      <Screen>
        <BackHeader onBack={() => setEditingId(null)} title="Woord aanpassen" label="Woorden" />
        <CorrectionEditor
          word={editing} input="" typedDutch={false} showUseMyAnswer={false}
          onCancel={() => setEditingId(null)}
          onSave={(original, translation) => {
            if (original && translation) void updateWord(editing.id, { original, translation });
            setEditingId(null);
          }}
        />
      </Screen>
    );
  }

  const next = lap && ringStop(lap.next);
  const addLink = (
    <Link
      to="/toevoegen"
      className="sign flex min-h-[54px] items-center justify-center gap-2 rounded-sign bg-sheet px-5 text-[17px] transition-colors duration-150 hover:bg-press"
    >
      <Plus className="h-5 w-5" strokeWidth={2.6} aria-hidden /> Woorden toevoegen
    </Link>
  );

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

  return (
    <Screen wide>
      <ScreenHeader title="Woorden" sub={`${words.length} ${words.length === 1 ? 'woord' : 'woorden'} in je bank`} />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[400px_minmax(0,1fr)] lg:items-start lg:gap-8">
        <div className="grid gap-5 lg:sticky lg:top-10">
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

          <Card>
            <Label>Hoe ze ervoor staan</Label>
            <p className="mb-4 mt-1 text-ink-weak">
              Naar schatting ken je er nu <b className="tabular text-ink">{Math.round(known.known)}</b> van de {known.count}.
            </p>
            <StateBar counts={counts} />
          </Card>
          {addLink}
        </div>

        <div className="min-w-0">
          {lap && <Tabs label="Woorden" className="mb-4" tabs={TABS} value={tab} onChange={id => setTab(id)} panel="woordenlijst" />}
          {lap && tab === 'haltes' ? (
            <section id="woordenlijst" role="tabpanel" aria-labelledby="tab-haltes">
              <StopList stops={stops} lap={lap} />
              <p className="mt-3 text-sm text-ink-weak">
                Rechts staat hoeveel woorden van die halte je nu naar schatting kent.
              </p>
            </section>
          ) : (
            <section id="woordenlijst" {...(lap ? { role: 'tabpanel', 'aria-labelledby': 'tab-lijst' } : { 'aria-label': 'Woordenbank' })}>
              <div className="relative">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-weak" strokeWidth={2.4} aria-hidden />
                <input
                  type="search" value={query} aria-label="Zoek een woord" placeholder="zoek een woord"
                  onChange={e => { setQuery(e.target.value); setVisibleCount(PAGE_SIZE); }}
                  className={cn(FIELD, 'h-[54px] pl-12 text-lg')}
                />
              </div>
              <div className="no-bar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Toon">
                {FILTERS.map(f => {
                  const count = f === 'all' ? counts.total : counts[f];
                  return (
                    <button
                      key={f} type="button" aria-pressed={filter === f}
                      onClick={() => { setFilter(f); setVisibleCount(PAGE_SIZE); }}
                      className={cn(
                        'flex min-h-[44px] flex-none items-center gap-2 rounded-key px-3.5 text-sm font-semibold transition-colors duration-150',
                        filter === f ? 'bg-ink text-sheet' : 'bg-sheet hover:bg-press',
                      )}
                    >
                      {f !== 'all' && <span className={cn('h-2.5 w-2.5 rounded-[3px]', STATE_FILL[f], filter === f && f === 'anchored' && 'ring-2 ring-sheet')} aria-hidden />}
                      {f === 'all' ? 'alles' : STATE_LABEL[f]} <span className="tabular font-medium opacity-80">{count}</span>
                    </button>
                  );
                })}
              </div>

              {visible.length > 0 ? (
                <WordList className="mt-3" rows={visible} onPick={setEditingId} />
              ) : (
                <Notice className="mt-3">
                  {query.trim() ? `Geen woord gevonden met "${query.trim()}".` : `Geen woorden die ${STATE_LABEL[filter as WordState]} zijn.`}
                </Notice>
              )}

              <p className="mt-3 text-sm text-ink-weak">
                Het aantal dagen is hoe lang je een woord naar schatting onthoudt. Tik op een woord om het te wijzigen.
              </p>
              {rows.length > visible.length && (
                <Button variant="quiet" className="mt-3" onClick={() => setVisibleCount(n => n + PAGE_SIZE)}>
                  Meer tonen ({rows.length - visible.length})
                </Button>
              )}
            </section>
          )}
        </div>
      </div>
    </Screen>
  );
}
