import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { Lesson } from '@/lib/grammar/lessons';
import { talkOf, vocabularyOf } from './talk';
import type { Talk } from './talk';

/**
 * De transcripten zijn groot en veranderen niet meer. Elk halen we dus één keer
 * op, en we bewaren alleen de uitkomst. De tekst zelf blijft nergens staan.
 */
interface Entry {
  /** De lengte van de les: zijn er twee opnames samengevoegd, dan klopt die niet meer. */
  minutes: number | null;
  talk: Talk | null;
  /** Alleen bij de laatste les: welke woorden er vielen. */
  vocabulary?: string[];
}
type Cache = Record<string, Entry>;

const cacheKey = (uid: string) => `vocale.spraak.${uid}`;
/** Verder terug zegt het weinig over nu, en het scheelt een grote eerste keer. */
const MAX_TALKS = 24;

function read(uid: string): Cache {
  try {
    const raw = JSON.parse(localStorage.getItem(cacheKey(uid)) ?? '{}');
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  } catch {
    return {};
  }
}

export interface LessonTalk extends Talk { id: string; date: string }

export function useTalk(userId: string | null, lessons: Lesson[]): { talks: LessonTalk[]; vocabulary: string[] } {
  const [cache, setCache] = useState<Cache>({});
  const uid = useRef<string | null>(null);

  useEffect(() => {
    // Wat er in je les viel is persoonlijk; dat blijft niet achter na uitloggen.
    if (!userId && uid.current) localStorage.removeItem(cacheKey(uid.current));
    uid.current = userId;
    setCache(userId ? read(userId) : {});
  }, [userId]);

  useEffect(() => {
    if (!userId || lessons.length === 0) return;
    const stored = read(userId);
    const recent = lessons.slice(0, MAX_TALKS);
    const missing = recent.filter((l, i) => {
      const entry = stored[l.id];
      return !entry || entry.minutes !== l.minutes || (i === 0 && !entry.vocabulary);
    });
    if (missing.length === 0) return;
    let cancelled = false;
    void supabase.from('lessons').select('id, transcript').in('id', missing.map(l => l.id))
      .then(({ data, error }) => {
        // Lukt het niet, dan telt de les gewoon nog niet mee; volgende keer weer.
        if (cancelled || error || !data) return;
        const next: Cache = {};
        for (const [i, lesson] of recent.entries()) {
          const row = data.find(r => r.id === lesson.id);
          const entry = row
            ? { minutes: lesson.minutes, talk: talkOf(row.transcript ?? ''), vocabulary: vocabularyOf(row.transcript ?? '') }
            : stored[lesson.id];
          if (entry) next[lesson.id] = i === 0 ? entry : { minutes: entry.minutes, talk: entry.talk };
        }
        setCache(next);
        try {
          localStorage.setItem(cacheKey(userId), JSON.stringify(next));
        } catch { /* geen ruimte: dan volgende keer opnieuw */ }
      });
    return () => { cancelled = true; };
  }, [userId, lessons]);

  return useMemo(() => ({
    talks: lessons.flatMap(l => {
      const talk = cache[l.id]?.talk;
      return talk ? [{ id: l.id, date: l.date, ...talk }] : [];
    }),
    vocabulary: (lessons[0] && cache[lessons[0].id]?.vocabulary) ?? [],
  }), [lessons, cache]);
}
