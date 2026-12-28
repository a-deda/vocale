import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import { emptyFsrsState } from '@/lib/fsrs';
import type { FsrsState } from '@/lib/fsrs';
import { fetchAll } from '@/lib/fetch-all';
import { localDateKey } from '@/lib/store';
import { makeClientId } from '@/lib/session-outbox';
import { isConstructionId } from './constructions';
import type { ConstructionId } from './constructions';
import { hash } from './dsl';
import { allLessonExercises, exercisesFromMistake, lessonSignals, parseLesson } from './lessons';
import type { Lesson } from './lessons';
import { normalize } from './match';
import type { GrammarStates } from './priority';
import { rankConstructions } from './priority';
import { reviewConstruction } from './schedule';
import type { Exercise, GrammarLog } from './types';
import { isPlayable } from './validate';

/**
 * De grammatica-opslag.
 *
 * Alles staat eerst op het toestel en gaat dan naar de database. Zijn de
 * grammaticatabellen er nog niet (de migratie wordt met de hand gedraaid), dan
 * werkt oefenen gewoon en vertelt de app dat het alleen hier bewaard wordt. Zodra
 * de tabellen er zijn, gaat wat er lag vanzelf mee.
 */

export interface OwnMistake {
  said: string;
  correct: string;
  note: string;
}

export interface PersonalItem {
  id: string;
  source: 'own' | 'ai';
  construction: ConstructionId | null;
  payload: OwnMistake | Omit<Exercise, 'id' | 'source' | 'construction'>;
  createdAt: string;
}

/** loading · cloud (alles synchroon) · local (tabellen ontbreken of geen verbinding) */
export type SyncState = 'loading' | 'cloud' | 'missing' | 'offline';
export type LessonState = 'loading' | 'ready' | 'missing' | 'error';

interface Pending {
  states: ConstructionId[];
  logs: string[];
  items: string[];
  removed: string[];
}

interface Snapshot {
  states: GrammarStates;
  logs: GrammarLog[];
  items: PersonalItem[];
  pending: Pending;
}

const EMPTY: Snapshot = { states: {}, logs: [], items: [], pending: { states: [], logs: [], items: [], removed: [] } };

/** Ruim een jaar dagelijks oefenen; de rest staat in de database. */
const MAX_LOCAL_LOGS = 4000;
const MAX_LESSONS = 40;
const CHUNK = 200;

const cacheKey = (uid: string) => `vocale.grammar.${uid}`;
const lessonCacheKey = (uid: string) => `vocale.lessons.${uid}`;

function readCache(uid: string): Snapshot {
  try {
    const raw = JSON.parse(localStorage.getItem(cacheKey(uid)) ?? 'null');
    if (!raw || typeof raw !== 'object') return EMPTY;
    return {
      states: raw.states ?? {},
      logs: Array.isArray(raw.logs) ? raw.logs : [],
      items: Array.isArray(raw.items) ? raw.items : [],
      pending: { ...EMPTY.pending, ...(raw.pending ?? {}) },
    };
  } catch {
    return EMPTY;
  }
}

function writeCache(uid: string, snapshot: Snapshot): void {
  const save = (logs: GrammarLog[]) =>
    localStorage.setItem(cacheKey(uid), JSON.stringify({ ...snapshot, logs }));
  try {
    save(snapshot.logs.slice(0, MAX_LOCAL_LOGS));
  } catch {
    try {
      // Vol: hou wat nog verstuurd moet worden en een korte historie.
      const pending = new Set(snapshot.pending.logs);
      save(snapshot.logs.filter((l, i) => i < 300 || pending.has(l.id)));
    } catch {
      // Geen lokale opslag: dan leeft het alleen in het geheugen en de database.
    }
  }
}

function readLessonCache(uid: string): Lesson[] {
  try {
    const raw = JSON.parse(localStorage.getItem(lessonCacheKey(uid)) ?? '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

type DbError = { message: string; code?: string } | null;

export function isMissingTable(error: DbError): boolean {
  if (!error) return false;
  if (error.code === 'PGRST205' || error.code === '42P01') return true;
  return /could not find the table|relation .* does not exist/i.test(error.message ?? '');
}

// ─── RIJEN ───────────────────────────────────────────────────────────────────

const logToRow = (uid: string, l: GrammarLog) => ({
  id: l.id, user_id: uid, construction: l.construction, exercise_id: l.exerciseId, source: l.source,
  kind: l.kind, correct: l.correct, attempt: l.attempt, answer: l.answer.slice(0, 500),
  response_ms: l.responseMs, answered_at: l.answeredAt,
});

const rowToLog = (r: ReturnType<typeof logToRow>): GrammarLog => ({
  id: r.id,
  construction: isConstructionId(r.construction) ? r.construction : null,
  exerciseId: r.exercise_id,
  source: r.source as GrammarLog['source'],
  kind: r.kind as GrammarLog['kind'],
  correct: r.correct, attempt: r.attempt, answer: r.answer, responseMs: r.response_ms, answeredAt: r.answered_at,
});

const byNewest = (a: GrammarLog, b: GrammarLog) => b.answeredAt.localeCompare(a.answeredAt);

/** Een opgeslagen eigen fout of AI-oefening, weer als speelbare oefeningen. */
export function itemExercises(item: PersonalItem): Exercise[] {
  if (item.source === 'own') {
    const m = item.payload as OwnMistake;
    if (typeof m?.said !== 'string' || typeof m?.correct !== 'string') return [];
    return exercisesFromMistake(
      { key: hash(`${normalize(m.said)}|${normalize(m.correct)}`), said: m.said, correct: m.correct, explanation: m.note ?? '', construction: item.construction },
      'own', 'Zelf toegevoegd',
    );
  }
  const exercise: Exercise = {
    ...(item.payload as Omit<Exercise, 'id' | 'source' | 'construction'>),
    id: `a_${item.id}`, source: 'ai', construction: item.construction, origin: 'Vers gemaakt',
  };
  return isPlayable(exercise) ? [exercise] : [];
}

export function useGrammarStore(userId: string | null) {
  const [snapshot, setSnapshot] = useState<Snapshot>(EMPTY);
  const [sync, setSync] = useState<SyncState>('loading');
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [lessonState, setLessonState] = useState<LessonState>('loading');

  // Schrijfacties komen uit timers en oude closures; via de ref rekenen ze altijd
  // met de laatste stand.
  const ref = useRef<Snapshot>(EMPTY);
  const uidRef = useRef<string | null>(null);
  const flushing = useRef<Promise<void>>(Promise.resolve());
  const timer = useRef<ReturnType<typeof setTimeout>>();

  const apply = useCallback((next: Snapshot) => {
    ref.current = next;
    setSnapshot(next);
    if (uidRef.current) writeCache(uidRef.current, next);
  }, []);

  /** Stuur wat er ligt. Lukt een deel niet, dan blijft dat deel liggen. */
  const flush = useCallback(() => {
    const run = async () => {
      const uid = uidRef.current;
      if (!uid) return;
      const { pending, states, logs, items } = ref.current;
      if (!pending.states.length && !pending.logs.length && !pending.items.length && !pending.removed.length) return;

      let failure: DbError = null;
      const done: Pending = { states: [], logs: [], items: [], removed: [] };

      if (pending.states.length) {
        const rows = pending.states.flatMap(id => {
          const s = states[id];
          return s ? [{ user_id: uid, construction: id as string, stability: s.stability, difficulty: s.difficulty, due_date: s.dueDate, last_reviewed_at: s.lastReviewedAt }] : [];
        });
        const { error } = await supabase.from('grammar_states').upsert(rows, { onConflict: 'user_id,construction' });
        if (error) failure = error;
        else done.states = pending.states;
      }
      if (!failure && pending.logs.length) {
        const wanted = new Set(pending.logs);
        const rows = logs.filter(l => wanted.has(l.id)).map(l => logToRow(uid, l));
        for (let i = 0; i < rows.length && !failure; i += CHUNK) {
          const chunk = rows.slice(i, i + CHUNK);
          const { error } = await supabase.from('grammar_logs').upsert(chunk, { onConflict: 'id' });
          if (error) failure = error;
          else done.logs.push(...chunk.map(r => r.id));
        }
      }
      if (!failure && pending.items.length) {
        const wanted = new Set(pending.items);
        const rows = items.filter(i => wanted.has(i.id)).map(i => ({
          id: i.id, user_id: uid, source: i.source as string, construction: i.construction as string | null,
          payload: i.payload as unknown as Json, created_at: i.createdAt,
        }));
        const { error } = await supabase.from('grammar_items').upsert(rows, { onConflict: 'id' });
        if (error) failure = error;
        else done.items = pending.items;
      }
      if (!failure && pending.removed.length) {
        const { error } = await supabase.from('grammar_items').delete().in('id', pending.removed);
        if (error) failure = error;
        else done.removed = pending.removed;
      }

      if (uidRef.current !== uid) return;
      const now = ref.current;
      // Een constructie die tijdens het versturen opnieuw geoefend is, blijft staan.
      const without = <T,>(all: T[], sent: T[]) => all.filter(x => !sent.includes(x));
      apply({
        ...now,
        pending: {
          states: now.pending.states.filter(id => !(done.states.includes(id) && now.states[id] === states[id])),
          logs: without(now.pending.logs, done.logs),
          items: without(now.pending.items, done.items),
          removed: without(now.pending.removed, done.removed),
        },
      });
      setSync(failure ? (isMissingTable(failure) ? 'missing' : 'offline') : 'cloud');
    };
    flushing.current = flushing.current.then(run, run);
    return flushing.current;
  }, [apply]);

  /** Tijdens een les komt er elke paar seconden een antwoord bij; die gaan samen. */
  const flushSoon = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { void flush(); }, 1500);
  }, [flush]);

  const loadLessons = useCallback(async () => {
    const uid = uidRef.current;
    if (!uid) return;
    const { data, error } = await supabase
      .from('lessons')
      .select('id, started_at, duration_s, topic, analysis')
      .eq('status', 'done')
      .order('started_at', { ascending: false })
      .limit(MAX_LESSONS);
    if (uidRef.current !== uid) return;
    if (error) {
      setLessonState(isMissingTable(error) ? 'missing' : 'error');
      return;
    }
    const parsed = (data ?? []).map(r => parseLesson(r as Record<string, unknown>)).filter((l): l is Lesson => l !== null);
    setLessons(parsed);
    setLessonState('ready');
    try {
      localStorage.setItem(lessonCacheKey(uid), JSON.stringify(parsed));
    } catch { /* geen ruimte: dan volgende keer opnieuw ophalen */ }
  }, []);

  const load = useCallback(async () => {
    const uid = uidRef.current;
    if (!uid) return;

    const [states, logs, items] = await Promise.all([
      supabase.from('grammar_states').select('*'),
      fetchAll((from, to) => supabase.from('grammar_logs').select('*', { count: 'exact' })
        .order('answered_at', { ascending: false }).order('id').range(from, to), { max: MAX_LOCAL_LOGS }),
      fetchAll((from, to) => supabase.from('grammar_items').select('*', { count: 'exact' })
        .order('created_at', { ascending: false }).order('id').range(from, to)),
    ]);
    if (uidRef.current !== uid) return;

    const failure = states.error ?? logs.error ?? items.error;
    if (failure) {
      setSync(isMissingTable(failure) ? 'missing' : 'offline');
      return;
    }

    const local = ref.current;
    const mergedStates: GrammarStates = { ...local.states };
    for (const r of states.data ?? []) {
      if (!isConstructionId(r.construction)) continue;
      const mine = local.states[r.construction];
      const newer = !mine?.lastReviewedAt || (r.last_reviewed_at ?? '') >= mine.lastReviewedAt
        || !local.pending.states.includes(r.construction);
      if (newer) {
        mergedStates[r.construction] = {
          stability: r.stability, difficulty: r.difficulty, dueDate: r.due_date, lastReviewedAt: r.last_reviewed_at,
        };
      }
    }

    const remoteLogs = (logs.data ?? []).map(r => rowToLog(r as ReturnType<typeof logToRow>));
    const known = new Set(remoteLogs.map(l => l.id));
    const waiting = new Set(local.pending.logs);
    const removed = new Set(local.pending.removed);
    const remoteItems = (items.data ?? []).map((r): PersonalItem => ({
      id: r.id, source: r.source as PersonalItem['source'],
      construction: isConstructionId(r.construction) ? r.construction : null,
      payload: r.payload as unknown as PersonalItem['payload'], createdAt: r.created_at,
    }));
    const knownItems = new Set(remoteItems.map(i => i.id));
    const waitingItems = new Set(local.pending.items);

    apply({
      states: mergedStates,
      logs: [...remoteLogs, ...local.logs.filter(l => waiting.has(l.id) && !known.has(l.id))].sort(byNewest),
      items: [
        ...local.items.filter(i => waitingItems.has(i.id) && !knownItems.has(i.id)),
        ...remoteItems.filter(i => !removed.has(i.id)),
      ],
      pending: local.pending,
    });
    setSync('cloud');
    void flush();
  }, [apply, flush]);

  useEffect(() => {
    const previous = uidRef.current;
    uidRef.current = userId;
    if (!userId) {
      // Lesinhoud is persoonlijk; die blijft niet achter op een uitgelogd toestel.
      if (previous) localStorage.removeItem(lessonCacheKey(previous));
      ref.current = EMPTY;
      setSnapshot(EMPTY);
      setLessons([]);
      setLessonState('loading');
      setSync('loading');
      return;
    }
    const cached = readCache(userId);
    ref.current = cached;
    setSnapshot(cached);
    setLessons(readLessonCache(userId));
    void load();
    void loadLessons();
  }, [userId, load, loadLessons]);

  useEffect(() => {
    const retry = () => { void flush(); };
    const onHide = () => { if (document.visibilityState === 'hidden') retry(); };
    window.addEventListener('online', retry);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('online', retry);
      document.removeEventListener('visibilitychange', onHide);
      clearTimeout(timer.current);
    };
  }, [flush]);

  // ─── Schrijven ───────────────────────────────────────────────────────────

  const addLog = useCallback((log: Omit<GrammarLog, 'id'>) => {
    const entry: GrammarLog = { ...log, id: makeClientId() };
    const now = ref.current;
    apply({ ...now, logs: [entry, ...now.logs], pending: { ...now.pending, logs: [...now.pending.logs, entry.id] } });
    flushSoon();
  }, [apply, flushSoon]);

  /** De planning van een constructie bijwerken na een les. */
  const reviewed = useCallback((id: ConstructionId, share: number): FsrsState => {
    const now = ref.current;
    const next = reviewConstruction(now.states[id] ?? emptyFsrsState(), share, localDateKey());
    apply({
      ...now,
      states: { ...now.states, [id]: next },
      pending: { ...now.pending, states: [...new Set([...now.pending.states, id])] },
    });
    flushSoon();
    return next;
  }, [apply, flushSoon]);

  const addItems = useCallback((items: Omit<PersonalItem, 'id' | 'createdAt'>[]) => {
    if (items.length === 0) return;
    const createdAt = new Date().toISOString();
    const entries = items.map((i): PersonalItem => ({ ...i, id: makeClientId(), createdAt }));
    const now = ref.current;
    apply({
      ...now,
      items: [...entries, ...now.items],
      pending: { ...now.pending, items: [...now.pending.items, ...entries.map(e => e.id)] },
    });
    flushSoon();
  }, [apply, flushSoon]);

  const removeItem = useCallback((id: string) => {
    const now = ref.current;
    const neverSent = now.pending.items.includes(id);
    apply({
      ...now,
      items: now.items.filter(i => i.id !== id),
      pending: {
        ...now.pending,
        items: now.pending.items.filter(x => x !== id),
        removed: neverSent ? now.pending.removed : [...now.pending.removed, id],
      },
    });
    flushSoon();
  }, [apply, flushSoon]);

  // ─── Afgeleid ────────────────────────────────────────────────────────────

  const { states, logs, items } = snapshot;

  const lessonItems = useMemo(
    () => [
      ...items.filter(i => i.source === 'own').flatMap(itemExercises),
      ...allLessonExercises(lessons),
    ],
    [items, lessons],
  );
  const aiItems = useMemo(() => items.filter(i => i.source === 'ai').flatMap(itemExercises), [items]);
  const signals = useMemo(() => lessonSignals(lessons), [lessons]);

  const ranking = useCallback(
    (today: string) => rankConstructions(states, logs, signals, today),
    [states, logs, signals],
  );

  return {
    states, logs, items, lessons, lessonState, sync,
    unsent: snapshot.pending.logs.length + snapshot.pending.states.length + snapshot.pending.items.length,
    lessonItems, aiItems, signals, ranking,
    addLog, reviewed, addItems, removeItem, refreshLessons: loadLessons, flush,
  };
}

export type GrammarStore = ReturnType<typeof useGrammarStore>;
