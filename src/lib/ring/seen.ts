/**
 * Welke zin je wanneer zag, en in welke gedaante. Zo komt dezelfde zin niet twee
 * ritten achter elkaar langs. Staat alleen op dit toestel: raakt het kwijt, dan
 * zie je hooguit een zin wat eerder terug.
 */
export type Seen = Record<string, { day: string; variant: number }>;

const key = (uid: string) => `vocale.zinnen.${uid}`;

export function readSeen(uid: string | null): Seen {
  if (!uid) return {};
  try {
    const raw = JSON.parse(localStorage.getItem(key(uid)) ?? '{}');
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  } catch {
    return {};
  }
}

export function markSeen(uid: string | null, sentenceId: string, day: string): void {
  if (!uid) return;
  try {
    const seen = readSeen(uid);
    const last = seen[sentenceId];
    if (last?.day === day) return;
    seen[sentenceId] = { day, variant: last ? last.variant + 1 : 0 };
    localStorage.setItem(key(uid), JSON.stringify(seen));
  } catch {
    // Geen lokale opslag: dan kiest de rit gewoon willekeurig.
  }
}
