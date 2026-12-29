import { useMemo } from 'react';
import { useGrammar } from '@/components/GrammarProvider';
import { grammarLevel, levelRows, rangeOf, spokenLevel } from './level';

/** De twee metingen van je niveau naast elkaar, en het bereik waar ze samen op uitkomen. */
export function useLevel() {
  const { lessons, logs, today } = useGrammar();
  return useMemo(() => {
    const rows = levelRows(logs, today);
    const grammar = grammarLevel(rows);
    const spoken = spokenLevel(lessons);
    return { rows, grammar, spoken, range: rangeOf([spoken, grammar?.step ?? null]) };
  }, [lessons, logs, today]);
}
