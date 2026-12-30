import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '@/components/StoreProvider';
import { aiStatus, generateExercises } from '@/lib/ai';
import type { AiState } from '@/lib/ai';
import { dayKeyOf, weekStart } from '@/lib/dates';
import { daysBetween } from '@/lib/fsrs';
import { localDateKey } from '@/lib/store';
import { construction as info, isConstructionId } from '@/lib/grammar/constructions';
import type { ConstructionId } from '@/lib/grammar/constructions';
import { sentenceCount } from '@/lib/grammar/lessons';
import { historyOf, isFixed, openPoints } from '@/lib/grammar/session';
import { useGrammarStore } from '@/lib/grammar/store';
import type { OwnMistake } from '@/lib/grammar/store';
import { readPick, savePick, usePrefs } from '@/lib/prefs';
import { pickQuick } from '@/lib/ring/legs';
import { MAX_NEW, tallyStops } from '@/lib/ring/ride';
import { RING } from '@/lib/ring/stops';
import { useErrorDays, useSentences } from '@/lib/ring/store';
import { stumblingWords } from '@/lib/ring/stumbles';
import { buildRoute, pickForDay } from '@/lib/route';
import type { Route } from '@/lib/route';
import { liveStreak, weekStreak } from '@/lib/streak';
import { heardWords, missedWords } from '@/lib/talk';
import { useTalk } from '@/lib/use-talk';

/** Onder dit aantal ongeziene AI-oefeningen mag er een nieuwe set gemaakt worden. */
const LOW_STOCK = 4;
/** Zo lang stuurt een les de rit van vandaag; daarna is het weer gewoon wat er openstaat. */
const LESSON_STEERS_DAYS = 10;

function useGrammarContext() {
  const { words, fsrsStates, sessions, stats, reviewLogs, userId } = useStore();
  const today = localDateKey();
  const grammar = useGrammarStore(userId);
  const [prefs, setPrefs] = usePrefs(userId);
  const [ai, setAi] = useState<AiState>('unknown');

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    void aiStatus().then(state => { if (!cancelled) setAi(state); });
    return () => { cancelled = true; };
  }, [userId]);

  const ranking = useMemo(() => grammar.ranking(today), [grammar.ranking, today]);
  const history = useMemo(() => historyOf(grammar.logs), [grammar.logs]);
  const practised = useMemo(
    () => Object.keys(grammar.states).filter(isConstructionId),
    [grammar.states],
  );
  const openLessonItems = useMemo(
    () => grammar.lessonItems.filter(e => !isFixed(history, e.id)),
    [grammar.lessonItems, history],
  );

  const openSentences = useMemo(() => sentenceCount(openLessonItems), [openLessonItems]);

  // ─── De keuze van de dag en de week, één keer gemaakt en dan vast ────────
  const week = weekStart(today);
  const [pickVersion, setPickVersion] = useState(0);
  const settled = grammar.sync !== 'loading' && grammar.lessonState !== 'loading';

  const picks = useMemo(() => {
    if (!userId) return { day: null, week: null };
    return { day: readPick(userId, 'day', today), week: readPick(userId, 'week', week) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, today, week, pickVersion]);

  useEffect(() => {
    // Pas kiezen als alles binnen is. Eerder kiezen zou de lesfouten missen, en
    // daarna ligt de keuze voor vandaag vast.
    if (!userId || !settled) return;
    let changed = false;
    const theme = readPick(userId, 'week', week) ?? ranking[0].id;
    if (!readPick(userId, 'week', week)) { savePick(userId, 'week', week, theme); changed = true; }
    if (!readPick(userId, 'day', today)) { savePick(userId, 'day', today, pickForDay(ranking, theme)); changed = true; }
    if (changed) setPickVersion(v => v + 1);
  }, [userId, settled, today, week, ranking]);

  const choose = useCallback((slot: 'day' | 'week', id: ConstructionId) => {
    if (!userId) return;
    savePick(userId, slot, slot === 'day' ? today : week, id);
    setPickVersion(v => v + 1);
  }, [userId, today, week]);

  // ─── Woorden, thema's en de rit ──────────────────────────────────────────
  const { sentences, sentenceState, retire } = useSentences(userId);
  const tallies = useMemo(() => tallyStops(words, fsrsStates, today), [words, fsrsStates, today]);
  /** Alleen thema's waar ook echt woorden bij horen, in vaste volgorde. */
  const themes = useMemo(
    () => RING.filter(s => tallies.byStop.has(s.key)).map(s => ({ ...s, ...tallies.byStop.get(s.key)! })),
    [tallies],
  );

  const { days: errorDays, ready: stumblesReady } = useErrorDays(userId, reviewLogs);
  const stumbles = useMemo(() => stumblingWords(words, fsrsStates, errorDays), [words, fsrsStates, errorDays]);
  /** Zoveel losse woorden liggen klaar voor een snelrit. */
  const quickCount = useMemo(() => pickQuick({ words, states: fsrsStates, today }).length, [words, fsrsStates, today]);

  /** Zoveel nieuwe woorden mogen er vandaag nog bij. */
  const freshLeft = useMemo(() => {
    const met = new Set(reviewLogs
      .filter(l => l.sBefore === null && (l.mode === 'mc' || l.mode === 'listen_type') && dayKeyOf(l.reviewedAt) === today)
      .map(l => l.cardId));
    return Math.max(0, MAX_NEW - met.size);
  }, [reviewLogs, today]);

  // ─── De laatste les ──────────────────────────────────────────────────────
  const { talks, vocabulary } = useTalk(userId, grammar.lessons);
  const lastLesson = grammar.lessons[0] ?? null;
  /** Woorden uit je lijst die je in de laatste les niet paraat had, en waar je sindsdien niet op oefende. */
  const missed = useMemo(
    () => (lastLesson ? missedWords(words, fsrsStates, lastLesson) : new Set<string>()),
    [words, fsrsStates, lastLesson],
  );
  /** Woorden uit je lijst die in de laatste les vielen. Een gemist woord hoort daarbij, ook als het nooit gezegd is. */
  const heard = useMemo(
    () => new Set([...heardWords(words, sentences, vocabulary), ...missed]),
    [words, sentences, vocabulary, missed],
  );
  const daysSinceLesson = lastLesson ? daysBetween(lastLesson.date, today) : null;
  const lessonSteers = daysSinceLesson !== null && daysSinceLesson <= LESSON_STEERS_DAYS;

  /** Wat er in je lessen misging en nog niet vastzit, de laatste les voorop. */
  const pointsNow = useCallback(() => openPoints(
    grammar.lessonItems,
    new Set(lastLesson ? [...lastLesson.errors, ...lastLesson.avoided].map(e => e.key) : []),
    grammar.logs, today,
  ), [grammar.lessonItems, grammar.logs, lastLesson, today]);

  const route: Route = useMemo(() => buildRoute({
    today, sessions, ranking, picked: picks.day, weekPick: picks.week, deepDay: prefs.deepDay,
  }), [today, sessions, ranking, picks, prefs.deepDay]);

  const streak = useMemo(() => liveStreak(stats, today), [stats, today]);
  const weeks = useMemo(() => weekStreak(sessions, today), [sessions, today]);

  // ─── Verse oefeningen ────────────────────────────────────────────────────
  const [generating, setGenerating] = useState<ConstructionId | null>(null);
  const tried = useRef(new Set<string>());

  const freshCount = useCallback((id: ConstructionId) =>
    grammar.aiItems.filter(e => e.construction === id && !history.has(e.id)).length,
  [grammar.aiItems, history]);

  /** Maakt een nieuwe set rond je eigen fouten. Geeft het aantal bruikbare oefeningen terug. */
  const generateFor = useCallback(async (id: ConstructionId): Promise<number | null> => {
    if (ai !== 'ready') return null;
    setGenerating(id);
    const wrong = grammar.logs
      .filter(l => l.construction === id && l.attempt === 1 && !l.correct && l.answer)
      .slice(0, 4)
      .flatMap(l => {
        const source = [...grammar.lessonItems, ...grammar.aiItems].find(e => e.id === l.exerciseId);
        return source ? [{ said: l.answer, correct: source.answer, note: source.why ?? '' }] : [];
      });
    const fromLessons = grammar.lessons.flatMap(l => [
      ...l.errors.filter(e => e.construction === id).map(e => ({ said: e.said, correct: e.correct, note: e.explanation })),
      ...l.avoided.filter(a => a.construction === id).map(a => ({ said: a.moment, correct: a.couldSay, note: 'ontweken in de les' })),
    ]);
    const own = grammar.items
      .filter(i => i.source === 'own' && i.construction === id)
      .map(i => i.payload as OwnMistake);
    const made = await generateExercises({
      label: info(id).label, about: info(id).nl,
      mistakes: [...own, ...fromLessons, ...wrong].slice(0, 8),
    });
    setGenerating(null);
    if (!made) return null;
    grammar.addItems(made.map(payload => ({ source: 'ai' as const, construction: id, payload })));
    return made.length;
  }, [ai, grammar]);

  /** Vult op de achtergrond aan, hooguit één keer per dag per constructie. */
  const topUp = useCallback((id: ConstructionId) => {
    const key = `${today}|${id}`;
    if (ai !== 'ready' || tried.current.has(key) || freshCount(id) >= LOW_STOCK) return;
    tried.current.add(key);
    const madeToday = grammar.items.some(i =>
      i.source === 'ai' && i.construction === id && i.createdAt.slice(0, 10) === new Date().toISOString().slice(0, 10));
    if (!madeToday) void generateFor(id);
  }, [ai, today, freshCount, generateFor, grammar.items]);

  return {
    ...grammar, today, ranking, history, practised, openLessonItems, openSentences,
    prefs, setPrefs, route, streak, weeks, choose, ready: settled,
    ai, generating, freshCount, generateFor, topUp,
    sentences, sentenceState, retire, themes, known: tallies.all, freshLeft,
    stumbles, stumblesReady, quickCount,
    talks, heard, missed, lastLesson, daysSinceLesson, lessonSteers, pointsNow,
  };
}

type GrammarContextType = ReturnType<typeof useGrammarContext>;

const GrammarContext = createContext<GrammarContextType | null>(null);

export function GrammarProvider({ children }: { children: React.ReactNode }) {
  return <GrammarContext.Provider value={useGrammarContext()}>{children}</GrammarContext.Provider>;
}

export function useGrammar() {
  const ctx = useContext(GrammarContext);
  if (!ctx) throw new Error('useGrammar must be used within GrammarProvider');
  return ctx;
}
