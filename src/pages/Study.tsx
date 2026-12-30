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
import { fuzzyMatch, generateMCOptions } from '@/lib/srs';
import { findSynonymOriginals } from '@/lib/synonyms';
import { formatTranslationsClean, splitTranslations, stripAnnotations } from '@/lib/translation-utils';
import { judgeGap, judgeLoose, lemmaKey, typedOut } from '@/lib/ring/judge';
import type { GapNote } from '@/lib/ring/judge';
import { DAY_POINTS, GRAMMAR_SIZE, planRide, RIDE_POINTS, timeForExercise } from '@/lib/ring/legs';
import type { Leg, RideKind } from '@/lib/ring/legs';
import { grammarFromSentences } from '@/lib/ring/grammar';
import { sameSentence } from '@/lib/ring/ride';
import type { Card } from '@/lib/ring/ride';
import { markSeen, readSeen } from '@/lib/ring/seen';
import { surfaceOf } from '@/lib/ring/sentence';
import { ringStop } from '@/lib/ring/stops';
import { construction as info } from '@/lib/grammar/constructions';
import type { ConstructionId } from '@/lib/grammar/constructions';
import type { Step } from '@/lib/grammar/player';
import { pickForTopic } from '@/lib/grammar/session';
import type { Exercise } from '@/lib/grammar/types';
import { useBank } from '@/lib/grammar/use-bank';
import { DAY_RIDE } from '@/lib/route';
import { useBack } from '@/lib/use-back';
import { Word } from '@/types/word';
import { BackHeader, Button, Notice, Screen, SessionScreen } from '@/components/vocale/Primitives';
import { LEZIONE, lineOfConstruction, PAROLE } from '@/components/tram/lines';
import ProductionCard from '@/components/study/ProductionCard';
import ListeningCard from '@/components/study/ListeningCard';
import IntroCard from '@/components/study/IntroCard';
import QuickCard from '@/components/study/QuickCard';
import type { Passed } from '@/components/study/QuickCard';
import SentenceCard from '@/components/study/SentenceCard';
import ExerciseView from '@/components/grammar/ExerciseView';
import TheoryView from '@/components/grammar/TheoryView';
import CorrectionEditor from '@/components/study/CorrectionEditor';
import FeedbackCard from '@/components/study/FeedbackCard';
import SessionEnd from '@/components/study/SessionEnd';
import type { SessionTally } from '@/components/study/SessionEnd';
import Station from '@/components/study/Station';
import { LEG_TEXT } from '@/components/study/leg-text';
import WordScreen, { DutchPrompt, ItalianPrompt } from '@/components/study/WordScreen';
import type { SessionFrame } from '@/components/study/WordScreen';

type MatchResult = 'correct' | 'almost' | 'wrong';
type QueuedWord  = Card & { word: Word };

/** Minimaal aantal kaarten tussen een kennismaking en de getypte herhaling. */
const MIN_SPACING = 3;
/** In de snelrit is dat zo voorbij; daar moet er meer tussen. */
const QUICK_SPACING = 8;
/** Zoveel gemiste woorden uit eerdere stukken rijden mee in de snelrit. */
const SECOND_CHANCES = 6;
/**
 * Een goed antwoord: veld en briefje komen tegelijk op. De flits is kort, zodat
 * het veld alweer wit is tegen de tijd dat het briefje op volle sterkte staat.
 */
const FLASH_MS = 200;
const HOLD_MS  = 1000;
/** Wie zo snel typt, was nog met het vorige woord bezig. */
const TOO_FAST_MS = 250;
/** Stop je eerder, dan telt de les vanaf zoveel woorden nog steeds voor je reeks. */
const COUNTS_AS_LESSON = 8;

/** Zoveel oefeningen maken van een afgebroken stuk toch een les. */
const EXERCISES_COUNT = 5;
/** Langer stilstaan dan dit is weggelopen, geen studietijd. */
const MAX_STEP_MS = 180_000;
/** Minder antwoorden dan dit zeggen niets over een constructie. */
const MIN_FOR_PLANNING = 3;

/** Een zin op volgorde zetten is toegift: daar houden we niets van bij. */
const isWagon = (e: Exercise): boolean => e.id.startsWith('w_');

/** Wat een stuk van de rit opleverde. `seen` zijn alleen woorden die deze rit nog niet langs waren. */
interface LegScore {
  seen: Set<string>;
  missed: Set<string>;
  anchored: Map<string, string>;
  almost: number;
  /** Eerste antwoorden op de oefeningen tussen de woorden door. */
  exercises: { construction: ConstructionId | null; correct: boolean }[];
  exerciseMs: number;
}

interface LegResult extends Omit<SessionTally, 'minutes'> { seconds: number }

const emptyScore = (): LegScore => ({ seen: new Set(), missed: new Set(), anchored: new Map(), almost: 0, exercises: [], exerciseMs: 0 });

const total = (results: LegResult[]): SessionTally => ({
  words:    results.reduce((n, r) => n + r.words, 0),
  firstTry: results.reduce((n, r) => n + r.firstTry, 0),
  almost:   results.reduce((n, r) => n + r.almost, 0),
  missed:   results.flatMap(r => r.missed),
  anchored: results.flatMap(r => r.anchored),
  exercises: results.reduce((n, r) => n + r.exercises, 0),
  exercisesRight: results.reduce((n, r) => n + r.exercisesRight, 0),
  minutes:  Math.max(1, Math.round(results.reduce((n, r) => n + r.seconds, 0) / 60)),
});

const EMPTY: Record<RideKind, [title: string, about: string]> = {
  dag:      ['Nog niets te rijden', 'Voeg een paar woorden toe, dan staat je eerste rit klaar.'],
  les:      ['Niets meer uit je les', 'Er staat niets open uit je laatste les. Na de volgende les ligt hier weer iets klaar.'],
  thema:    ['Nog geen woorden', 'Bij dit thema horen nog geen woorden. Kies een ander, of voeg er een paar toe.'],
  snel:     ['Nog niets voor een snelrit', 'De snelrit neemt woorden mee die je al eens geoefend hebt. Doe eerst de rit van vandaag.'],
  struikel: ['Geen struikelwoorden', 'Er is nu geen woord dat op drie dagen of meer misging.'],
  woord:    ['Dit woord is er niet', 'Misschien is het weggehaald. In je woorden vind je de rest.'],
};

/**
 * Een rit, in stukken van een minuut of drie. Na elk stuk is er een tussenhalte:
 * uitstappen mag, doorrijden ook. Een woord dat je miste komt in hetzelfde stuk
 * nog een keer los terug, en later in de snelrit nog eens. Tussen de woorden door
 * komen oefeningen langs met wat er in je les misging.
 */
export default function Study({ kind = 'dag' }: { kind?: RideKind }) {
  const navigate = useNavigate();
  const { thema, woord } = useParams();
  const back = useBack(kind === 'woord' ? `/woord/${woord}` : '/');
  const {
    words, fsrsStates, loading, userId,
    upsertFsrsState, addReviewLog, addSession, updateWord, stats,
  } = useStore();
  const {
    today, sentences, sentenceState, retire, route, ai, stumbles, stumblesReady, ready, freshLeft,
    heard, missed, lessonSteers, pointsNow, practised, logs, lessonItems, aiItems, addLog, reviewed, topUp,
  } = useGrammar();
  const exerciseBank = useBank();

  // ─── Wachtrij ───────────────────────────────────────────────────────────
  const [queue, setQueue]               = useState<QueuedWord[]>([]);
  const [initialized, setInitialized]   = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);

  /** Oefeningen tussen de woorden door, en waar in de wachtrij de vorige kwam. */
  const [between, setBetween]   = useState<Exercise[]>([]);
  const [asked, setAsked]       = useState(0);
  const [askedAt, setAskedAt]   = useState<number | null>(null);
  /** Oefeningen na de woorden. Wat misging sluit achteraan nog een keer aan. */
  const [steps, setSteps]       = useState<Step[]>([]);
  const [stepIndex, setStepIndex] = useState(0);
  /** Bij een nieuw onderwerp komt eerst de uitleg. */
  const [theory, setTheory]     = useState(false);
  /** De uitleg erbij gepakt, midden in een oefening. */
  const [peek, setPeek]         = useState(false);

  /** De hele rit, stuk voor stuk, en in welk stuk je zit. */
  const [legs, setLegs]         = useState<Leg[]>([]);
  const [leg, setLeg]           = useState(0);
  const legIndexRef             = useRef(0);
  /** Je staat bij een tussenhalte; dit leverde het stuk op. */
  const [station, setStation]   = useState<SessionTally | null>(null);
  const resultsRef              = useRef<LegResult[]>([]);

  /** Zet een stuk klaar. In een snelrit rijden ook de woorden mee die je eerder in deze rit miste. */
  const loadLeg = useCallback((plan: Leg[], index: number) => {
    const wordMap = new Map(words.map(w => [w.id, w]));
    const cards = [...plan[index].cards];
    if (plan[index].form === 'snel') {
      const again = [...new Set(resultsRef.current.flatMap(r => r.missed))].slice(-SECOND_CHANCES);
      again.forEach((cardId, i) => {
        const at = Math.min(cards.length, 3 + i * 4);
        cards.splice(at, 0, { cardId, mode: 'typed_nl_it', dueDate: null, quick: true });
      });
    }
    setQueue(cards.flatMap(card => {
      const word = wordMap.get(card.cardId);
      return word ? [{ ...card, word }] : [];
    }));
    setBetween(plan[index].between);
    setAsked(0);
    setAskedAt(null);
    setSteps(plan[index].after.map(exercise => ({ exercise, attempt: 1 })));
    setStepIndex(0);
    setTheory(!!plan[index].topic?.first);
    setPeek(false);
    setCurrentIndex(0);
    setLeg(index);
    legIndexRef.current = index;
  }, [words]);

  useEffect(() => {
    // Wachten tot de store klaar is. Arriveren de woorden vóór hun FSRS-states,
    // dan lijkt de hele woordenschat gloednieuw — en overschrijft elke beurt in
    // deze sessie de echte geschiedenis met een verse state.
    if (loading || initialized || words.length === 0 || sentenceState === 'loading') return;
    if (kind !== 'woord' && !stumblesReady) return;
    // De dagrit en de lesrit hebben je lessen nodig, en de dagrit ook de oefenbank.
    if ((kind === 'dag' || kind === 'les') && !ready) return;
    if (kind === 'dag' && !exerciseBank) return;

    const { topic } = route;
    const first = !practised.includes(topic.id);
    const plan = planRide({
      kind, words, states: fsrsStates, today, stumbles, wordId: woord, theme: thema,
      goal: stats.dailyGoal, fresh: freshLeft,
      heard: kind === 'les' || lessonSteers ? heard : undefined,
      missed: kind === 'les' || lessonSteers ? missed : undefined,
      points: kind === 'dag' ? pointsNow().slice(0, DAY_POINTS) : kind === 'les' ? pointsNow().slice(0, RIDE_POINTS) : [],
      grammar: kind === 'dag' && !topic.done && exerciseBank && exerciseBank !== 'failed' ? {
        id: topic.id, first, waits: topic.waits,
        exercises: pickForTopic(topic.id, {
          pool: [...exerciseBank.BANK_EXERCISES, ...lessonItems, ...aiItems, ...grammarFromSentences(sentences)], logs,
        }, GRAMMAR_SIZE, first),
      } : null,
      sentences, seen: readSeen(userId),
    });

    setLegs(plan);
    if (plan.length > 0) loadLeg(plan, 0);
    setInitialized(true);
  }, [loading, words, fsrsStates, initialized, today, sentenceState, sentences, thema, woord, kind, userId, route,
      stumbles, stumblesReady, ready, exerciseBank, practised, stats.dailyGoal, freshLeft, heard, missed, lessonSteers, pointsNow,
      lessonItems, aiItems, logs, loadLeg]);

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
  /** Snelrit: het woord dat net goed ging. */
  const [passed, setPassed]           = useState<Passed | null>(null);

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
  const legStartRef      = useRef(Date.now());
  const currentIndexRef  = useRef(currentIndex);
  const queueRef         = useRef(queue);
  const pendingPoolRef   = useRef(pendingPool);
  const retriedCardsRef  = useRef(new Set<string>());
  /** Alles wat deze rit al langskwam: een tweede beurt komt uit het werkgeheugen. */
  const rideSeenRef      = useRef(new Set<string>());
  const scoreRef         = useRef(emptyScore());
  const savedRef         = useRef(false);
  const endedRef         = useRef(false);
  /** Alle woorden zijn langs geweest; de rest van het stuk is toegift. */
  const wordsDoneRef     = useRef(false);
  const legsRef          = useRef(legs);
  legsRef.current        = legs;

  /** Snelrit: hoeveel er achter elkaar meteen goed gingen, en of er een ander lidwoord stond. */
  const runRef           = useRef(0);
  const slipRef          = useRef(false);
  /**
   * Het vorige antwoord. Toetsenborden die een woord nog aan het samenstellen
   * zijn (Gboard) plakken het soms voor de eerste letters van het volgende.
   */
  const echoRef          = useRef<string | null>(null);

  /** De rit is klaar; de eindkaart leest hieruit. */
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
  }, [currentIndex, leg, currentItem?.cardId, mode]);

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
      scoreRef.current.anchored.set(item.cardId, stripAnnotations(item.word.original));
    }

    // Samen, niet na elkaar: zonder verbinding duurt het eerste seconden, en wie
    // dan de app sluit, zou het tweede niet eens in de wachtrij hebben gezet.
    await Promise.all([
      upsertFsrsState(item.cardId, usedMode, newState),
      addReviewLog({
        ...logPartial,
        cardId: item.cardId, mode: usedMode, responseMs, thinkMs,
        inputMedium: detectInputMedium(),
      }),
    ]);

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

  const resultOf = useCallback((): LegResult => {
    const { seen, missed, anchored, almost, exercises } = scoreRef.current;
    return {
      words: seen.size, firstTry: seen.size - missed.size, almost, missed: [...missed],
      // Een woord dat eerder terugkomt, is niet in dezelfde adem vast geworden.
      anchored: [...anchored].flatMap(([id, name]) => (missed.has(id) ? [] : [name])),
      exercises: exercises.length, exercisesRight: exercises.filter(e => e.correct).length,
      seconds: Math.round((Date.now() - legStartRef.current) / 1000),
    };
  }, []);

  /**
   * Elk stuk is een eigen sessie: wie bij een tussenhalte uitstapt of de app
   * sluit, is niets kwijt. Woorden en oefeningen gaan los van elkaar weg, zodat
   * je cijfers ze uit elkaar kunnen houden.
   */
  const saveLeg = useCallback((finished: boolean) => {
    const { exercises, exerciseMs, seen } = scoreRef.current;
    if (savedRef.current || seen.size + exercises.length === 0) return;
    savedRef.current = true;
    const { words: studied, firstTry, seconds } = resultOf();
    const date = new Date().toISOString();
    const exerciseSeconds = Math.round(exerciseMs / 1000);
    if (studied > 0) {
      void addSessionRef.current({
        date, wordsStudied: studied, correct: firstTry, incorrect: studied - firstTry,
        duration: Math.max(0, seconds - exerciseSeconds), kind: 'words',
        // Alleen het eerste stuk zegt welke rit het was.
        construction: legIndexRef.current > 0 ? null : kind === 'dag' ? DAY_RIDE : kind === 'thema' ? thema ?? null : null,
        // Eén woord nakijken is geen les.
        completed: kind !== 'woord' && (finished || wordsDoneRef.current || studied >= COUNTS_AS_LESSON),
      });
    }
    if (exercises.length > 0) {
      const right = exercises.filter(e => e.correct).length;
      const topic = legsRef.current[legIndexRef.current]?.topic?.id ?? null;
      void addSessionRef.current({
        date, wordsStudied: exercises.length, correct: right, incorrect: exercises.length - right,
        duration: exerciseSeconds, kind: topic ? 'grammar' : 'lesson', construction: topic,
        completed: finished || exercises.length >= EXERCISES_COUNT,
      });
    }
  }, [resultOf, kind, thema]);

  // Stopt de gebruiker halverwege, dan telt die sessie nog steeds mee.
  useEffect(() => {
    const flush = () => { saveLeg(false); };
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [saveLeg]);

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
    slipRef.current = false;

    const idx  = currentIndexRef.current;
    let   q    = queueRef.current;
    const pool = pendingPoolRef.current;

    const atEnd     = idx >= q.length - 1;
    const readyItem = pool.find(p => atEnd || idx - p.addedAtIndex >= (p.item.quick ? QUICK_SPACING : MIN_SPACING));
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

  // ─── Oefeningen tussen de woorden ───────────────────────────────────────

  const wordsLeft = currentIndex < queue.length;
  /** Wat er nu aan de beurt is naast de woorden; null als er een woord op het bord staat. */
  const step: Step | null = useMemo(() => {
    if (!initialized) return null;
    if (asked < between.length && (!wordsLeft || timeForExercise(queue, currentIndex, askedAt))) {
      return { exercise: between[asked], attempt: 1 };
    }
    return wordsLeft ? null : steps[stepIndex] ?? null;
  }, [initialized, asked, between, wordsLeft, queue, currentIndex, askedAt, steps, stepIndex]);

  const stepStartRef = useRef(Date.now());
  useEffect(() => { stepStartRef.current = Date.now(); }, [step?.exercise.id, step?.attempt, theory]);

  const handleExercise = useCallback((correct: boolean, answer: string, responseMs: number) => {
    if (!step) return;
    const { exercise, attempt } = step;
    if (!isWagon(exercise)) {
      const score = scoreRef.current;
      score.exerciseMs += Math.min(MAX_STEP_MS, Date.now() - stepStartRef.current);
      if (attempt === 1) score.exercises.push({ construction: exercise.construction, correct });
      addLog({
        construction: exercise.construction, exerciseId: exercise.id, source: exercise.source, kind: exercise.kind,
        correct, attempt, answer, responseMs: Math.min(responseMs, MAX_STEP_MS), answeredAt: new Date().toISOString(),
      });
      // Eén keer opnieuw, aan het eind van dit stuk.
      if (!correct && attempt === 1) setSteps(prev => [...prev, { exercise, attempt: 2 }]);
    }
    if (asked < between.length) {
      setAsked(n => n + 1);
      setAskedAt(currentIndex);
    } else {
      setStepIndex(n => n + 1);
    }
    cardStartTimeRef.current = Date.now();
    window.scrollTo(0, 0);
  }, [step, asked, between.length, currentIndex, addLog]);

  /** De planning van het onderwerp bijwerken, en van wat je verder al kende als er genoeg van langskwam. */
  const planGrammar = useCallback((topic: ConstructionId | null) => {
    const by = new Map<ConstructionId, boolean[]>();
    for (const e of scoreRef.current.exercises) {
      if (e.construction) by.set(e.construction, [...(by.get(e.construction) ?? []), e.correct]);
    }
    for (const [id, answers] of by) {
      if (answers.length < MIN_FOR_PLANNING || (id !== topic && !practised.includes(id))) continue;
      reviewed(id, answers.filter(Boolean).length / answers.length);
    }
    if (topic) topUp(topic);
  }, [practised, reviewed, topUp]);

  // Een stuk is klaar als de woorden én de oefeningen op zijn.
  useEffect(() => {
    if (!initialized || legs.length === 0 || theory || wordsLeft || step || endedRef.current) return;
    endedRef.current = true;
    saveLeg(true);
    planGrammar(legs[leg].topic?.id ?? null);
    const result = resultOf();
    resultsRef.current = [...resultsRef.current, result];
    if (leg < legs.length - 1) setStation(total([result]));
    else setTally(total(resultsRef.current));
  }, [initialized, wordsLeft, step, theory, leg, legs, saveLeg, planGrammar, resultOf]);

  const startScore = useCallback(() => {
    scoreRef.current = emptyScore();
    retriedCardsRef.current.clear();
    savedRef.current = false;
    endedRef.current = false;
    wordsDoneRef.current = false;
    legStartRef.current = Date.now();
    pendingPoolRef.current = [];
    runRef.current = 0;
    setPendingPool([]);
    setPassed(null);
    setStation(null);
  }, []);

  const rideOn = useCallback(() => {
    startScore();
    loadLeg(legs, leg + 1);
  }, [startScore, loadLeg, legs, leg]);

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
        : judgeLoose(input, word.original, synonyms);
    }
    return { result: fuzzyMatch(input, usedMode === 'listen_type' ? word.original : word.translation) };
  }, [words, bank]);

  /**
   * Wanneer telt de klok niet mee?
   *
   * `repeat` — het woord kwam in deze rit al langs, dus het antwoord komt uit
   * het werkgeheugen. `firstReview` — dit is de allereerste beurt in deze modus,
   * en dan zet de beoordeling niet een stap maar het startpunt; die ankers
   * liggen zo ver uit elkaar dat één blootstelling er te weinig bewijs voor is.
   */
  const speedContext = useCallback((cardId: string, usedMode: FsrsMode) => ({
    repeat:      rideSeenRef.current.has(cardId),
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

    // Elk woord telt één keer mee, in het stuk waarin het voor het eerst langskwam.
    const score = scoreRef.current;
    if (!rideSeenRef.current.has(item.cardId)) score.seen.add(item.cardId);
    rideSeenRef.current.add(item.cardId);
    if (result === 'almost') score.almost++;
    if (result !== 'correct' && score.seen.has(item.cardId)) score.missed.add(item.cardId);

    void persistReview(item, grade, usedMode, responseMs, thinkMs);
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
    const again = result === 'wrong' || (item.quick && result === 'almost');
    // Struikelwoorden komen toch al twee keer langs.
    const planned = queueRef.current.slice(currentIndexRef.current + 1).some(c => c.cardId === item.cardId);
    if (again && !planned && !retriedCardsRef.current.has(retryKey)) {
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

  // ─── Snelrit ────────────────────────────────────────────────────────────
  // Geen knop en geen pauze. Het nakijken gebeurt bij elke toets.

  const passQuick = useCallback((item: QueuedWord, input: string) => {
    const result: MatchResult = slipRef.current ? 'almost' : 'correct';
    const thinkMs = thinkMsNow();
    runRef.current = result === 'correct' ? runRef.current + 1 : 0;
    setPassed({ original: item.word.original, slipped: slipRef.current, run: runRef.current });
    echoRef.current = input;
    record(item, 'typed_nl_it', 'typed', result, Date.now() - cardStartTimeRef.current,
           thinkMs !== null && thinkMs < TOO_FAST_MS ? null : thinkMs);
    advance(item, 'typed_nl_it', result);
  }, [record, advance, thinkMsNow]);

  const handleQuickType = useCallback((raw: string) => {
    if (!currentItem) return;
    // Het antwoord ligt open en er is niets te typen. Wel onthouden, want een
    // toetsenbord dat nog aan het samenstellen is, plakt het voor het volgende woord.
    if (pending) {
      if (raw) echoRef.current = raw;
      return;
    }
    const echo = echoRef.current;
    // Begint het nieuwe woord echt zo (il settore, il settore sanitario), dan is het geen echo.
    const leaked = echo !== null && raw.startsWith(echo) && !currentItem.word.original.toLowerCase().startsWith(echo.trim().toLowerCase());
    const value = leaked ? raw.slice(echo.length) : raw;
    if (!leaked && raw) echoRef.current = null;
    if (!value.trim()) { setTypedAnswer(''); return; }

    handleTypeAnswer(value);
    const typed = typedOut(value, currentItem.word.original, findSynonymOriginals(currentItem.word, words));
    if (typed === 'article') slipRef.current = true;
    if (typed === 'whole') passQuick(currentItem, value);
  }, [currentItem, pending, handleTypeAnswer, passQuick, words]);

  const revealQuick = useCallback((input: string, result: MatchResult, note?: GapNote) => {
    if (!currentItem) return;
    runRef.current = 0;
    setPassed(null);
    echoRef.current = input || null;
    pause(currentItem, 'typed_nl_it', 'typed', input, result,
          input ? Date.now() - cardStartTimeRef.current : null, input ? thinkMsNow() : null, note);
    setTypedAnswer('');
  }, [currentItem, pause, thinkMsNow]);

  const handleQuickSubmit = useCallback(() => {
    if (!currentItem || !typedAnswer.trim()) return;
    const input = typedAnswer.trim();
    const { result, note } = evaluateTyped(input, currentItem, 'typed_nl_it');
    if (result === 'correct') passQuick(currentItem, typedAnswer);
    else revealQuick(input, result === 'synonym' ? 'almost' : result, note);
  }, [currentItem, typedAnswer, evaluateTyped, passQuick, revealQuick]);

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
    setSteps(prev => prev.filter(st => st.exercise.id !== `w_${sentenceId}`));
    // Ook uit de stukken die nog komen.
    setLegs(prev => prev.map(l => ({
      ...l,
      cards: l.cards.map(c => (c.stage?.sentence.id === sentenceId ? { ...c, stage: undefined } : c)),
      after: l.after.filter(e => e.id !== `w_${sentenceId}`),
    })));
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
    if (kind !== 'dag') { navigate('/studeren', { replace: true }); return; }
    startScore();
    rideSeenRef.current.clear();
    resultsRef.current = [];
    setTally(null);
    setQueue([]);
    setCurrentIndex(0);
    setInitialized(false);
  }, [kind, navigate, startScore]);

  const close = () => { if (kind === 'dag') navigate('/'); else back(); };

  if (!loading && words.length === 0) {
    return (
      <Screen>
        <BackHeader onBack={close} title="Oefenen" label="Terug" />
        <Notice title="Nog geen woorden" action={<Button onClick={() => navigate('/toevoegen')}>Woorden toevoegen</Button>}>
          Voeg een paar woorden toe, dan staat hier je eerste les klaar.
        </Notice>
      </Screen>
    );
  }

  if (initialized && legs.length === 0) {
    const [title, about] = EMPTY[kind];
    return (
      <Screen>
        <BackHeader onBack={close} title="Oefenen" label="Terug" />
        <Notice title={title} action={<Button onClick={() => navigate('/woorden')}>Naar je woorden</Button>}>{about}</Notice>
      </Screen>
    );
  }

  if (tally) {
    return <SessionEnd tally={tally} kind={kind} theme={thema} wordId={woord} onAnother={startAnotherRound} />;
  }

  if (station) {
    return (
      <Station
        key={leg} legs={legs} leg={leg} tally={station} ride={total(resultsRef.current)}
        onRideOn={rideOn} onGetOff={() => setTally(total(resultsRef.current))}
      />
    );
  }

  const topic = legs[leg]?.topic?.id ?? null;
  const theoryOf = (topic ?? step?.exercise.construction) ?? null;
  const pages = exerciseBank && exerciseBank !== 'failed' && theoryOf ? exerciseBank.BANK[theoryOf].theory : null;

  if (initialized && (theory || peek) && theoryOf && pages) {
    return (
      <SessionScreen
        titled
        line={lineOfConstruction(theoryOf)}
        onClose={peek ? () => setPeek(false) : close}
        label={peek ? 'Uitleg' : 'Nieuw onderwerp'}
        board={<><h1 lang="it" className="sign text-3xl">{info(theoryOf).label}</h1><p className="mt-1.5 text-lg opacity-90">{info(theoryOf).nl}</p></>}
      >
        <TheoryView theory={pages} />
        <div className="sticky bottom-0 -mx-4 mt-6 bg-paper/95 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 sm:-mx-6 sm:px-6">
          <Button onClick={() => { setTheory(false); setPeek(false); }}>{peek ? 'Terug naar de oefening' : 'Naar de oefeningen'}</Button>
        </div>
      </SessionScreen>
    );
  }

  const passedSteps = currentIndex + asked + stepIndex;
  const totalSteps = queue.length + between.length + steps.length;

  if (step) {
    const { exercise } = step;
    const own = exercise.source === 'lesson' || exercise.source === 'own';
    return (
      <ExerciseView
        key={`${exercise.id}-${step.attempt}`}
        step={step}
        line={isWagon(exercise) ? PAROLE : own ? LEZIONE : exercise.construction ? lineOfConstruction(exercise.construction) : LEZIONE}
        position={passedSteps + 1} total={totalSteps}
        stageLabel={isWagon(exercise) ? 'Rangeren' : undefined}
        aiReady={ai === 'ready'}
        onAnswer={handleExercise}
        onTheory={pages && !isWagon(exercise) ? () => setPeek(true) : undefined}
        onClose={close}
      />
    );
  }

  if (!currentItem) {
    return <SessionScreen line={PAROLE} onClose={close} board={<div className="h-24" role="status" aria-label="Laden" />} />;
  }

  const displayWord = { ...currentItem.word, translation: activeMeaning };
  const { form } = legs[leg];
  const theme = kind === 'thema' ? ringStop(thema) : undefined;
  const frame: SessionFrame = {
    position: passedSteps + 1, total: totalSteps, onClose: close,
    stop: theme?.name ?? LEG_TEXT[form].name,
    stopLang: theme ? 'it' : undefined,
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
          input={pending?.input ?? typedAnswer}
          typedDutch={mode === 'typed_it_nl'}
          showUseMyAnswer={(pending?.input ?? typedAnswer).trim().length > 0}
          onCancel={() => setEditOpen(false)}
          onSave={(original, translation) => {
            // In de snelrit ligt het antwoord dan al open: meteen opnieuw nakijken.
            if (pending) handleSaveCorrection(original, translation);
            else applyCorrection(currentItem.cardId, original, translation);
            setEditOpen(false);
          }}
        />
      </WordScreen>
    );
  }

  if (currentItem.quick) {
    return (
      <QuickCard
        frame={frame}
        card={currentIndex}
        word={pending?.item.word ?? currentItem.word}
        value={typedAnswer}
        onType={handleQuickType}
        onSubmit={handleQuickSubmit}
        onSkip={() => revealQuick('', 'wrong')}
        passed={passed}
        revealed={pending}
        onContinue={handleContinue}
        onMarkCorrect={handleMarkCorrect}
        onEdit={() => setEditOpen(true)}
      />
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
