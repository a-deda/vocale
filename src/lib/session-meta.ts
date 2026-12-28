import type { StudySession } from '@/types/word';

/**
 * Wat voor les een sessie was, voor databases die de kolommen `kind`,
 * `construction` en `completed` nog niet hebben. Zodra de migratie gedraaid is
 * komt het uit de rij zelf en is dit alleen nog een vangnet voor oude sessies.
 */

export type SessionMeta = Pick<StudySession, 'kind' | 'construction' | 'completed'>;

const MAX_ENTRIES = 400;
const key = (userId: string) => `vocale.sessionMeta.${userId}`;

function read(userId: string): Record<string, SessionMeta> {
  try {
    const parsed = JSON.parse(localStorage.getItem(key(userId)) ?? '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function sessionMetaFor(userId: string | undefined, sessionId: string): SessionMeta | undefined {
  return userId ? read(userId)[sessionId] : undefined;
}

export function rememberSessionMeta(userId: string, sessionId: string, meta: SessionMeta): void {
  try {
    const entries = Object.entries({ ...read(userId), [sessionId]: meta }).slice(-MAX_ENTRIES);
    localStorage.setItem(key(userId), JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // Opslag vol of uitgeschakeld: dan telt de les als woordles.
  }
}
