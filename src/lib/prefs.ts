import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { isConstructionId } from '@/lib/grammar/constructions';
import type { ConstructionId } from '@/lib/grammar/constructions';

/**
 * Voorkeuren en de keuze van de dag.
 *
 * Voorkeuren reizen mee met het account (user_metadata), met een kopie op het
 * toestel zodat het scherm er niet op hoeft te wachten. De keuze van de dag en de
 * week blijft lokaal: die is morgen toch weer anders.
 */

export interface Prefs {
  /** Dag van de weekles, 0 = maandag. */
  deepDay: number;
  /** Tijd van de agendaherinnering, HH:MM. */
  reminder: string;
}

export const DEFAULT_PREFS: Prefs = { deepDay: 5, reminder: '19:30' };

const prefsKey = (uid: string) => `vocale.prefs.${uid}`;

function clean(raw: unknown): Prefs {
  const r = (raw ?? {}) as Partial<Prefs>;
  return {
    deepDay: Number.isInteger(r.deepDay) && r.deepDay >= 0 && r.deepDay <= 6 ? r.deepDay : DEFAULT_PREFS.deepDay,
    reminder: /^([01]\d|2[0-3]):[0-5]\d$/.test(r.reminder ?? '') ? r.reminder : DEFAULT_PREFS.reminder,
  };
}

function readLocal<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

function writeLocal(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch { /* zonder opslag geldt de keuze alleen nu */ }
}

export function usePrefs(userId: string | null) {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setPrefs(clean(readLocal(prefsKey(userId))));
    void supabase.auth.getSession().then(({ data }) => {
      const remote = data.session?.user.user_metadata?.vocale;
      if (cancelled || !remote) return;
      setPrefs(clean(remote));
    });
    return () => { cancelled = true; };
  }, [userId]);

  const update = useCallback((partial: Partial<Prefs>) => {
    if (!userId) return;
    setPrefs(prev => {
      const next = clean({ ...prev, ...partial });
      writeLocal(prefsKey(userId), next);
      void supabase.auth.updateUser({ data: { vocale: next } });
      return next;
    });
  }, [userId]);

  return [prefs, update] as const;
}

// ─── DE KEUZE VAN DE DAG EN DE WEEK ──────────────────────────────────────────

interface Picks {
  day?: { key: string; id: string };
  week?: { key: string; id: string };
}

const picksKey = (uid: string) => `vocale.picks.${uid}`;

export function readPick(uid: string, slot: 'day' | 'week', key: string): ConstructionId | null {
  const pick = readLocal<Picks>(picksKey(uid))?.[slot];
  return pick?.key === key && isConstructionId(pick.id) ? pick.id : null;
}

export function savePick(uid: string, slot: 'day' | 'week', key: string, id: ConstructionId): void {
  writeLocal(picksKey(uid), { ...readLocal<Picks>(picksKey(uid)), [slot]: { key, id } });
}
