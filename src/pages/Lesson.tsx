import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useGrammar } from '@/components/GrammarProvider';
import { useStore } from '@/components/StoreProvider';
import ExerciseView from '@/components/grammar/ExerciseView';
import LessonReport from '@/components/grammar/LessonReport';
import { SentenceDiff } from '@/components/grammar/Sentence';
import TheoryView from '@/components/grammar/TheoryView';
import WritingTask from '@/components/grammar/WritingTask';
import { CAPOLINEA, LEZIONE, lineName, lineOfConstruction, RIPASSO } from '@/components/tram/lines';
import type { LineStyle } from '@/components/tram/lines';
import { BackHeader, Button, Notice, Screen, SessionScreen } from '@/components/vocale/Primitives';
import { dayKeyOf, weekStart } from '@/lib/dates';
import { construction as info, CONSTRUCTIONS, isConstructionId } from '@/lib/grammar/constructions';
import type { ConstructionId } from '@/lib/grammar/constructions';
import { lessonExercises } from '@/lib/grammar/lessons';
import { shown } from '@/lib/grammar/pattern';
import { grammarFromSentences, weekWagons } from '@/lib/ring/grammar';
import { answer, currentStep, plannable, proceed, startLesson, tally, write } from '@/lib/grammar/player';
import type { PlayerState } from '@/lib/grammar/player';
import { daysUntilDue } from '@/lib/grammar/schedule';
import { buildDeepLesson, buildLessonReview, buildLevelCheck, buildMix, buildShortLesson } from '@/lib/grammar/session';
import type { LessonPlan, LessonType } from '@/lib/grammar/session';
import type { Exercise } from '@/lib/grammar/types';
import { clearDeep, readDeep, saveDeep } from '@/lib/grammar/resume';
import { useBank } from '@/lib/grammar/use-bank';
import type { Bank } from '@/lib/grammar/use-bank';
import { useBack } from '@/lib/use-back';
import type { SessionKind } from '@/types/word';

/** Zoveel zinnen met je eigen woorden sluiten de weekles af. */
const WEEK_WAGONS = 4;
/** Langer stilstaan dan dit is weggelopen, geen studietijd. */
const MAX_STEP_SECONDS = 180;
/** Zoveel antwoorden in een afgebroken weekles tellen als een gewone les. */
const COUNTS_AS_LESSON = 10;

/**
 * Speelt /les/:wat (een constructie, lezione, ripasso, livello) en de weekles. De sleutel
 * zorgt dat een andere les ook echt opnieuw begint.
 */
export default function Lesson(props: { deep?: boolean }) {
  const { pathname } = useLocation();
  return <LessonLoader key={pathname} {...props} />;
}

function LessonLoader({ deep = false }: { deep?: boolean }) {
  const { topic, lessonId } = useParams();
  const navigate = useNavigate();
  const { userId, reviewLogs } = useStore();
  const grammar = useGrammar();
  const bank = useBank();
  const back = useBack('/');
  const [round, setRound] = useState(0);

  const type: LessonType | null = deep ? 'deep'
    : lessonId || topic === 'lezione' ? 'lesson'
      : topic === 'ripasso' ? 'mix'
        : topic === 'livello' ? 'level'
          : isConstructionId(topic) ? 'grammar' : null;
  const subject: ConstructionId | null = type === 'grammar' ? topic as ConstructionId
    : type === 'deep' ? grammar.route.terminus.construction : null;

  // De les wordt één keer samengesteld. Elk antwoord verandert de historie, en
  // zou de les anders onder je handen herschikken.
  const [initial, setInitial] = useState<PlayerState | 'empty' | null>(null);
  useEffect(() => {
    if (!bank || bank === 'failed' || !grammar.ready || grammar.sentenceState === 'loading' || !userId || !type || initial) return;
    if (type === 'deep') {
      const saved = readDeep(userId, weekStart(grammar.today), subject!);
      if (saved) { setInitial(saved); return; }
    }
    const pool: Exercise[] = [
      ...bank.BANK_EXERCISES, ...grammar.lessonItems, ...grammar.aiItems, ...grammarFromSentences(grammar.sentences),
    ];
    const input = { pool, logs: grammar.logs };
    const known = grammar.practised;
    let plan: LessonPlan;
    if (type === 'grammar') plan = buildShortLesson(subject!, input, !known.includes(subject!));
    else if (type === 'mix') plan = buildMix(known, input);
    else if (type === 'level') plan = buildLevelCheck(CONSTRUCTIONS.map(c => c.id), input);
    else if (type === 'deep') {
      const monday = weekStart(grammar.today);
      const practised = new Set(reviewLogs.filter(l => dayKeyOf(l.reviewedAt) >= monday).map(l => l.cardId));
      plan = buildDeepLesson(
        subject!, bank.BANK[subject!], grammar.lessonItems, input, known,
        weekWagons(grammar.sentences, practised, WEEK_WAGONS),
      );
    }
    else {
      const lesson = lessonId ? grammar.lessons.find(l => l.id === lessonId) : undefined;
      const items = lesson ? lessonExercises(lesson) : lessonId ? [] : grammar.lessonItems;
      plan = items.length > 0
        ? buildLessonReview(items, bank.BANK_EXERCISES, grammar.logs, Math.random, lesson?.topic ?? 'Uit je lessen')
        : { type: 'lesson', construction: null, title: '', stages: [], showTheory: false };
    }
    const count = plan.stages.reduce((n, s) => n + s.exercises.length, 0);
    setInitial(count === 0 ? 'empty' : startLesson(plan));
  }, [bank, grammar, reviewLogs, userId, type, subject, lessonId, initial, round]);

  const again = useCallback(() => { setInitial(null); setRound(r => r + 1); }, []);

  if (!type) {
    return (
      <Screen>
        <BackHeader onBack={back} title="Oefenen" />
        <Notice title="Deze les bestaat niet" action={<Button onClick={() => navigate('/grammatica')}>Naar grammatica</Button>}>
          Kies een onderwerp op de netkaart.
        </Notice>
      </Screen>
    );
  }
  if (bank === 'failed') {
    return (
      <Screen>
        <BackHeader onBack={back} title="Oefenen" />
        <Notice title="De oefeningen laden niet" action={<Button onClick={() => window.location.reload()}>Opnieuw proberen</Button>}>
          Controleer je verbinding. Na één keer laden werken ze ook zonder internet.
        </Notice>
      </Screen>
    );
  }
  if (initial === 'empty') {
    return (
      <Screen>
        <BackHeader onBack={back} title="Oefenen" />
        <Notice title="Hier valt nog niets te oefenen" action={<Button onClick={() => navigate('/grammatica')}>Kies een onderwerp</Button>}>
          {type === 'mix'
            ? 'Door elkaar oefenen kan zodra je een paar constructies hebt gehad.'
            : 'Er staan geen zinnen uit je lessen klaar.'}
        </Notice>
      </Screen>
    );
  }
  const line = type === 'deep' ? CAPOLINEA : type === 'mix' || type === 'level' ? RIPASSO : type === 'lesson' ? LEZIONE : lineOfConstruction(subject!);
  if (!initial || !bank) {
    return <SessionScreen line={line} onClose={back} board={<div className="h-24" aria-label="Laden" aria-busy="true" />} />;
  }
  return <Player key={round} initial={initial} line={line} bank={bank} onAgain={again} />;
}

function Player({ initial, line, bank, onAgain }: {
  initial: PlayerState; line: LineStyle; bank: Bank; onAgain: () => void;
}) {
  const navigate = useNavigate();
  const { addSession, userId } = useStore();
  const grammar = useGrammar();
  const { addLog, reviewed, addItems, practised, today, ai, topUp } = grammar;

  const [state, setState] = useState(initial);
  const [peek, setPeek] = useState(false);
  const { plan } = state;
  const deep = plan.type === 'deep';
  const stage = plan.stages[state.stage];
  const step = currentStep(state);

  // ─── Tijd en wat er al geteld is ─────────────────────────────────────────
  const seconds = useRef(0);
  const lastTick = useRef(Date.now());
  const tick = useCallback(() => {
    seconds.current += Math.min(MAX_STEP_SECONDS, (Date.now() - lastTick.current) / 1000);
    lastTick.current = Date.now();
  }, []);
  /** Alleen wat in deze zit gedaan is; een hervatte weekles telt niet dubbel. */
  const countedRef = useRef(initial.results.length);
  const stateRef = useRef(state);
  const savedRef = useRef(false);
  // Via een ref: anders ruimt een herrender van de store het effect hieronder op
  // en wordt de les halverwege als afgebroken weggeschreven.
  const addSessionRef = useRef(addSession);
  addSessionRef.current = addSession;

  const update = useCallback((next: PlayerState) => {
    tick();
    stateRef.current = next;
    setState(next);
    window.scrollTo(0, 0);
    if (deep && userId && next.phase !== 'done') saveDeep(userId, weekStart(today), next);
  }, [deep, userId, today, tick]);

  const save = useCallback((completed: boolean) => {
    if (savedRef.current) return;
    const s = stateRef.current;
    const fresh = s.results.slice(countedRef.current);
    if (fresh.length === 0 && !completed) return;
    savedRef.current = true;
    tick();
    const correct = fresh.filter(r => r.correct).length;
    // Een weekles die je halverwege sluit, was vandaag wel gewoon een les.
    const partial = !completed && s.plan.type === 'deep' && fresh.length >= COUNTS_AS_LESSON;
    void addSessionRef.current({
      date: new Date().toISOString(),
      wordsStudied: fresh.length, correct, incorrect: fresh.length - correct,
      duration: Math.round(seconds.current),
      kind: (partial ? 'grammar' : s.plan.type === 'level' ? 'mix' : s.plan.type) as SessionKind,
      construction: s.plan.construction,
      completed: completed || partial,
    });
  }, [tick]);

  useEffect(() => {
    const leave = () => save(false);
    window.addEventListener('pagehide', leave);
    return () => { window.removeEventListener('pagehide', leave); leave(); };
  }, [save]);

  /** Wat de les met de planning deed, voor op het eindscherm. */
  const [planned, setPlanned] = useState<number | null>(null);
  const finish = useCallback((done: PlayerState) => {
    for (const { id, share } of plannable(done, practised)) {
      const next = reviewed(id, share);
      if (id === done.plan.construction) setPlanned(daysUntilDue(next, today));
    }
    if (deep && userId) clearDeep(userId);
    save(true);
    if (done.plan.construction) topUp(done.plan.construction);
  }, [practised, reviewed, today, deep, userId, save, topUp]);

  const go = useCallback((next: PlayerState) => {
    update(next);
    if (next.phase === 'done') finish(next);
  }, [update, finish]);

  const onAnswer = (correct: boolean, text: string, responseMs: number) => {
    if (!step) return;
    addLog({
      construction: step.exercise.construction, exerciseId: step.exercise.id, source: step.exercise.source,
      kind: step.exercise.kind, correct, attempt: step.attempt, answer: text,
      responseMs: Math.min(responseMs, MAX_STEP_SECONDS * 1000), answeredAt: new Date().toISOString(),
    });
    go(answer(state, correct, text));
  };

  const back = useBack('/');
  const close = () => { if (deep) navigate('/capolinea'); else back(); };

  const theoryTopic = plan.construction ?? step?.exercise.construction ?? null;
  const theory = theoryTopic ? bank.BANK[theoryTopic].theory : null;

  // ─── Schermen ────────────────────────────────────────────────────────────

  if ((state.phase === 'theory' || peek) && theory && theoryTopic) {
    return (
      <SessionScreen
        titled
        line={line}
        onClose={peek ? () => setPeek(false) : close}
        label={peek ? 'Uitleg' : deep ? 'Uitleg, om te beginnen' : 'Nieuw onderwerp'}
        board={<><h1 lang="it" className="sign text-3xl">{info(theoryTopic).label}</h1><p className="mt-1.5 text-lg opacity-90">{info(theoryTopic).nl}</p></>}
      >
        <TheoryView theory={theory} />
        <div className="sticky bottom-0 -mx-4 mt-6 bg-paper/95 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 sm:-mx-6 sm:px-6">
          <Button onClick={() => (peek ? setPeek(false) : go(proceed(state)))}>
            {peek ? 'Terug naar de oefening' : 'Naar de oefeningen'}
          </Button>
        </div>
      </SessionScreen>
    );
  }

  if (state.phase === 'stage') {
    const steps = plan.stages.filter(s => s.id !== 'uitleg');
    const at = steps.indexOf(stage);
    return (
      <main className={`${line.panel} flex min-h-dvh flex-col`}>
        <h1 className="sr-only">{line.name}</h1>
        <div className="screen-top mx-auto flex w-full max-w-[728px] flex-1 flex-col px-4 pb-[calc(24px+env(safe-area-inset-bottom))] sm:px-6">
          <ol className="mt-6 grid" aria-label="Onderdelen van de weekles">
            {steps.map((s, i) => (
              <li key={s.id} className="relative flex min-h-[46px] items-center gap-4" aria-current={i === at ? 'step' : undefined}>
                {i > 0 && <span aria-hidden className={`absolute -top-[23px] left-[11px] h-[46px] w-[5px] ${i <= at ? 'bg-sheet' : 'bg-sheet/30'}`} />}
                <span aria-hidden className={`relative z-[1] h-[27px] w-[27px] flex-none rounded-full border-[5px] ${i < at ? 'border-sheet bg-sheet' : i === at ? 'border-sheet bg-ink' : 'border-[oklch(0.45_0.018_262)] bg-ink'}`} />
                <span className={i === at ? 'sign text-2xl' : i < at ? 'text-sheet/80' : 'text-sheet/70'}>
                  {s.title}{i < at && <span className="sr-only">, gedaan</span>}
                </span>
              </li>
            ))}
          </ol>
          <div className="rise mt-auto pt-10">
            <p className="text-xl font-semibold">{stage.intro}.</p>
            <p className="mt-1 text-sheet/85">
              {stage.exercises.length > 0
                ? `${stage.exercises.length} ${stage.exercises.length === 1 ? 'oefening' : 'oefeningen'}`
                : `${stage.writing.length} ${stage.writing.length === 1 ? 'opdracht' : 'opdrachten'}`}
            </p>
            <Button variant="light" className="mt-5" autoFocus onClick={() => go(proceed(state))}>
              Verder <ArrowRight className="h-5 w-5" strokeWidth={2.6} aria-hidden />
            </Button>
            <button type="button" onClick={close} className="sign mt-2 min-h-[48px] w-full text-base underline decoration-[1.5px] underline-offset-4">
              Later verder, dit wordt bewaard
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (state.phase === 'writing') {
    return (
      <WritingTask
        key={state.writingIndex}
        task={stage.writing[state.writingIndex]}
        line={line} label={info(plan.construction!).label}
        position={state.writingIndex + 1} total={stage.writing.length}
        aiReady={ai === 'ready'}
        onDone={(text, ok) => go(write(state, text, ok))}
        onKeepMistakes={m => addItems(m.map(payload => ({ source: 'own' as const, construction: plan.construction, payload })))}
        onClose={close}
      />
    );
  }

  if (state.phase === 'done') {
    return (
      <Done
        state={state} line={line} planned={planned} onAgain={onAgain}
        minutes={Math.max(1, Math.round(seconds.current / 60))}
      />
    );
  }
  if (!step) return null;

  return (
    <ExerciseView
      key={`${state.stage}-${state.index}`}
      step={step} line={line}
      position={state.index + 1} total={state.queue.length}
      stageLabel={deep ? stage.title : undefined}
      aiReady={ai === 'ready'}
      onAnswer={onAnswer}
      onTheory={theory ? () => setPeek(true) : undefined}
      onClose={close}
    />
  );
}

/** Meer fouten tegelijk leest niemand na. */
const MISSED_SHOWN = 4;

function Done({ state, line, planned, minutes, onAgain }: {
  state: PlayerState;
  line: LineStyle;
  /** Over hoeveel dagen dit onderwerp terugkomt; null als dat niet gepland is. */
  planned: number | null;
  minutes: number;
  onAgain: () => void;
}) {
  const navigate = useNavigate();
  const [showAll, setShowAll] = useState(false);
  const { weeks } = useGrammar();
  const { plan, writings } = state;
  const { count, correct, missed } = tally(state.results);
  const topic = plan.construction;
  const deep = plan.type === 'deep';
  const level = plan.type === 'level';
  const share = count > 0 ? Math.round((correct / count) * 100) : 0;
  const facts = [
    ...(deep ? [{ label: 'Weekreeks', value: `${weeks.weeks} ${weeks.weeks === 1 ? 'week' : 'weken'} op rij` }] : []),
    { label: 'In één keer goed', value: `${correct} van ${count} (${share}%)` },
    ...(writings.length > 0 ? [{ label: 'Zelf geschreven', value: `${writings.length} ${writings.length === 1 ? 'tekst' : 'teksten'}` }] : []),
    { label: 'Tijd', value: `${minutes} min` },
    ...(planned !== null ? [{ label: 'Komt terug', value: planned === 0 ? 'vandaag' : planned === 1 ? 'morgen' : `over ${planned} dagen` }] : []),
  ];
  return (
    <LessonReport
      line={line}
      title={deep ? 'Weekles gehaald' : level ? 'Je niveau gemeten' : 'Les gehaald'}
      sub={topic ? <><span lang="it">{plan.title}</span>. {lineName(topic)}</> : level ? null : plan.title}
      facts={facts}
      ride={deep || level}
      extra={level ? (
        <Button variant="quiet" onClick={() => navigate('/niveau')}>Bekijk je niveau</Button>
      ) : !deep && (
        <button type="button" onClick={onAgain} className="sign min-h-[48px] text-base underline decoration-[1.5px] underline-offset-4">
          Nog een ronde
        </button>
      )}
    >
      {missed.length > 0 && (
        <section className="mt-8">
          <h2 className="sign text-lg">Hier struikelde je</h2>
          <p className="mt-0.5 text-sm text-ink-weak">Deze komen de volgende keer als eerste terug.</p>
          <ul className="mt-3 divide-y divide-hair rounded-sign bg-sheet px-4">
            {(showAll ? missed : missed.slice(0, MISSED_SHOWN)).map(({ exercise, answer: said }) => {
              const whole = (x: string) => (exercise.prompt.includes('___') ? exercise.prompt.replace('___', x) : x);
              return (
                <li key={exercise.id} className="py-4">
                  {said.trim()
                    ? <SentenceDiff said={whole(said)} right={whole(shown(exercise.answer))} />
                    : <p lang="it" className="italian text-lg">{whole(shown(exercise.answer))}</p>}
                  {exercise.why && <p className="mt-2 text-sm text-ink-weak">{exercise.why}</p>}
                </li>
              );
            })}
          </ul>
          {!showAll && missed.length > MISSED_SHOWN && (
            <Button variant="quiet" className="mt-3" onClick={() => setShowAll(true)}>Toon er nog {missed.length - MISSED_SHOWN}</Button>
          )}
        </section>
      )}
    </LessonReport>
  );
}
