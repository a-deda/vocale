import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useGrammar } from '@/components/GrammarProvider';
import { useStore } from '@/components/StoreProvider';
import {
  ANCHOR_DAYS, GRADE, FSRS_MODES,
  gradeForAnswer, intervalShort, intervalTone, previewInterval, reviewCard, startingState,
} from '@/lib/fsrs';
import { detectInputMedium } from '@/lib/input-medium';
import type { FsrsMode } from '@/lib/fsrs';
import { fuzzyMatch, fuzzyMatchWithAlternatives, generateMCOptions } from '@/lib/srs';
import { findSynonymOriginals } from '@/lib/synonyms';
import { formatTranslationsClean, splitTranslations, stripAnnotations } from '@/lib/translation-utils';
import { judgeGap, lemmaKey } from '@/lib/ring/judge';
import type { GapNote } from '@/lib/ring/judge';
import { composeRide } from '@/lib/ring/ride';
import type { Card } from '@/lib/ring/ride';
import { markSeen, readSeen } from '@/lib/ring/seen';
import { surfaceOf } from '@/lib/ring/sentence';
import { ringStop } from '@/lib/ring/stops';
import type { Exercise } from '@/lib/grammar/types';
import { Word } from '@/types/word';
import { BackHeader, Button, Notice, Screen, SessionScreen } from '@/components/vocale/Primitives';
import { PAROLE } from '@/components/tram/lines';
import ProductionCard from '@/components/study/ProductionCard';
import ListeningCard from '@/components/study/ListeningCard';
import IntroCard from '@/components/study/IntroCard';
import SentenceCard from '@/components/study/SentenceCard';
import ExerciseView from '@/components/grammar/ExerciseView';
import CorrectionEditor from '@/components/study/CorrectionEditor';
import FeedbackCard from '@/components/study/FeedbackCard';
import SessionEnd from '@/components/study/SessionEnd';
import type { SessionTally } from '@/components/study/SessionEnd';
import WordScreen, { DutchPrompt, ItalianPrompt } from '@/components/study/WordScreen';
import type { SessionFrame } from '@/components/study/WordScreen';

type MatchResult = 'correct' | 'almost' | 'wrong';
type QueuedWord  = Card & { word: Word };

/** Horen deze twee kaarten bij dezelfde zin op het bord? */
const sameSentence = (a?: Card, b?: Card): boolean =>
  !!a?.stage && a.mode === 'typed_nl_it' && a.stage.sentence.id === b?.stage?.sentence.id && b.mode === 'typed_nl_it';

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

/**
 * Een rit naar één halte. Je eigen woorden staan open in zinnen; een woord dat je
 * miste komt verderop nog een keer los terug. Aan het eind zet je een zin van net
 * weer op volgorde.
 */
export default function Study() {
  const navigate = useNavigate();
  const { halte } = useParams();
  const {
    words, fsrsStates, loading, userId,
    upsertFsrsState, addReviewLog, addSession, updateWord,
  } = useStore();
  const { today, lap, stops, boarding, sentences, sentenceState, retire, route, ai } = useGrammar();

  // ─── Wachtrij ───────────────────────────────────────────────────────────
  const [queue, setQueue]               = useState<QueuedWord[]>([]);
  const [initialized, setInitialized]   = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);

  /** De halte van deze rit. Vast vanaf de start: na afloop wijst de ring al naar de volgende. */
  const [stopKey, setStopKey]   = useState<string | null>(null);
  /** Na de eerste rit gaat het verder waar de ring staat, niet weer naar de halte uit het adres. */
  const onwardRef               = useRef(false);
  const [shunting, setShunting] = useState<Exercise[]>([]);
  const [wagon, setWagon]       = useState(0);

  useEffect(() => {
    // Wachten tot de store klaar is. Arriveren de woorden vóór hun FSRS-states,
    // dan lijkt de hele woordenschat gloednieuw — en overschrijft elke beurt in
    // deze sessie de echte geschiedenis met een verse state.
    if (loading || initialized || words.length === 0 || sentenceState === 'loading') return;

    const stop = !onwardRef.current && stops.some(s => s.key === halte) ? halte! : lap?.next ?? null;
    const wordMap = new Map(words.map(w => [w.id, w]));
    const ride = composeRide({
      picked: boarding(stop), sentences, known: new Set(wordMap.keys()), seen: readSeen(userId), today,
      topic: route.stops.find(s => s.id === 'grammatica')?.construction,
    });

    setQueue(ride.cards.flatMap(card => {
      const word = wordMap.get(card.cardId);
      return word ? [{ ...card, word }] : [];
    }));
    setShunting(ride.shunting);
    setWagon(0);
    setStopKey(stop);
    setInitialized(true);
  }, [loading, words, initialized, today, sentenceState, sentences, stops, halte, lap, boarding, userId, route]);

  // ─── UI-state ───────────────────────────────────────────────────────────
  const [typedAnswer, setTypedAnswer] = useState('');
  const [selectedMC, setSelectedMC]   = useState<string | null>(null);
  const [flash, setFlash]             = useState(false);
  /** "+4 wk" plus de kleursterkte — staat op het veld na een goed antwoord. */
  const [intervalNote, setIntervalNote] = useState<{ text: string; tone: number } | null>(null);
  const [editOpen, setEditOpen]       = useState(false);
  /** De eerste letter is weggegeven; goed is dan bijna goed. */
  const [hinted, setHinted]           = useState(false);
  /** Een ander woord met dezelfde betekenis: niet fout, wel nog een keer. */
  const [synonym, setSynonym]         = useState<string | null>(null);

  /** Gepauzeerd feedbackscherm: de beoordeling wordt pas bij 'Verder' weggeschreven. */
  const [pending, setPending] = useState<{
    item:       QueuedWord;
    usedMode:   FsrsMode;
    kind:       'mc' | 'typed';
    input:      string;
    result:     MatchResult;
    note?:      GapNote;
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
  /** Alle woorden zijn langs geweest; het rangeren erna is toegift. */
  const wordsDoneRef     = useRef(false);
  const stopKeyRef       = useRef(stopKey);
  stopKeyRef.current     = stopKey;

  /** Wat deze sessie opleverde; de eindkaart leest hieruit. */
  const tallyRef = useRef<{ anchored: Map<string, string>; almost: number; missed: Set<string> }>({
    anchored: new Map(), almost: 0, missed: new Set(),
  });
  const [tally, setTally] = useState<SessionTally | null>(null);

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
      tallyRef.current.anchored.set(item.cardId, stripAnnotations(item.word.original));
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
      construction: stopKeyRef.current,
      completed:    finished || wordsDoneRef.current || results.size >= COUNTS_AS_LESSON,
    });

    const { anchored, almost, missed } = tallyRef.current;
    return {
      words: results.size, firstTry: results.size - missed.size, almost, missed: [...missed],
      // Een woord dat eerder terugkomt, is niet in dezelfde adem vast geworden.
      anchored: [...anchored].flatMap(([id, name]) => (missed.has(id) ? [] : [name])),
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
    setHinted(false);
    setSynonym(null);

    const idx  = currentIndexRef.current;
    let   q    = queueRef.current;
    const pool = pendingPoolRef.current;

    const atEnd     = idx >= q.length - 1;
    const readyItem = pool.find(p => atEnd || idx - p.addedAtIndex >= MIN_SPACING);
    if (readyItem) {
      const remaining = q.length - 1 - idx;
      let at          = idx + 1 + (remaining > 1 ? Math.floor(Math.random() * Math.min(3, remaining)) : 0);
      // Een zin op het bord maak je eerst af.
      while (sameSentence(q[at], q[at - 1])) at++;
      const newQueue  = [...q];
      newQueue.splice(at, 0, readyItem.item);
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

    wordsDoneRef.current = true;
    setCurrentIndex(q.length);
  }, []);

  // De rit is klaar als de woorden én de wagons op zijn.
  const wordsLeft = currentIndex < queue.length;
  useEffect(() => {
    if (!initialized || queue.length === 0 || wordsLeft || wagon < shunting.length) return;
    const totals = saveSession(true);
    if (totals) setTally(totals);
  }, [initialized, queue.length, wordsLeft, wagon, shunting.length, saveSession]);

  const queueFollowUp = useCallback((item: QueuedWord) => {
    const entry = { item, addedAtIndex: currentIndexRef.current };
    pendingPoolRef.current = [...pendingPoolRef.current, entry];
    setPendingPool(prev => [...prev, entry]);
  }, []);

  // ─── Beoordelen ─────────────────────────────────────────────────────────

  const bank = useMemo(() => new Set(words.map(w => lemmaKey(w.original))), [words]);

  const evaluateTyped = useCallback((
    input: string, item: QueuedWord, usedMode: FsrsMode,
  ): { result: MatchResult | 'synonym'; note?: GapNote } => {
    const { word, stage } = item;
    if (usedMode === 'typed_nl_it') {
      const synonyms = findSynonymOriginals(word, words);
      return stage
        ? judgeGap(input, surfaceOf(stage.sentence, word.id), word.original, synonyms, bank)
        : { result: fuzzyMatchWithAlternatives(input, word.original, synonyms) };
    }
    return { result: fuzzyMatch(input, usedMode === 'listen_type' ? word.original : word.translation) };
  }, [words, bank]);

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
    if (item.stage) markSeen(userId, item.stage.sentence.id, today);
  }, [persistReview, speedContext, userId, today]);

  /** De wachtrij opschuiven, inclusief wat er in deze sessie nog terug moet. */
  const advance = useCallback((
    item: QueuedWord, usedMode: FsrsMode, result: MatchResult,
  ) => {
    // Een geslaagde kennismaking wordt in dezelfde sessie omgezet in productie.
    const introduced = usedMode === 'mc' || usedMode === 'listen_type';
    if (introduced && result === 'correct') {
      queueFollowUp({ ...item, mode: 'typed_nl_it', dueDate: null });
    }

    // Bij fout: één herkansing later in deze sessie, en dan zonder zin eromheen.
    // De zin ken je inmiddels; het gaat erom dat het woord er ook los uit komt.
    const retryKey = item.cardId + usedMode;
    if (result === 'wrong' && !retriedCardsRef.current.has(retryKey)) {
      retriedCardsRef.current.add(retryKey);
      queueFollowUp(usedMode === 'typed_nl_it' ? { ...item, stage: undefined } : item);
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
    input: string, result: MatchResult, responseMs: number | null, thinkMs: number | null, note?: GapNote,
  ) => {
    setPending({ item, usedMode, kind, input, result, note, responseMs, thinkMs });
  }, []);

  const handleSubmitAnswer = useCallback(() => {
    if (!currentItem || !typedAnswer.trim() || intervalNote || flash) return;

    const usedMode   = effectiveMode(currentItem);
    const { result, note } = evaluateTyped(typedAnswer, currentItem, usedMode);
    if (result === 'synonym') {
      setSynonym(typedAnswer.trim());
      setTypedAnswer('');
      return;
    }
    const responseMs = Date.now() - cardStartTimeRef.current;
    const thinkMs    = thinkMsNow();

    if (result === 'correct') {
      // Geen feedbackscherm: het veld kleurt kort groen en er komt een briefje op
      // met wanneer dit woord terugkomt — hoe vlotter je was, hoe verder weg.
      // Met de eerste letter erbij is goed een halve stap minder.
      const counted: MatchResult = hinted ? 'almost' : 'correct';
      const grade = gradeForAnswer(
        usedMode, counted, thinkMs, speedContext(currentItem.cardId, usedMode),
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
      record(currentItem, usedMode, 'typed', counted, responseMs, thinkMs);
      setTimeout(() => advance(currentItem, usedMode, result), HOLD_MS);
      return;
    }
    pause(currentItem, usedMode, 'typed', typedAnswer, result, responseMs, thinkMs, note);
  }, [currentItem, typedAnswer, effectiveMode, evaluateTyped, record, advance, pause,
      fsrsStates, today, thinkMsNow, speedContext, hinted, intervalNote, flash]);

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

    const item = { ...pending.item, word: { ...pending.item.word, original, translation } };
    const { result, note } = evaluateTyped(pending.input, item, pending.usedMode);
    setPending({ ...pending, item, note, result: result === 'synonym' ? 'almost' : result });
    setCorrected(true);
  }, [pending, applyCorrection, evaluateTyped]);

  /** Een zin die niet klopt gaat eruit; het woord wordt nu los gevraagd, zonder oordeel over dit antwoord. */
  const handleRetire = useCallback((sentenceId: string) => {
    void retire(sentenceId);
    setQueue(prev => prev.map(item =>
      item.stage?.sentence.id === sentenceId ? { ...item, stage: undefined } : item,
    ));
    setShunting(prev => prev.filter(e => e.id !== `w_${sentenceId}`));
    setTypedAnswer('');
    setPending(null);
    setCorrected(false);
    setHinted(false);
    setSynonym(null);
    cardStartTimeRef.current  = Date.now();
    firstKeystrokeRef.current = null;
  }, [retire]);

  // ─── Render ─────────────────────────────────────────────────────────────

  const startAnotherRound = useCallback(() => {
    wordResultsRef.current.clear();
    retriedCardsRef.current.clear();
    tallyRef.current = { anchored: new Map(), almost: 0, missed: new Set() };
    sessionSavedRef.current = false;
    sessionStartRef.current = Date.now();
    wordsDoneRef.current = false;
    onwardRef.current = true;
    pendingPoolRef.current = [];
    setTally(null);
    setPendingPool([]);
    setQueue([]);
    setCurrentIndex(0);
    setInitialized(false);
    if (halte) navigate('/studeren', { replace: true });
  }, [halte, navigate]);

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
        <Notice title="Hier stapt niemand in" action={<Button onClick={() => navigate('/woorden')}>Naar je woorden</Button>}>
          Bij deze halte horen geen woorden. Kies een andere, of voeg er een paar toe.
        </Notice>
      </Screen>
    );
  }

  if (tally) {
    return <SessionEnd tally={tally} stopKey={stopKey} onNextStop={startAnotherRound} />;
  }

  if (initialized && !wordsLeft && wagon < shunting.length) {
    return (
      <ExerciseView
        key={shunting[wagon].id}
        step={{ exercise: shunting[wagon], attempt: 1 }}
        line={PAROLE}
        position={queue.length + wagon + 1} total={queue.length + shunting.length}
        stageLabel="Rangeren"
        aiReady={ai === 'ready'}
        onAnswer={() => setWagon(n => n + 1)}
        onClose={close}
      />
    );
  }

  if (!currentItem) {
    return <SessionScreen line={PAROLE} onClose={close} board={<div className="h-24" role="status" aria-label="Laden" />} />;
  }

  const displayWord = { ...currentItem.word, translation: activeMeaning };
  const frame: SessionFrame = {
    position: currentIndex + 1, total: queue.length + shunting.length, onClose: close,
    stop: ringStop(stopKey)?.name,
  };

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
        stage={pending.usedMode === 'typed_nl_it' ? pending.item.stage : undefined}
        note={pending.note}
        onRetire={pending.item.stage && (() => handleRetire(pending.item.stage!.sentence.id))}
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
        stage={currentItem.stage}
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
  if (mode === 'typed_nl_it' && currentItem.stage) {
    return (
      <SentenceCard
        frame={frame}
        word={currentItem.word}
        stage={currentItem.stage}
        typedAnswer={typedAnswer}
        onTypeAnswer={handleTypeAnswer}
        onSubmit={handleSubmitAnswer}
        onSkip={handleSkip}
        hinted={hinted}
        onHint={() => setHinted(true)}
        synonym={synonym}
        flash={flash}
        intervalNote={intervalNote}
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
