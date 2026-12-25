import { useMemo, useState } from 'react';
import { ArrowRight, Plus, Search } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useGrammar } from '@/components/GrammarProvider';
import { useStore } from '@/components/StoreProvider';
import CorrectionEditor from '@/components/study/CorrectionEditor';
import LineBadge from '@/components/tram/LineBadge';
import { PAROLE } from '@/components/tram/lines';
import DayPanel from '@/components/vocale/DayPanel';
import DecayChart from '@/components/vocale/DecayChart';
import { FIELD } from '@/components/vocale/Input';
import {
  BackHeader, Button, Card, ItalianText, Label, Notice, Screen, ScreenHeader,
} from '@/components/vocale/Primitives';
import StateBar, { STATE_FILL, STATE_LABEL } from '@/components/vocale/StateBar';
import { buildSession, strongestState, wordState } from '@/lib/fsrs';
import type { WordState } from '@/lib/fsrs';
import { formatTranslationsClean, stripAnnotations } from '@/lib/translation-utils';
import { cn } from '@/lib/utils';
import { buildOverview } from '@/lib/vocabulary';

const PAGE_SIZE = 30;
const FILTERS: (WordState | 'all')[] = ['all', 'lapsed', 'active', 'anchored', 'new'];

/** Alles over je woorden: wat er terugkomt, hoe ze ervoor staan, en de hele lijst. */
export default function Words() {
  const navigate = useNavigate();
  const { words, stats, sessions, fsrsStates, reviewLogs, updateWord, loading } = useStore();
  const { today } = useGrammar();

  const [query, setQuery]               = useState('');
  const [filter, setFilter]             = useState<WordState | 'all'>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [editingId, setEditingId]       = useState<string | null>(null);
  const [openDay, setOpenDay]           = useState<number | null>(null);

  const overview = useMemo(
    () => buildOverview(words, fsrsStates, sessions, reviewLogs, today),
    [words, fsrsStates, sessions, reviewLogs, today],
  );
  const queued = useMemo(
    () => buildSession(Object.fromEntries(words.map(w => [w.id, fsrsStates[w.id] ?? {}])), today, stats.dailyGoal).length,
    [words, fsrsStates, today, stats.dailyGoal],
  );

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

  const waiting = overview.dueToday + overview.backlog;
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

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-8">
        <div className="grid gap-5 lg:order-2">
          <section className={cn('rounded-sign p-4 sm:p-5', PAROLE.panel)}>
            <div className="flex items-center gap-3">
              <LineBadge line={PAROLE} size="lg" invert />
              <h2 className="sign text-2xl leading-tight">
                {waiting > 0 ? `${waiting} ${waiting === 1 ? 'woord' : 'woorden'} aan de beurt` : 'Niets te herhalen'}
              </h2>
            </div>
            <p className={cn('mt-2.5', PAROLE.soft)}>
              {overview.backlog > 0 && overview.backlog < waiting && `${overview.backlog} van eerder. `}
              {waiting > stats.dailyGoal
                ? `Een les is ${stats.dailyGoal} woorden, dus je bent bij in ${Math.ceil(waiting / stats.dailyGoal)} lessen.`
                : waiting > 0
                  ? 'Dat past in één les.'
                  : overview.dueTomorrow > 0
                    ? `Morgen ${overview.dueTomorrow === 1 ? 'komt er 1' : `komen er ${overview.dueTomorrow}`} terug.`
                    : 'Goed moment voor nieuwe woorden.'}
            </p>
            {queued > 0 && (
              <Link
                to="/studeren"
                className="sign mt-4 flex min-h-[52px] items-center justify-center gap-2 rounded-sign bg-ink px-5 text-[17px] text-sheet transition-colors duration-150 hover:bg-ink/90"
              >
                {waiting > 0 ? 'Begin' : `Vooruitwerken (${queued})`} <ArrowRight className="h-5 w-5" strokeWidth={2.6} aria-hidden />
              </Link>
            )}
          </section>

          <Card>
            <Label className="mb-3">Hoe ze ervoor staan</Label>
            <StateBar counts={overview.counts} />
          </Card>

          {overview.decay.some(d => d.count > 0) && (
            <Card>
              <Label className="mb-7">Wat er terugkomt</Label>
              <DecayChart days={overview.decay} limit={stats.dailyGoal} onPickDay={setOpenDay} />
              {openDay !== null && (
                <DayPanel
                  days={overview.decay} index={openDay} limit={stats.dailyGoal} today={today}
                  onIndex={setOpenDay} onClose={() => setOpenDay(null)}
                />
              )}
            </Card>
          )}
          {addLink}
        </div>

        <section className="min-w-0" aria-label="Woordenbank">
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
              const count = f === 'all' ? overview.counts.total : overview.counts[f];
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
            <ul className="mt-3 divide-y divide-hair rounded-sign bg-sheet">
              {visible.map(({ word, state, stability }) => (
                <li key={word.id}>
                  <button
                    type="button" onClick={() => setEditingId(word.id)}
                    className="flex min-h-[60px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors duration-150 hover:bg-press/60"
                  >
                    <span className={cn('h-3 w-3 flex-none rounded-[3px]', STATE_FILL[state])} role="img" aria-label={STATE_LABEL[state]} />
                    <span className="min-w-0 flex-1">
                      <ItalianText className="block break-words text-lg leading-snug">{stripAnnotations(word.original)}</ItalianText>
                      <span className="block break-words text-sm text-ink-weak">{formatTranslationsClean(word.translation)}</span>
                    </span>
                    {stability != null && <span className="tabular flex-none text-sm text-ink-weak">{Math.round(stability)} d</span>}
                  </button>
                </li>
              ))}
            </ul>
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
      </div>
    </Screen>
  );
}
