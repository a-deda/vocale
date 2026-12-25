import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '@/components/StoreProvider';
import {
  ANCHOR_DAYS, GRADE, FSRS_MODES, buildSession,
  gradeForAnswer, intervalShort, intervalTone, previewInterval, reviewCard, startingState,
} from '@/lib/fsrs';
import { detectInputMedium } from '@/lib/input-medium';
import type { FsrsGrade, FsrsMode, FsrsState, QueueItem } from '@/lib/fsrs';
import { fuzzyMatch, fuzzyMatchWithAlternatives, generateMCOptions } from '@/lib/srs';
import { findSynonymOriginals } from '@/lib/synonyms';
import { formatTranslationsClean, splitTranslations, stripAnnotations } from '@/lib/translation-utils';
import { buildOverview, countStates } from '@/lib/vocabulary';
import { localDateKey } from '@/lib/store';
import { Word } from '@/types/word';
import { BackHeader, Button, Notice, Screen, SessionScreen } from '@/components/vocale/Primitives';
import { PAROLE } from '@/components/tram/lines';
import ProductionCard from '@/components/study/ProductionCard';
import ListeningCard from '@/components/study/ListeningCard';
import IntroCard from '@/components/study/IntroCard';
import CorrectionEditor from '@/components/study/CorrectionEditor';
import FeedbackCard from '@/components/study/FeedbackCard';
import SessionEnd from '@/components/study/SessionEnd';
import type { SessionTally } from '@/components/study/SessionEnd';
import WordScreen, { DutchPrompt, ItalianPrompt } from '@/components/study/WordScreen';
import type { SessionFrame } from '@/components/study/WordScreen';

type MatchResult = 'correct' | 'almost' | 'wrong';
type QueuedWord  = QueueItem & { word: Word };

/** Minimaal aantal kaarten tussen een kennismaking en de getypte herhaling. */
const MIN_SPACING = 3;
/**
 * Een goed antwoord: veld en briefje komen tegelijk op. De flits is kort, zodat
 * het veld alweer wit is tegen de tijd dat het briefje op volle sterkte staat.
 */
const FLASH_MS = 200;
const HOLD_MS  = 1000;
/** Stop je eerder, dan telt de les vanaf zoveel woorden nog steeds voor je reeks. */
const COUNTS_AS_LESSON = 8;

export default function Study() {
  const navigate = useNavigate();
  const {
    words, stats, sessions, fsrsStates, reviewLogs, loading,
    upsertFsrsState, addReviewLog, addSession, updateWord,
  } = useStore();

  const today = localDateKey();

  // ─── Wachtrij ───────────────────────────────────────────────────────────
  const [queue, setQueue]               = useState<QueuedWord[]>([]);
  const [initialized, setInitialized]   = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    // Wachten tot de store klaar is. Arriveren de woorden vóór hun FSRS-states,
    // dan lijkt de hele woordenschat gloednieuw — en overschrijft elke beurt in
    // deze sessie de echte geschiedenis met een verse state.
    if (loading || initialized || words.length === 0) return;

    const allCardStates: Record<string, Partial<Record<FsrsMode, FsrsState>>> = {};
    for (const w of words) allCardStates[w.id] = fsrsStates[w.id] ?? {};

    const wordMap = new Map(words.map(w => [w.id, w]));
    const resolved = buildSession(allCardStates, today, stats.dailyGoal)
      .map(item => {
        const word = wordMap.get(item.cardId);
        return word ? { ...item, word } : null;
      })
      .filter((x): x is QueuedWord => x !== null);

    setQueue(resolved);
    setInitialized(true);
  }, [loading, words, fsrsStates, initialized, today, stats.dailyGoal]);

  // ─── UI-state ───────────────────────────────────────────────────────────
  const [typedAnswer, setTypedAnswer] = useState('');
  const [selectedMC, setSelectedMC]   = useState<string | null>(null);
  const [flash, setFlash]             = useState(false);
  /** "+4 wk" plus de kleursterkte — staat op het veld na een goed antwoord. */
  const [intervalNote, setIntervalNote] = useState<{ text: string; tone: number } | null>(null);
  const [editOpen, setEditOpen]       = useState(false);

  /** Gepauzeerd feedbackscherm: de beoordeling wordt pas bij 'Verder' weggeschreven. */
  const [pending, setPending] = useState<{
    item:       QueuedWord;
    usedMode:   FsrsMode;
    kind:       'mc' | 'typed';
    input:      string;
    result:     MatchResult;
    responseMs: number | null;
    thinkMs:    number | null;
  } | null>(null);
  const [corrected, setCorrected] = useState(false);

  const [pendingPool, setPendingPool] = useState<{ item: QueuedWord; addedAtIndex: number }[]>([]);

  const cardStartTimeRef = useRef(Date.now());
  /**
   * Wanneer de eerste toets viel op deze kaart. Het verschil met de kaart-start
   * is de denktijd: het herinneren zelf, zonder de tijd die het typen kostte.
   * Null zolang er niets is ingetypt.
   */
  const firstKeystrokeRef = useRef<number | null>(null);
  const sessionStartRef  = useRef(Date.now());
  const currentIndexRef  = useRef(currentIndex);
  const queueRef         = useRef(queue);
  const pendingPoolRef   = useRef(pendingPool);
  const retriedCardsRef  = useRef(new Set<string>());
  /** Per uniek woord het laatste resultaat, zodat de sessietellers op elkaar kloppen. */
  const wordResultsRef   = useRef(new Map<string, boolean>());
  const sessionSavedRef  = useRef(false);

  /** Wat deze sessie opleverde; de eindkaart leest hieruit. */
  const tallyRef = useRef<{ anchored: string[]; almost: number; missed: Set<string> }>({
    anchored: [], almost: 0, missed: new Set(),
  });
  const [tally, setTally] = useState<SessionTally | null>(null);

  /** Hoeveel woorden er wankel stonden toen de sessie begon. */
  const lapsedBeforeRef = useRef<number | null>(null);
  useEffect(() => {
    if (lapsedBeforeRef.current === null && words.length > 0) {
      lapsedBeforeRef.current = countStates(words, fsrsStates, today).lapsed;
    }
  }, [words, fsrsStates, today]);

  useEffect(() => { currentIndexRef.current = currentIndex; }, [currentIndex]);
  useEffect(() => { queueRef.current        = queue;        }, [queue]);
  useEffect(() => { pendingPoolRef.current  = pendingPool;  }, [pendingPool]);

  // ─── Luisteren tijdelijk uit ────────────────────────────────────────────
  const [listeningMutedUntil, setListeningMutedUntil] = useState<number | null>(() => {
    const stored = sessionStorage.getItem('listeningMutedUntil');
    if (!stored) return null;
    const until = parseInt(stored, 10);
    return until > Date.now() ? until : null;
  });
  const isListeningMuted = listeningMutedUntil !== null && listeningMutedUntil > Date.now();

  const muteListening = useCallback(() => {
    const until = Date.now() + 30 * 60 * 1000;
    setListeningMutedUntil(until);
    sessionStorage.setItem('listeningMutedUntil', String(until));
  }, []);

  /** Is luisteren gedempt, wijk dan uit naar meerkeuze — niet naar typen. */
  const effectiveMode = useCallback((item: QueuedWord): FsrsMode =>
    item.mode === 'listen_type' && isListeningMuted ? 'mc' : item.mode,
  [isListeningMuted]);

  const currentItem = queue[currentIndex];
  const mode: FsrsMode = currentItem ? effectiveMode(currentItem) : 'typed_nl_it';

  useEffect(() => {
    if (!currentItem) return;
    cardStartTimeRef.current  = Date.now();
    firstKeystrokeRef.current = null;
  }, [currentItem?.cardId, mode]);

  /**
   * Elke wijziging van het invoerveld loopt hierlangs, zodat de eerste aanslag
   * één plek heeft om vastgelegd te worden. Ook een accentknop telt mee: die
   * zet net zo goed een teken in het veld.
   */
  const handleTypeAnswer = useCallback((value: string) => {
    if (firstKeystrokeRef.current === null && value.length > 0) {
      firstKeystrokeRef.current = Date.now();
    }
    setTypedAnswer(value);
  }, []);

  /** Denktijd op dit moment, of null als er nog niets is ingetypt. */
  const thinkMsNow = useCallback((): number | null =>
    firstKeystrokeRef.current === null
      ? null
      : firstKeystrokeRef.current - cardStartTimeRef.current,
  []);

  // ─── Betekenis en opties per kaart ──────────────────────────────────────
  const activeMeaning = useMemo(() => {
    if (!currentItem) return '';
    const parts = splitTranslations(currentItem.word.translation);
    return parts.length <= 1 ? currentItem.word.translation : parts[Math.floor(Math.random() * parts.length)];
  }, [currentItem?.cardId, currentItem?.mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeMeaningRef = useRef(activeMeaning);
  useEffect(() => { activeMeaningRef.current = activeMeaning; }, [activeMeaning]);

  const mcOptions = useMemo(() => {
    if (!currentItem || mode !== 'mc') return [];
    return generateMCOptions({ ...currentItem.word, translation: activeMeaning }, words);
  }, [currentItem?.cardId, mode, words, activeMeaning]);

  // ─── Wegschrijven ───────────────────────────────────────────────────────

  const persistReview = useCallback(async (
    item: QueuedWord, grade: number, usedMode: FsrsMode,
    responseMs: number | null, thinkMs: number | null,
  ) => {
    const existing = startingState(fsrsStates[item.cardId] ?? {}, usedMode);
    const { newState, logPartial } = reviewCard(existing, grade, today);

    // Een woord dat nu pas de verankerdrempel passeert, telt als vast geworden.
    if ((existing.stability ?? 0) < ANCHOR_DAYS && (newState.stability ?? 0) >= ANCHOR_DAYS) {
      tallyRef.current.anchored.push(stripAnnotations(item.word.original));
    }

    await upsertFsrsState(item.cardId, usedMode, newState);
    await addReviewLog({
      ...logPartial,
      cardId: item.cardId, mode: usedMode, responseMs, thinkMs,
      inputMedium: detectInputMedium(),
    });

    const allStates = { ...(fsrsStates[item.cardId] ?? {}), [usedMode]: newState };
    const maxStability = Math.max(0, ...FSRS_MODES.map(m => allStates[m]?.stability ?? 0));
    const newStatus: Word['status'] =
      maxStability >= 21 ? 'stable' :
      maxStability >= 7  ? 'review' :
      maxStability > 0   ? 'learning' : 'new';

    await updateWord(item.cardId, {
      status: newStatus,
      lastReview: newState.lastReviewedAt ?? undefined,
      consecutiveErrors: grade === GRADE.FORGOT ? (item.word.consecutiveErrors ?? 0) + 1 : 0,
    });
  }, [fsrsStates, today, upsertFsrsState, addReviewLog, updateWord]);

  // Via een ref: anders ruimt een herrender van de store het effect hieronder op
  // en wordt de les halverwege als afgebroken weggeschreven.
  const addSessionRef = useRef(addSession);
  addSessionRef.current = addSession;

  const saveSession = useCallback((finished: boolean): SessionTally | null => {
    if (sessionSavedRef.current) return null;

    const results = wordResultsRef.current;
    if (results.size === 0) return null;

    sessionSavedRef.current = true;
    const correct = [...results.values()].filter(Boolean).length;
    const seconds = Math.round((Date.now() - sessionStartRef.current) / 1000);

    void addSessionRef.current({
      date:         new Date().toISOString(),
      wordsStudied: results.size,
      correct,
      incorrect:    results.size - correct,
      duration:     seconds,
      kind:         'words',
      completed:    finished || results.size >= COUNTS_AS_LESSON,
    });

    const { anchored, almost, missed } = tallyRef.current;
    return {
      words: results.size, firstTry: results.size - missed.size, anchored, almost,
      minutes: Math.max(1, Math.round(seconds / 60)),
    };
  }, []);

  // Stopt de gebruiker halverwege, dan telt die sessie nog steeds mee.
  useEffect(() => {
    const flush = () => { saveSession(false); };
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [saveSession]);

  const moveToNext = useCallback(() => {
    setTypedAnswer('');
    firstKeystrokeRef.current = null;
    setSelectedMC(null);
    setPending(null);
    setCorrected(false);
    setFlash(false);
    setIntervalNote(null);

    const idx  = currentIndexRef.current;
    let   q    = queueRef.current;
    const pool = pendingPoolRef.current;

    const atEnd     = idx >= q.length - 1;
    const readyItem = pool.find(p => atEnd || idx - p.addedAtIndex >= MIN_SPACING);
    if (readyItem) {
      const remaining = q.length - 1 - idx;
      const offset    = 1 + (remaining > 1 ? Math.floor(Math.random() * Math.min(3, remaining)) : 0);
      const newQueue  = [...q];
      newQueue.splice(idx + offset, 0, readyItem.item);
      const newPool = pool.filter(p => p !== readyItem);
      queueRef.current       = newQueue;
      pendingPoolRef.current = newPool;
      setQueue(newQueue);
      setPendingPool(newPool);
      q = newQueue;
    }

    if (idx < q.length - 1) {
      setCurrentIndex(prev => prev + 1);
      return;
    }

    const totals = saveSession(true);
    if (totals) setTally(totals);
    setCurrentIndex(q.length);
  }, [saveSession]);

  const queueFollowUp = useCallback((item: QueuedWord) => {
    const entry = { item, addedAtIndex: currentIndexRef.current };
    pendingPoolRef.current = [...pendingPoolRef.current, entry];
    setPendingPool(prev => [...prev, entry]);
  }, []);

  // ─── Beoordelen ─────────────────────────────────────────────────────────

  const evaluateTyped = useCallback((
    input: string, word: Word, usedMode: FsrsMode,
  ): MatchResult => {
    if (usedMode === 'typed_nl_it') {
      return fuzzyMatchWithAlternatives(input, word.original, findSynonymOriginals(word, words));
    }
    if (usedMode === 'typed_it_nl' || usedMode === 'mc') {
      return fuzzyMatch(input, word.translation);
    }
    return fuzzyMatch(input, word.original);
  }, [words]);

  /**
   * Wanneer telt de klok niet mee?
   *
   * `repeat` — het woord kwam in deze sessie al langs, dus het antwoord komt uit
   * het werkgeheugen. `firstReview` — dit is de allereerste beurt in deze modus,
   * en dan zet de beoordeling niet een stap maar het startpunt; die ankers
   * liggen zo ver uit elkaar dat één blootstelling er te weinig bewijs voor is.
   */
  const speedContext = useCallback((cardId: string, usedMode: FsrsMode) => ({
    repeat:      wordResultsRef.current.has(cardId),
    firstReview: startingState(fsrsStates[cardId] ?? {}, usedMode).stability === null,
  }), [fsrsStates]);

  /**
   * Beoordelen en wegschrijven — meteen bij het antwoord.
   *
   * Bewust los van het opschuiven van de wachtrij. Dat gebeurt bij een goed
   * antwoord pas een seconde later, zodat de flits en het briefje te zien zijn;
   * hing het wegschrijven daaraan vast, dan beloofde het scherm "+3 dagen"
   * terwijl er in dat gat nog niets onderweg was.
   */
  const record = useCallback((
    item: QueuedWord, usedMode: FsrsMode, kind: 'mc' | 'typed',
    result: MatchResult, responseMs: number | null, thinkMs: number | null,
  ) => {
    const grade = gradeForAnswer(
      kind === 'mc' ? 'mc' : usedMode, result, thinkMs,
      speedContext(item.cardId, usedMode),
    );

    if (result === 'almost') tallyRef.current.almost++;
    if (result !== 'correct') tallyRef.current.missed.add(item.cardId);

    void persistReview(item, grade, usedMode, responseMs, thinkMs);
    wordResultsRef.current.set(item.cardId, result === 'correct');
  }, [persistReview, speedContext]);

  /** De wachtrij opschuiven, inclusief wat er in deze sessie nog terug moet. */
  const advance = useCallback((
    item: QueuedWord, usedMode: FsrsMode, result: MatchResult,
  ) => {
    // Een geslaagde kennismaking wordt in dezelfde sessie omgezet in productie.
    const introduced = usedMode === 'mc' || usedMode === 'listen_type';
    if (introduced && result === 'correct') {
      queueFollowUp({ cardId: item.cardId, mode: 'typed_nl_it', dueDate: null, word: item.word });
    }

    // Bij fout: één herkansing later in deze sessie.
    const retryKey = item.cardId + usedMode;
    if (result === 'wrong' && !retriedCardsRef.current.has(retryKey)) {
      retriedCardsRef.current.add(retryKey);
      queueFollowUp(item);
    }

    moveToNext();
  }, [queueFollowUp, moveToNext]);

  const commit = useCallback((
    item: QueuedWord, usedMode: FsrsMode, kind: 'mc' | 'typed',
    result: MatchResult, responseMs: number | null, thinkMs: number | null,
  ) => {
    record(item, usedMode, kind, result, responseMs, thinkMs);
    advance(item, usedMode, result);
  }, [record, advance]);

  const pause = useCallback((
    item: QueuedWord, usedMode: FsrsMode, kind: 'mc' | 'typed',
    input: string, result: MatchResult, responseMs: number | null, thinkMs: number | null,
  ) => {
    setPending({ item, usedMode, kind, input, result, responseMs, thinkMs });
  }, []);

  const handleSubmitAnswer = useCallback(() => {
    if (!currentItem || !typedAnswer.trim()) return;

    const usedMode   = effectiveMode(currentItem);
    const result     = evaluateTyped(typedAnswer, currentItem.word, usedMode);
    const responseMs = Date.now() - cardStartTimeRef.current;
    const thinkMs    = thinkMsNow();

    if (result === 'correct') {
      // Geen feedbackscherm: het veld kleurt kort groen en er komt een briefje op
      // met wanneer dit woord terugkomt — hoe vlotter je was, hoe verder weg.
      const grade = gradeForAnswer(
        usedMode, result, thinkMs, speedContext(currentItem.cardId, usedMode),
      );
      setFlash(true);
      setTimeout(() => setFlash(false), FLASH_MS);

      // Luisteren is een kennismaking: dat woord komt verderop in deze sessie
      // terug als typoefening, dus een belofte in dagen zou er onwaar zijn.
      if (usedMode !== 'listen_type') {
        const existing = startingState(fsrsStates[currentItem.cardId] ?? {}, usedMode);
        const days     = previewInterval(existing, grade, today);
        setIntervalNote({ text: intervalShort(days), tone: intervalTone(days) });
      }

      // Eerst wegschrijven, dan pas kijken: de seconde hierna is voor de flits
      // en het briefje, niet om de beoordeling op te houden.
      record(currentItem, usedMode, 'typed', result, responseMs, thinkMs);
      setTimeout(() => advance(currentItem, usedMode, result), HOLD_MS);
      return;
    }
    pause(currentItem, usedMode, 'typed', typedAnswer, result, responseMs, thinkMs);
  }, [currentItem, typedAnswer, effectiveMode, evaluateTyped, record, advance, pause,
      fsrsStates, today, thinkMsNow, speedContext]);

  const handleSkip = useCallback(() => {
    if (!currentItem) return;
    pause(currentItem, effectiveMode(currentItem), 'typed', '', 'wrong', null, null);
  }, [currentItem, effectiveMode, pause]);

  const mcCorrect = activeMeaning.replace(/\s*\([^)]+\)/g, '').trim();

  const handleMCAnswer = useCallback((selected: string) => {
    if (!currentItem || selectedMC !== null) return;
    setSelectedMC(selected);

    const isCorrect = selected === activeMeaningRef.current.replace(/\s*\([^)]+\)/g, '').trim();
    if (isCorrect) {
      // `effectiveMode`, niet `currentItem.mode`: staat luisteren gedempt, dan
      // zie je een meerkeuzekaart en hoort de state daar ook onder te landen.
      const usedMode = effectiveMode(currentItem);
      record(currentItem, usedMode, 'mc', 'correct', null, null);
      setTimeout(() => advance(currentItem, usedMode, 'correct'), 700);
      return;
    }
    setTimeout(
      () => pause(currentItem, effectiveMode(currentItem), 'mc', selected, 'wrong', null, null),
      700,
    );
  }, [currentItem, selectedMC, record, advance, pause, effectiveMode]);

  const handleContinue = useCallback(() => {
    if (!pending) return;
    commit(pending.item, pending.usedMode, pending.kind, pending.result,
           pending.responseMs, pending.thinkMs);
  }, [pending, commit]);

  const handleMarkCorrect = useCallback(() => {
    if (!pending) return;
    commit(pending.item, pending.usedMode, pending.kind, 'correct',
           pending.responseMs, pending.thinkMs);
  }, [pending, commit]);

  /** Sla een correctie op en herbeoordeel het lopende antwoord meteen. */
  const applyCorrection = useCallback((cardId: string, original: string, translation: string) => {
    if (!original || !translation) return;
    void updateWord(cardId, { original, translation });
    setQueue(prev => prev.map(item =>
      item.cardId === cardId ? { ...item, word: { ...item.word, original, translation } } : item,
    ));
  }, [updateWord]);

  const handleSaveCorrection = useCallback((original: string, translation: string) => {
    if (!pending) return;
    applyCorrection(pending.item.cardId, original, translation);

    const word = { ...pending.item.word, original, translation };
    setPending({
      ...pending,
      item:   { ...pending.item, word },
      result: evaluateTyped(pending.input, word, pending.usedMode),
    });
    setCorrected(true);
  }, [pending, applyCorrection, evaluateTyped]);

  // ─── Render ─────────────────────────────────────────────────────────────

  const overview = useMemo(
    () => buildOverview(words, fsrsStates, sessions, reviewLogs, today),
    [words, fsrsStates, sessions, reviewLogs, today],
  );

  /** Wat er ná deze sessie nog te doen valt; alles wat due was is nu vooruitgeschoven. */
  const aheadCount = useMemo(
    () => buildSession(
      Object.fromEntries(words.map(w => [w.id, fsrsStates[w.id] ?? {}])),
      today,
      stats.dailyGoal,
    ).length,
    [words, fsrsStates, today, stats.dailyGoal],
  );

  const startAnotherRound = useCallback(() => {
    wordResultsRef.current.clear();
    retriedCardsRef.current.clear();
    tallyRef.current = { anchored: [], almost: 0, missed: new Set() };
    sessionSavedRef.current = false;
    sessionStartRef.current = Date.now();
    lapsedBeforeRef.current = null;
    setTally(null);
    setPendingPool([]);
    setCurrentIndex(0);
    setInitialized(false);
  }, []);

  const close = () => navigate('/');

  if (!loading && words.length === 0) {
    return (
      <Screen>
        <BackHeader onBack={close} title="Parole" label="Vandaag" />
        <Notice title="Nog geen woorden" action={<Button onClick={() => navigate('/toevoegen')}>Woorden toevoegen</Button>}>
          Voeg een paar woorden toe, dan staat hier je eerste les klaar.
        </Notice>
      </Screen>
    );
  }

  if (initialized && queue.length === 0) {
    return (
      <Screen>
        <BackHeader onBack={close} title="Parole" label="Vandaag" />
        <Notice title="Niets te herhalen vandaag" action={<Button onClick={() => navigate('/grammatica')}>Naar grammatica</Button>}>
          {overview.dueTomorrow > 0
            ? `Morgen ${overview.dueTomorrow === 1 ? 'komt er 1 woord' : `komen er ${overview.dueTomorrow} woorden`} terug.`
            : 'Nieuwe woorden toevoegen kan altijd.'}
        </Notice>
      </Screen>
    );
  }

  if (currentIndex >= queue.length && queue.length > 0 && tally) {
    return (
      <SessionEnd
        tally={tally}
        counts={overview.counts}
        lapsedBefore={lapsedBeforeRef.current ?? overview.counts.lapsed}
        dueTomorrow={overview.dueTomorrow}
        aheadCount={aheadCount}
        onWorkAhead={startAnotherRound}
      />
    );
  }

  if (!currentItem) {
    return <SessionScreen line={PAROLE} onClose={close} board={<div className="h-24" role="status" aria-label="Laden" />} />;
  }

  const displayWord = { ...currentItem.word, translation: activeMeaning };
  const frame: SessionFrame = { position: currentIndex + 1, total: queue.length, onClose: close };

  if (editOpen) {
    return (
      <WordScreen
        frame={frame} label="Woord aanpassen"
        prompt={mode === 'typed_nl_it'
          ? <DutchPrompt text={formatTranslationsClean(currentItem.word.translation)} />
          : <ItalianPrompt word={currentItem.word.original} />}
      >
        <CorrectionEditor
          word={currentItem.word}
          input={typedAnswer}
          typedDutch={mode === 'typed_it_nl'}
          showUseMyAnswer={typedAnswer.trim().length > 0}
          onCancel={() => setEditOpen(false)}
          onSave={(original, translation) => {
            applyCorrection(currentItem.cardId, original, translation);
            setEditOpen(false);
          }}
        />
      </WordScreen>
    );
  }

  if (pending) {
    const existing = startingState(fsrsStates[pending.item.cardId] ?? {}, pending.usedMode);
    const grade = gradeForAnswer(
      pending.kind === 'mc' ? 'mc' : pending.usedMode,
      pending.result, pending.thinkMs,
      speedContext(pending.item.cardId, pending.usedMode),
    );

    return (
      <FeedbackCard
        frame={frame}
        word={pending.item.word}
        input={pending.input}
        mode={pending.usedMode as 'mc' | 'typed_nl_it' | 'typed_it_nl' | 'listen_type'}
        result={pending.result}
        responseMs={pending.responseMs}
        intervalDays={previewInterval(existing, grade, today)}
        corrected={corrected}
        onSave={handleSaveCorrection}
        onMarkCorrect={handleMarkCorrect}
        onContinue={handleContinue}
      />
    );
  }

  if (mode === 'mc') {
    return (
      <IntroCard
        frame={frame}
        word={displayWord}
        options={mcOptions}
        selected={selectedMC}
        correct={mcCorrect}
        onSelect={handleMCAnswer}
        onEdit={() => setEditOpen(true)}
      />
    );
  }
  if (mode === 'listen_type') {
    return (
      <ListeningCard
        frame={frame}
        word={currentItem.word}
        typedAnswer={typedAnswer}
        onTypeAnswer={handleTypeAnswer}
        onSubmit={handleSubmitAnswer}
        onSkip={handleSkip}
        onMute={muteListening}
        flash={flash}
      />
    );
  }
  return (
    <ProductionCard
      frame={frame}
      word={mode === 'typed_nl_it' ? displayWord : currentItem.word}
      direction={mode === 'typed_it_nl' ? 'it_nl' : 'nl_it'}
      typedAnswer={typedAnswer}
      onTypeAnswer={handleTypeAnswer}
      onSubmit={handleSubmitAnswer}
      onSkip={handleSkip}
      onEdit={() => setEditOpen(true)}
      flash={flash}
      intervalNote={intervalNote}
    />
  );
}
