import { useEffect, useState } from 'react';

/** De oefenbank is groot; die komt pas binnen als je echt gaat oefenen. */
const loadBank = () => import('./bank');
export type Bank = Awaited<ReturnType<typeof loadBank>>;

/** null zolang hij laadt, 'failed' als dat niet lukte. */
export function useBank(): Bank | 'failed' | null {
  const [bank, setBank] = useState<Bank | 'failed' | null>(null);
  useEffect(() => {
    let cancelled = false;
    loadBank().then(b => { if (!cancelled) setBank(b); }, () => { if (!cancelled) setBank('failed'); });
    return () => { cancelled = true; };
  }, []);
  return bank;
}
