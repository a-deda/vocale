import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useStore } from '@/components/StoreProvider';
import { useToast } from '@/hooks/use-toast';
import { formatTranslationsClean, hasTranslation, mergeTranslation, stripAnnotations } from '@/lib/translation-utils';
import { validateWordPair, WordWarning } from '@/lib/word-validation';
import { Word } from '@/types/word';
import Choice from '@/components/vocale/Choice';
import { FIELD, PLAIN_TYPING } from '@/components/vocale/Input';
import { BackHeader, Button, IconButton, ItalianText, Label, Screen } from '@/components/vocale/Primitives';
import { lemmaKey } from '@/lib/ring/judge';
import { useBack } from '@/lib/use-back';
import { cn } from '@/lib/utils';
import { parseWordLines } from '@/lib/word-lines';

interface PendingWord {
  original:       string;
  translation:    string;
  autoTranslated: boolean;
  translating:    boolean;
  warnings:       WordWarning[];
}

export default function AddWords() {
  const back = useBack('/woorden');
  const { words, addWords, updateWord, autoTranslate } = useStore();
  const { toast } = useToast();

  const [input, setInput]     = useState('');
  const [autoOn, setAutoOn]   = useState(true);
  const [pending, setPending] = useState<PendingWord[]>([]);
  const [saving, setSaving]   = useState(false);

  // Een import komt hier binnen als kale regels; bevestigen gebeurt gewoon hier.
  const { state } = useLocation() as { state: { prefill?: string } | null };
  useEffect(() => {
    if (state?.prefill) setInput(state.prefill);
  }, [state?.prefill]);

  const lineCount = parseWordLines(input).length;

  const handleAdd = async () => {
    const lines = parseWordLines(input);
    if (lines.length === 0) return;

    const fresh: PendingWord[] = [];
    const merged: string[] = [];

    for (const { original, translation } of lines) {
      const existing = words.find(w => lemmaKey(w.original) === lemmaKey(original));
      if (existing) {
        if (translation && !hasTranslation(existing.translation, translation)) {
          await updateWord(existing.id, { translation: mergeTranslation(existing.translation, translation) });
          merged.push(original);
        }
        continue;
      }
      if (fresh.some(p => p.original.toLowerCase() === original.toLowerCase())) continue;

      fresh.push({
        original,
        translation,
        autoTranslated: !translation && autoOn,
        translating:    !translation && autoOn,
        warnings:       translation ? validateWordPair(original, translation) : [],
      });
    }

    if (merged.length > 0) {
      toast({ title: 'Vertaling erbij gezet', description: merged.join(', ') });
    } else if (fresh.length === 0) {
      toast({ title: 'Deze woorden heb je al' });
    }
    setInput('');
    if (fresh.length === 0) return;
    // Wat er nog lag blijft staan; een tweede lijst mag de eerste niet wissen.
    setPending(prev => [...prev.filter(p => !fresh.some(f => f.original.toLowerCase() === p.original.toLowerCase())), ...fresh]);

    if (!autoOn) return;
    const toTranslate = fresh.filter(p => !p.translation).map(p => p.original);
    if (toTranslate.length === 0) return;

    try {
      const translations = await autoTranslate(toTranslate);
      setPending(prev => prev.map(p => {
        if (!p.translating) return p;
        const translated = translations[p.original.toLowerCase()] ?? '';
        return {
          ...p,
          translation: translated,
          translating: false,
          warnings:    translated ? validateWordPair(p.original, translated) : [],
        };
      }));
    } catch (e) {
      console.error('Vertalen mislukt:', e);
      setPending(prev => prev.map(p => p.translating ? { ...p, translating: false } : p));
      toast({ title: 'Vertalen mislukt', description: 'Vul de vertalingen zelf in.' });
    }
  };

  const isReady = (p: PendingWord) => !!p.original.trim() && !!p.translation.trim() && !p.translating;
  const readyCount = pending.filter(isReady).length;

  const confirmAll = async () => {
    const ready: Omit<Word, 'id'>[] = pending
      .filter(isReady)
      .map(p => ({
        original:          p.original.trim(),
        translation:       p.translation.trim(),
        easeFactor:        2.5,
        interval:          0,
        repetitions:       0,
        nextReview:        new Date().toISOString(),
        createdAt:         new Date().toISOString(),
        status:            'new' as const,
        autoTranslated:    p.autoTranslated,
        consecutiveErrors: 0,
      }));
    if (ready.length === 0) return;
    setSaving(true);
    const saved = await addWords(ready);
    setSaving(false);
    if (!saved) return;
    setPending(prev => prev.filter(p => !isReady(p)));
    toast({ title: ready.length === 1 ? '1 woord bewaard' : `${ready.length} woorden bewaard` });
  };

  const editPending = (index: number, field: 'original' | 'translation', value: string) => {
    setPending(prev => prev.map((p, i) => {
      if (i !== index) return p;
      const next = { ...p, [field]: value };
      next.warnings = next.original && next.translation && !next.translating
        ? validateWordPair(next.original, next.translation)
        : [];
      return next;
    }));
  };

  const stillTranslating = pending.some(p => p.translating);

  return (
    <Screen>
      <BackHeader
        onBack={back} label="Woorden" title="Woorden toevoegen"
        sub="Eén per regel. Een vertaling erachter mag, hoeft niet."
      />

      <label htmlFor="woorden" className="sr-only">Woorden, één per regel</label>
      <textarea
        id="woorden" lang="it" value={input} onChange={e => setInput(e.target.value)}
        rows={Math.min(12, Math.max(4, input.split('\n').length))}
        placeholder={'effimero\nla resilienza - veerkracht\npiano - langzaam; zachtjes'}
        {...PLAIN_TYPING}
        className={cn(FIELD, 'block resize-none py-3.5 text-lg leading-relaxed')}
      />

      <div className="mt-4 flex items-center justify-between gap-4">
        <span>Vertaling erbij zoeken</span>
        <Choice
          label="Vertaling erbij zoeken" className="w-[148px]" value={autoOn} onChange={on => setAutoOn(on === true)}
          options={[{ value: true, label: 'aan' }, { value: false, label: 'uit' }]}
        />
      </div>

      <Button className="mt-4" disabled={lineCount === 0} onClick={handleAdd}>
        {lineCount === 0 ? 'Verder' : `Verder met ${lineCount} ${lineCount === 1 ? 'woord' : 'woorden'}`}
      </Button>

      {pending.length > 0 && (
        <section className="mt-8">
          <Label>Nog even nakijken</Label>
          <p className="mt-0.5 text-sm text-ink-weak">Klopt de vertaling? Daarna gaan ze je bank in.</p>
          <ul className="mt-3 divide-y divide-hair rounded-sign bg-sheet pl-3 pr-1">
            {pending.map((word, i) => (
              <li key={i} className="flex items-center gap-1 py-2.5">
                <div className="min-w-0 flex-1">
                  <input
                    lang="it" value={word.original} aria-label={`Italiaans, woord ${i + 1}`} {...PLAIN_TYPING}
                    onChange={e => editPending(i, 'original', e.target.value)}
                    className="italian h-11 w-full rounded-key bg-transparent px-2 text-lg"
                  />
                  {word.translating ? (
                    <span className="block px-2 text-sm text-ink-weak" role="status">vertaling zoeken</span>
                  ) : (
                    <input
                      value={word.translation} aria-label={`Nederlands, woord ${i + 1}`} placeholder="vertaling" {...PLAIN_TYPING}
                      onChange={e => editPending(i, 'translation', e.target.value)}
                      className={cn(
                        'h-11 w-full rounded-key bg-paper px-2 text-base placeholder:text-ink-weak',
                        !word.translation.trim() && 'shadow-[inset_0_0_0_2px_oklch(var(--fout))]',
                      )}
                    />
                  )}
                  {word.warnings.map((warning, w) => (
                    <p key={w} className="mt-1.5 px-2 text-sm font-semibold">{warning.message}</p>
                  ))}
                </div>
                <IconButton label={`Laat ${word.original || 'dit woord'} weg`} onClick={() => setPending(prev => prev.filter((_, n) => n !== i))}>
                  <X className="h-5 w-5 text-ink-weak" strokeWidth={2.4} aria-hidden />
                </IconButton>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-ink-weak">
            Ze rijden meteen mee. Hun halte en hun zinnen krijgen ze één keer per week; tot die tijd oefen je ze los.
          </p>
          <Button className="mt-4" disabled={stillTranslating || saving || readyCount === 0} onClick={() => void confirmAll()}>
            {readyCount === 1 ? '1 woord bewaren' : `${readyCount} woorden bewaren`}
          </Button>
          {!stillTranslating && readyCount < pending.length && (
            <p className="mt-2 text-sm text-ink-weak">
              {pending.length - readyCount === 1 ? 'Eén woord mist' : `${pending.length - readyCount} woorden missen`} nog een vertaling en {pending.length - readyCount === 1 ? 'blijft' : 'blijven'} hier staan.
            </p>
          )}
        </section>
      )}

      {pending.length === 0 && words.length > 0 && (
        <section className="mt-8">
          <Label>Laatst toegevoegd</Label>
          <ul className="mt-2 divide-y divide-hair rounded-sign bg-sheet px-4">
            {words.slice(0, 5).map(w => (
              <li key={w.id} className="flex items-baseline justify-between gap-3 py-2.5">
                <ItalianText className="min-w-0 break-words">{stripAnnotations(w.original)}</ItalianText>
                <span className="min-w-0 break-words text-right text-sm text-ink-weak">{formatTranslationsClean(w.translation)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Screen>
  );
}
