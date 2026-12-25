import { Word, StudySession } from '@/types/word';
import { ANCHOR_DAYS, FSRS_MODES, addDays, daysBetween, strongestState, wordState } from '@/lib/fsrs';
import type { FsrsMode, FsrsState, WordState } from '@/lib/fsrs';
import type { FsrsStatesMap, ReviewLogRow } from '@/lib/store';

/** De modus waarin herhalingen gepland worden; die draagt de vervaldatum. */
const SCHEDULING_MODE: FsrsMode = 'typed_nl_it';

const DAY_NAMES  = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'];
const DAY_FULL   = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'];
const MONTH_NAMES = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];

/**
 * Een datumsleutel als lokale datum. `new Date('2026-08-08')` is UTC-middernacht
 * en levert ten westen van Greenwich de dag ervóór op — precies de fout die een
 * hele grafiek een dag laat verschuiven.
 */
function parseDay(date: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export interface StateCounts {
  lapsed:   number;
  active:   number;
  anchored: number;
  new:      number;
  total:    number;
}

export interface WeakWord {
  id:        string;
  original:  string;
  stability: number;
}

/** Eén dag in de vervalstrook: hoeveel er vervalt, en wat precies. */
export interface DecayDay {
  date:  string;
  /** Weekdag in twee letters; de as toont er veertien naast elkaar. */
  label: string;
  count: number;
  /** Zwakste eerst — die verdwijnt het eerst als de dag blijft liggen. */
  words: WeakWord[];
}

export interface Rhythm {
  /** 14 dagen, oudste eerst; true = die dag geoefend. */
  days:     boolean[];
  studied:  number;
  streak:   number;
}

export interface Overview {
  dueToday:      number;
  backlog:       number;
  dueTomorrow:   number;
  counts:        StateCounts;
  /** Veertien dagen vooruit; wat al openstond zit in de eerste dag. */
  decay:         DecayDay[];
  /** Gemiddelde stabiliteit in dagen over alles wat een state heeft. */
  shelfLife:     number | null;
  weakest:       WeakWord[];
  recentlyAnchored: string[];
  rhythm:        Rhythm;
  /** Gemiddelde tijd tot de eerste toets in ms, over de gelogde reviews. */
  avgResponseMs: number | null;
  /** Dagen sinds de laatste sessie; null als er nog nooit een sessie was. */
  daysAway:      number | null;
}

function statesOf(word: Word, fsrsStates: FsrsStatesMap): Partial<Record<FsrsMode, FsrsState>> {
  return fsrsStates[word.id] ?? {};
}

/**
 * Vervaldatum van het woord: die van de modus waarin herhalingen gepland worden.
 *
 * Zolang een woord alleen is kennisgemaakt en nog niet getypt, draagt de
 * kennismaking de planning. Zonder die terugval verdween zo'n woord volledig uit
 * het overzicht — niet vervallen, niet gepland, nergens te zien — terwijl het in
 * de sessie wél langskwam.
 */
function dueDateOf(states: Partial<Record<FsrsMode, FsrsState>>): string | null {
  const scheduled = states[SCHEDULING_MODE]?.dueDate;
  if (scheduled != null) return scheduled;
  const intro = FSRS_MODES
    .filter(m => m !== SCHEDULING_MODE)
    .map(m => states[m]?.dueDate)
    .filter((d): d is string => d != null)
    .sort();
  return intro[0] ?? null;
}

export function countStates(words: Word[], fsrsStates: FsrsStatesMap, today: string): StateCounts {
  const counts: StateCounts = { lapsed: 0, active: 0, anchored: 0, new: 0, total: words.length };
  for (const word of words) {
    const state: WordState = wordState(statesOf(word, fsrsStates), today);
    counts[state === 'new' ? 'new' : state]++;
  }
  return counts;
}

/**
 * Wat er per dag vervalt, veertien dagen vooruit — de vervalstrook onder het
 * kopgetal. Wat al openstond telt bij vandaag: het wácht niet op zijn eigen dag,
 * het ligt er nu. Zo is de eerste staaf precies het getal erboven.
 *
 * Per dag komen de woorden zelf mee, zwakste eerst, zodat het detailblad geen
 * tweede ronde door de woordenschat hoeft te doen.
 */
export function decayByDay(
  words: Word[], fsrsStates: FsrsStatesMap, today: string, days = 14,
): DecayDay[] {
  const strip: DecayDay[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(today, i);
    strip.push({ date, label: DAY_NAMES[parseDay(date).getDay()], count: 0, words: [] });
  }
  const index = new Map(strip.map((d, i) => [d.date, i]));

  for (const word of words) {
    const states = statesOf(word, fsrsStates);
    const due    = dueDateOf(states);
    if (due === null) continue;
    const i = due < today ? 0 : index.get(due);
    if (i === undefined) continue;
    strip[i].words.push({
      id: word.id,
      original: word.original,
      stability: strongestState(states)?.stability ?? 0,
    });
  }

  for (const day of strip) {
    day.words.sort((a, b) => a.stability - b.stability);
    day.count = day.words.length;
  }
  return strip;
}

/** `vandaag` · `morgen` · `zaterdag 8 aug` — de kop van het detailblad. */
export function dayTitle(date: string, today: string): string {
  if (date === today)             return 'vandaag';
  if (date === addDays(today, 1)) return 'morgen';
  const d = parseDay(date);
  return `${DAY_FULL[d.getDay()]} ${d.getDate()} ${MONTH_NAMES[d.getMonth()]}`;
}

/** Woorden met de laagste stabiliteit: die verdwijnen het eerst. */
export function weakestWords(
  words: Word[], fsrsStates: FsrsStatesMap, limit = 3,
): WeakWord[] {
  return words
    .map(word => {
      const best = strongestState(statesOf(word, fsrsStates));
      return best?.stability != null
        ? { id: word.id, original: word.original, stability: best.stability }
        : null;
    })
    .filter((w): w is WeakWord => w !== null)
    .sort((a, b) => a.stability - b.stability)
    .slice(0, limit);
}

/**
 * Woorden die onlangs de verankerdrempel passeerden. Uit de review-logs, want
 * alleen daar staat de stabiliteit van vóór de review — de huidige state weet
 * niet meer wanneer de grens werd gepasseerd.
 */
export function recentlyAnchored(
  words: Word[], logs: ReviewLogRow[], limit = 3,
): string[] {
  const byId = new Map(words.map(w => [w.id, w.original]));
  const seen = new Set<string>();
  const originals: string[] = [];

  for (const log of [...logs].sort((a, b) => b.reviewedAt.localeCompare(a.reviewedAt))) {
    if (originals.length >= limit) break;
    if (seen.has(log.cardId)) continue;
    const crossed = (log.sBefore ?? 0) < ANCHOR_DAYS && log.sAfter >= ANCHOR_DAYS;
    if (!crossed) continue;
    const original = byId.get(log.cardId);
    if (!original) continue;
    seen.add(log.cardId);
    originals.push(original);
  }
  return originals;
}

/** Ritme over veertien dagen: op welke dagen is er geoefend, en hoeveel op rij. */
export function rhythmOf(sessions: StudySession[], today: string, days = 14): Rhythm {
  const studiedDays = new Set(sessions.map(s => {
    const d = new Date(s.date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }));

  const window: boolean[] = [];
  for (let i = days - 1; i >= 0; i--) window.push(studiedDays.has(addDays(today, -i)));

  // Een streak die vandaag nog niet is aangevuld loopt door tot gisteren; pas
  // als ook gisteren leeg is, is het ritme gebroken.
  let streak = 0;
  let cursor = studiedDays.has(today) ? 0 : 1;
  while (studiedDays.has(addDays(today, -cursor))) {
    streak++;
    cursor++;
  }

  return { days: window, studied: window.filter(Boolean).length, streak };
}

export function buildOverview(
  words:      Word[],
  fsrsStates: FsrsStatesMap,
  sessions:   StudySession[],
  logs:       ReviewLogRow[],
  today:      string,
): Overview {
  const tomorrow = addDays(today, 1);

  let dueToday = 0, backlog = 0, dueTomorrow = 0;
  const stabilities: number[] = [];

  for (const word of words) {
    const states = statesOf(word, fsrsStates);
    const best   = strongestState(states);
    if (best?.stability != null) stabilities.push(best.stability);

    const due = dueDateOf(states);
    if (due === null) continue;
    if (due < today)       backlog++;
    else if (due === today) dueToday++;
    if (due === tomorrow)  dueTomorrow++;
  }

  const responseTimes = logs
    .map(l => l.responseMs)
    .filter((ms): ms is number => ms != null && ms > 0);

  const lastSession = sessions
    .map(s => new Date(s.date))
    .sort((a, b) => b.getTime() - a.getTime())[0];

  return {
    dueToday,
    backlog,
    dueTomorrow,
    counts:    countStates(words, fsrsStates, today),
    decay:     decayByDay(words, fsrsStates, today),
    shelfLife: stabilities.length > 0
      ? Math.round(stabilities.reduce((a, b) => a + b, 0) / stabilities.length)
      : null,
    weakest:          weakestWords(words, fsrsStates),
    recentlyAnchored: recentlyAnchored(words, logs),
    rhythm:           rhythmOf(sessions, today),
    avgResponseMs: responseTimes.length > 0
      ? Math.round(responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length)
      : null,
    daysAway: lastSession
      ? daysBetween(
          `${lastSession.getFullYear()}-${String(lastSession.getMonth() + 1).padStart(2, '0')}-${String(lastSession.getDate()).padStart(2, '0')}`,
          today,
        )
      : null,
  };
}

/** Nederlandse getalnotatie: komma als decimaalteken. */
export function formatSeconds(ms: number): string {
  // Vaste spatie: de eenheid blijft bij het getal.
  return `${(ms / 1000).toFixed(1).replace('.', ',')}\u00a0s`;
}
