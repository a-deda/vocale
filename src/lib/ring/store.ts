import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';
import { fetchAll } from '@/lib/fetch-all';
import { isConstructionId } from '@/lib/grammar/constructions';
import type { SentenceRow } from './sentence';

/** missing = de tabel bestaat nog niet; dan oefen je woorden los, zoals vroeger. */
export type SentenceState = 'loading' | 'ready' | 'missing' | 'error';

type Row = Omit<Tables<'sentences'>, 'user_id' | 'created_at'>;

const toSentence = (row: Row): SentenceRow => ({
  id: row.id, it: row.it, nl: row.nl, wordIds: row.word_ids ?? [], theme: row.theme,
  construction: isConstructionId(row.construction) ? row.construction : null,
  hint: row.hint, form: row.form,
});

export function useSentences(userId: string | null) {
  const [sentences, setSentences] = useState<SentenceRow[]>([]);
  const [state, setState] = useState<SentenceState>('loading');

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setState('loading');
    void fetchAll<Row>((from, to) => supabase
      .from('sentences').select('id,it,nl,word_ids,theme,construction,hint,form,retired', { count: 'exact' })
      .order('id').range(from, to))
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          const missing = error.code === 'PGRST205' || error.code === '42P01' || /could not find the table/i.test(error.message);
          setState(missing ? 'missing' : 'error');
          return;
        }
        setSentences((data ?? []).filter(r => r.it && r.nl && !r.retired).map(toSentence));
        setState('ready');
      });
    return () => { cancelled = true; };
  }, [userId]);

  /** Een zin die niet klopt: niet weggooien, wel nooit meer tonen. */
  const retire = useCallback(async (id: string): Promise<boolean> => {
    setSentences(prev => prev.filter(s => s.id !== id));
    const { error } = await supabase.from('sentences').update({ retired: true }).eq('id', id);
    if (error) console.error('Zin weglaten mislukt:', error.message);
    return !error;
  }, []);

  return { sentences, sentenceState: state, retire };
}
