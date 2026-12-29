import { useMemo, useState } from 'react';
import { ChevronRight, Gauge } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useGrammar } from '@/components/GrammarProvider';
import { useStore } from '@/components/StoreProvider';
import ActivityChart from '@/components/stats/ActivityChart';
import AnchorChart from '@/components/stats/AnchorChart';
import FirstTryChart from '@/components/stats/FirstTryChart';
import MeterRow from '@/components/stats/MeterRow';
import Pills from '@/components/stats/Pills';
import SpeakingStats from '@/components/stats/SpeakingStats';
import StampCalendar from '@/components/stats/StampCalendar';
import { EmptyNote, StatBlock } from '@/components/stats/StatBlock';
import LineBadge from '@/components/tram/LineBadge';
import { lineOfConstruction } from '@/components/tram/lines';
import RollDigits from '@/components/tram/RollDigits';
import { ItalianText, Screen, ScreenHeader } from '@/components/vocale/Primitives';
import StateBar, { STATE_FILL } from '@/components/vocale/StateBar';
import { firstTryByWeek, perDay, perWeek, tempo, totals } from '@/lib/activity';
import { dayKeyOf } from '@/lib/dates';
import { ANCHOR_DAYS } from '@/lib/fsrs';
import { newlyFixed, refreshed } from '@/lib/progress';
import { shareKnown } from '@/lib/ring/themes';
import { rangeText } from '@/lib/level';
import { useLevel } from '@/lib/use-level';
import { CONSTRUCTIONS } from '@/lib/grammar/constructions';
import { accuracyOf } from '@/lib/grammar/priority';
import { progressOf } from '@/lib/grammar/schedule';
import { buildStats, THINK_TIME_MINIMUM } from '@/lib/stats';
import { isCompleted, kindOf, studiedDays } from '@/lib/streak';
import { useReviewHistory } from '@/lib/use-review-history';
import Tabs from '@/components/vocale/Tabs';
import { cn } from '@/lib/utils';
import { countStates, formatSeconds } from '@/lib/vocabulary';

const TABS = [
  { id: 'ritme', label: 'Ritme' },
  { id: 'woorden', label: 'Woorden' },
  { id: 'grammatica', label: 'Grammatica' },
  { id: 'spreken', label: 'Spreken' },
] as const;
type Tab = typeof TABS[number]['id'];

/** De cijfers: houd je het vol, wat levert het op, en waar loopt het vast. */
export default function Stats() {
  const { loading } = useStore();
  // In het adres, zodat je er vanaf Vandaag in één keer op uitkomt.
  const [params, setParams] = useSearchParams();
  const asked = params.get('tab');
  const tab: Tab = TABS.find(t => t.id === asked)?.id ?? 'ritme';

  return (
    <Screen wide>
      <ScreenHeader title="Cijfers" />
      <LevelLink />
      <Tabs label="Welke cijfers" className="mb-5 max-w-[640px]" tabs={TABS} value={tab} onChange={id => setParams({ tab: id }, { replace: true })} panel="cijfers" />
      <div id="cijfers" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {loading
          ? <div className="grid grid-cols-1 gap-4 lg:grid-cols-2" aria-busy="true" aria-label="Laden">{[0, 1, 2, 3].map(i => <div key={i} className="h-[240px] animate-pulse rounded-sign bg-press" />)}</div>
          : tab === 'ritme' ? <Rhythm /> : tab === 'woorden' ? <WordStats /> : tab === 'grammatica' ? <GrammarStats /> : <SpeakingStats columns={columns} />}
      </div>
    </Screen>
  );
}

/** De inschatting van je niveau, op één regel. Het hele verhaal staat op zijn eigen pagina. */
function LevelLink() {
  const { range } = useLevel();
  return (
    <Link to="/niveau" className="mb-3 flex min-h-[60px] max-w-[640px] items-center gap-3 rounded-sign bg-sheet px-4 py-2 transition-colors duration-150 hover:bg-press">
      <Gauge className="h-6 w-6 flex-none" strokeWidth={2.2} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="sign block text-lg leading-tight">Je niveau</span>
        <span className="block text-sm text-ink-weak">{range ? 'naar schatting' : 'laat het inschatten'}</span>
      </span>
      {range && <span className="roll text-[28px] leading-none">{rangeText(range)}</span>}
      <ChevronRight className="h-5 w-5 flex-none text-ink-weak" strokeWidth={2.4} aria-hidden />
    </Link>
  );
}

/** Op een breed scherm twee kolommen die elk hun eigen hoogte houden, zonder gaten ertussen. */
const columns = 'lg:columns-2 lg:gap-4 [&>*]:mb-4 [&>*]:break-inside-avoid';

// ─── RITME ───────────────────────────────────────────────────────────────────

function Rhythm() {
  const { sessions, stats, reviewLogs, words } = useStore();
  const { today, streak, weeks, logs } = useGrammar();
  const { recent } = useReviewHistory(reviewLogs);
  const [per, setPer] = useState<'dag' | 'week'>('dag');
  const [measure, setMeasure] = useState<'minuten' | 'aantal'>('minuten');

  const studied = useMemo(() => studiedDays(sessions), [sessions]);
  const deep = useMemo(
    () => new Set(sessions.filter(s => kindOf(s) === 'deep' && isCompleted(s)).map(s => dayKeyOf(s.date))),
    [sessions],
  );
  const bars = useMemo(() => (per === 'dag' ? perDay(sessions, today) : perWeek(sessions, today)), [per, sessions, today]);
  const firstTry = useMemo(() => firstTryByWeek(recent, logs, today), [recent, logs, today]);
  const pace = useMemo(() => tempo(sessions, recent, today, ANCHOR_DAYS), [sessions, recent, today]);
  const sum = totals(words, sessions);
  const measured = firstTry.some(w => w.words.count > 0 || w.grammar.count > 0);

  return (
    <div className={columns}>
      <StatBlock label="Je reeks">
        <div className="flex items-end gap-4">
          <RollDigits value={streak.days} size="lg" />
          <p className="sign pb-1 text-xl leading-tight">{streak.days === 1 ? 'dag' : 'dagen'}<br />op rij</p>
        </div>
        <dl className="mt-5 divide-y divide-hair border-t border-hair">
          <Row label="Langste reeks">{stats.longestStreak} {stats.longestStreak === 1 ? 'dag' : 'dagen'}</Row>
          <Row label="Weekles op rij">{weeks.weeks} {weeks.weeks === 1 ? 'week' : 'weken'}{weeks.longest > weeks.weeks && ` (record ${weeks.longest})`}</Row>
          <Row label="Vrije dagen achter de hand">{stats.streakFreezes} van 3</Row>
        </dl>
        <p className="mt-2 text-sm text-ink-weak">Elke tien dagen op rij verdien je een vrije dag. Mis je er een, dan wordt die vanzelf ingezet.</p>
      </StatBlock>

      <StatBlock label="Hoeveel je doet">
        <div className="-mt-1 mb-4 flex flex-wrap gap-x-6 gap-y-2">
          <Pills label="Per dag of per week" value={per} onChange={v => setPer(v)} options={[{ id: 'dag', label: 'per dag' }, { id: 'week', label: 'per week' }]} />
          <Pills label="Minuten of aantallen" value={measure} onChange={v => setMeasure(v)} options={[{ id: 'minuten', label: 'minuten' }, { id: 'aantal', label: 'aantal' }]} />
        </div>
        <ActivityChart key={per} bars={bars} unit={per} measure={measure} />
      </StatBlock>

      <StatBlock label="In één keer goed" note="Van een woord telt per dag alleen de eerste poging.">
        {measured
          ? <FirstTryChart weeks={firstTry} />
          : <EmptyNote title="Nog niets gemeten." body="Na je eerste les staat hier per week welk deel je meteen goed had." />}
      </StatBlock>

      <StatBlock label="Je tempo" note="Gemiddeld over de laatste vier weken, met de vier weken ervoor.">
        <dl className="-mt-2 divide-y divide-hair">
          <Row label="Nieuwe woorden per week" before={pace.previous.newWordsPerWeek}>{pace.newWordsPerWeek}</Row>
          <Row label="Minuten per week" before={pace.previous.minutesPerWeek}>{pace.minutesPerWeek}</Row>
          <Row label="Dagen per week" before={pace.previous.daysPerWeek}>{nl(pace.daysPerWeek)}</Row>
          <Row label="Vast geworden in vier weken">{pace.anchored}</Row>
        </dl>
      </StatBlock>

      <StatBlock label="Je stempels">
        <StampCalendar today={today} studied={studied} deep={deep} />
      </StatBlock>

      <StatBlock label="Alles bij elkaar">
        <dl className="-mt-2 divide-y divide-hair">
          <Row label="Woorden in je bank">{sum.words}</Row>
          <Row label="Grammatica-oefeningen">{sum.exercises}</Row>
          <Row label="Tijd geoefend">{sum.minutes < 120 ? `${sum.minutes} min` : `${Math.round(sum.minutes / 60)} uur`}</Row>
        </dl>
      </StatBlock>
    </div>
  );
}

const nl = (n: number) => String(n).replace('.', ',');

function Row({ label, before, children }: { label: string; before?: number; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="text-ink-weak">{label}</dt>
      <dd className="tabular flex-none text-right">
        <span className="text-lg font-bold">{children}</span>
        {before !== undefined && <span className="ml-2 text-sm text-ink-weak">was {nl(before)}</span>}
      </dd>
    </div>
  );
}

// ─── WOORDEN ─────────────────────────────────────────────────────────────────

/** De rest staat op Woorden, met de ring erbij. */
const THEMES_SHOWN = 6;

function WordStats() {
  const { words, sessions, fsrsStates, reviewLogs } = useStore();
  const { today, themes, known } = useGrammar();
  const { recent, crossings } = useReviewHistory(reviewLogs);
  const stats = useMemo(
    () => buildStats(words, fsrsStates, sessions, recent, crossings, today),
    [words, fsrsStates, sessions, recent, crossings, today],
  );
  const counts = useMemo(() => countStates(words, fsrsStates, today), [words, fsrsStates, today]);
  const added = useMemo(() => newlyFixed(crossings, today, ANCHOR_DAYS), [crossings, today]);
  const back = useMemo(
    () => refreshed({ words, states: fsrsStates, logs: recent, sessions, today }),
    [words, fsrsStates, recent, sessions, today],
  );

  const weakest = useMemo(() => [...themes].sort((a, b) => shareKnown(a) - shareKnown(b)).slice(0, THEMES_SHOWN), [themes]);

  if (words.length === 0) {
    return (
      <StatBlock label="Nog geen woorden">
        <EmptyNote title="Deze cijfers beginnen bij je eerste woord." />
        <Link to="/toevoegen" className="mt-2 inline-flex min-h-[44px] items-center font-semibold underline underline-offset-4">Woorden toevoegen</Link>
      </StatBlock>
    );
  }

  const { points, horizon } = stats.anchored;
  const vast = points.find(p => !p.projected && p.label === 'nu')?.count ?? 0;
  // Niets vast en niets in het vooruitzicht: dan is een rij nulstaven ruis.
  const nothingYet = vast === 0 && !points.some(p => p.projected);
  const { bands } = stats.shape;
  const peak = Math.max(...bands.map(b => b.count), 1);
  const slowest = Math.max(...stats.think.map(r => r.medianMs), 1);

  return (
    <div className={columns}>
      <StatBlock label="Wat je nu kent" note="Naar schatting: de kans dat je een woord nu weet, bij elkaar opgeteld.">
        <p className="mb-4"><span className="roll text-[64px] leading-[0.85]">{Math.round(known.known)}</span> <span className="sign text-xl">van de {known.count} woorden</span></p>
        {themes.length > THEMES_SHOWN && <h3 className="mb-1 text-sm font-semibold">Hier zit de meeste winst</h3>}
        <div className="grid">
          {weakest.map(t => (
            <Link key={t.key} to={`/thema/${t.key}`} className="-mx-2 grid min-h-[44px] items-center rounded-key px-2 transition-colors duration-150 hover:bg-paper">
              <MeterRow
                label={<span lang="it" className="text-ink">{t.name}</span>} labelWidth={96} valueWidth={56}
                share={shareKnown(t)} value={`${Math.round(t.known)} / ${t.count}`} fill="bg-arancio"
              />
            </Link>
          ))}
        </div>
        {themes.length > THEMES_SHOWN && (
          <Link to="/woorden" className="mt-1 inline-flex min-h-[44px] items-center font-semibold underline underline-offset-4">Alle {themes.length} thema's</Link>
        )}
      </StatBlock>

      {back && (
        <StatBlock label="Opgefrist" note="Woorden die door je laatste pauze waren blijven liggen.">
          <p className="mb-3"><span className="roll text-[64px] leading-[0.85]">{back.done}</span> <span className="sign text-xl">van de {back.total}</span></p>
          <div className="h-4 overflow-hidden rounded-[4px] bg-press" aria-hidden>
            <div className="h-full rounded-r-[4px] bg-arancio" style={{ width: `${(back.done / back.total) * 100}%` }} />
          </div>
          <p className="mt-3 text-ink-weak">De <Link to="/snelrit" className="font-semibold text-ink underline underline-offset-4">snelrit</Link> haalt ze het snelst weer op.</p>
        </StatBlock>
      )}

      <StatBlock label="Vast worden" note={`Vast is: je onthoudt het naar schatting langer dan ${ANCHOR_DAYS} dagen.`}>
        <p className="mb-4"><span className="roll text-[64px] leading-[0.85]">{vast}</span> <span className="sign text-xl">{vast === 1 ? 'woord' : 'woorden'} vast</span></p>
        {added > 0 && <p className="-mt-2 mb-4"><b>{added} erbij</b> in de laatste zeven dagen.</p>}
        {nothingYet
          ? <EmptyNote title="Nog niets gemeten." body="Na je eerste lessen staat hier per maand hoeveel woorden vast werden." />
          : <AnchorChart points={points} />}
        {horizon && <p className="mt-3">Negen van de tien woorden vast rond <b>{horizon}</b>, als je dit tempo houdt.</p>}
      </StatBlock>

      <div className="grid gap-4">
        <StatBlock label={`${stats.totalWords} ${stats.totalWords === 1 ? 'woord' : 'woorden'}, ${stats.addedThisMonth} van deze maand`}>
          <StateBar counts={counts} />
        </StatBlock>

        <StatBlock label="Hoe lang je ze onthoudt" note="Aantal woorden per geschatte houdbaarheid in dagen.">
          {bands.some(b => b.count > 0)
            ? <div className="grid gap-2.5">{bands.map(b => <MeterRow key={b.label} label={b.label} share={b.count / peak} value={String(b.count)} />)}</div>
            : <EmptyNote title="Nog niets gemeten." body="Een woord krijgt houdbaarheid bij het eerste goede antwoord." />}
        </StatBlock>
      </div>

      <StatBlock label="Denktijd" note="Tijd tot je eerste toets, middelste waarde.">
        {stats.think.length > 0
          ? (
            <div className="grid gap-2.5">
              {stats.think.map(r => (
                <MeterRow key={r.state} label={r.label} share={r.medianMs / slowest} value={formatSeconds(r.medianMs)} fill={STATE_FILL[r.state]} />
              ))}
            </div>
          )
          : <EmptyNote title="Nog te weinig antwoorden." body={`Zichtbaar na ${THINK_TIME_MINIMUM} antwoorden. Vaste woorden horen sneller te komen dan wankele.`} />}
      </StatBlock>

      <StatBlock label="Waar het blijft haken" note="Woorden die je het vaakst weer kwijt was.">
        {stats.lagging.length > 0
          ? (
            <ul className="-mt-2 divide-y divide-hair">
              {stats.lagging.map(w => (
                <li key={w.id} className="flex items-baseline justify-between gap-3 py-2.5">
                  <ItalianText className="min-w-0 break-words text-lg">{w.original}</ItalianText>
                  <span className="tabular flex-none text-sm text-ink-weak">{w.falls}× kwijt</span>
                </li>
              ))}
            </ul>
          )
          : <EmptyNote title="Niets teruggevallen." />}
        {stats.byPartOfSpeech.length > 0 && (
          <p className="tabular mt-3 text-sm text-ink-weak">
            Gemiddelde houdbaarheid: {stats.byPartOfSpeech.map(r => `${r.label} ${r.days} d`).join(', ')}.
          </p>
        )}
      </StatBlock>
    </div>
  );
}

// ─── GRAMMATICA ──────────────────────────────────────────────────────────────

function GrammarStats() {
  const { states, logs, signals, today } = useGrammar();

  const rows = useMemo(() => CONSTRUCTIONS
    .map(c => ({ ...c, accuracy: accuracyOf(logs, c.id), progress: progressOf(states[c.id], today) }))
    .filter(c => c.accuracy.count > 0)
    .sort((a, b) => a.accuracy.share - b.accuracy.share), [logs, states, today]);

  const fromLessons = useMemo(() => CONSTRUCTIONS
    .map(c => {
      const own = signals.filter(s => s.construction === c.id);
      return { ...c, avoided: own.filter(s => s.type === 'avoided').length, wrong: own.filter(s => s.type === 'error').length };
    })
    .filter(c => c.avoided + c.wrong > 0)
    .sort((a, b) => b.avoided + b.wrong - a.avoided - a.wrong)
    .slice(0, 8), [signals]);

  const solid = CONSTRUCTIONS.filter(c => progressOf(states[c.id], today) === 'zeker').length;
  const visited = Object.keys(states).length;

  return (
    <div className={columns}>
      <StatBlock label="In één keer goed per onderwerp" note="Over je laatste twintig antwoorden, zwakste bovenaan.">
        {rows.length > 0
          ? (
            <ul className="-mx-2 -mt-2">
              {rows.map(c => (
                <li key={c.id}>
                  <Link to={`/grammatica/${c.id}`} className="flex min-h-[56px] items-center gap-3 rounded-key px-2 py-1.5 transition-colors duration-150 hover:bg-paper">
                    <LineBadge line={lineOfConstruction(c.id)} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span lang="it" className="block text-base font-semibold leading-tight">{c.label}</span>
                      <span className="mt-1.5 block h-2 rounded-r-[4px] border-l border-ink-weak bg-paper" aria-hidden>
                        <span className="block h-full rounded-r-[4px] bg-blu" style={{ width: `${c.accuracy.share * 100}%` }} />
                      </span>
                    </span>
                    <span className="tabular w-[46px] flex-none text-right font-bold">{Math.round(c.accuracy.share * 100)}%</span>
                  </Link>
                </li>
              ))}
            </ul>
          )
          : <EmptyNote title="Nog geen grammatica geoefend." body="Na je eerste les staat hier per onderwerp hoe vaak je het meteen goed had." />}
      </StatBlock>

      <div className="grid gap-4">
        <StatBlock label="De netkaart">
          <dl className="-mt-2 divide-y divide-hair">
            <Row label="Haltes bezocht">{visited} van {CONSTRUCTIONS.length}</Row>
            <Row label="Zeker">{solid}</Row>
            <Row label="Antwoorden gegeven">{logs.filter(l => l.attempt === 1).length}</Row>
          </dl>
        </StatBlock>

        <StatBlock label="Uit je opgenomen lessen" note="Wat je ontweek of fout deed. Deze onderwerpen krijgen voorrang.">
          {fromLessons.length > 0
            ? (
              <ul className="-mx-2 -mt-2">
                {fromLessons.map(c => (
                  <li key={c.id}>
                    <Link to={`/grammatica/${c.id}`} className="flex min-h-[52px] items-center gap-3 rounded-key px-2 py-1.5 transition-colors duration-150 hover:bg-paper">
                      <LineBadge line={lineOfConstruction(c.id)} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span lang="it" className="block font-semibold leading-tight">{c.label}</span>
                        <span className="tabular text-sm text-ink-weak">
                          {[c.avoided > 0 && `${c.avoided}× ontweken`, c.wrong > 0 && `${c.wrong}× fout`].filter(Boolean).join(', ')}
                        </span>
                      </span>
                      <ChevronRight className="h-5 w-5 flex-none text-ink-weak" strokeWidth={2.4} aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            )
            : <EmptyNote title="Nog geen signalen uit lessen." body="Zodra er een ontlede les is, staat hier wat je ontwijkt." />}
        </StatBlock>
      </div>
    </div>
  );
}
