import { useEffect, useId, useRef, useState } from 'react';
import type { Word } from '@/types/word';
import { mergeTranslation } from '@/lib/translation-utils';
import { FIELD, PLAIN_TYPING } from '@/components/vocale/Input';
import { Button, TextAction } from '@/components/vocale/Primitives';
import { cn } from '@/lib/utils';

/**
 * Een fout opgeslagen woord corrigeren zonder de les te verlaten. Na opslaan
 * wordt het lopende antwoord opnieuw beoordeeld tegen de nieuwe gegevens.
 */
export default function CorrectionEditor({
  word, input, typedDutch, showUseMyAnswer, onCancel, onSave,
}: {
  word:            Word;
  input:           string;
  typedDutch:      boolean;
  showUseMyAnswer: boolean;
  onCancel:        () => void;
  onSave:          (original: string, translation: string) => void;
}) {
  const [original, setOriginal]       = useState(word.original);
  const [translation, setTranslation] = useState(word.translation);
  const originalRef = useRef<HTMLInputElement>(null);
  const id = useId();

  useEffect(() => {
    const timer = setTimeout(() => originalRef.current?.focus(), 50);
    return () => clearTimeout(timer);
  }, []);

  const useMyAnswer = () => {
    // Bij IT→NL is jouw antwoord een extra betekenis; bij NL→IT klopt de
    // opgeslagen Italiaanse spelling niet en vervangt jouw antwoord die.
    if (typedDutch) setTranslation(prev => mergeTranslation(prev, input.trim()));
    else setOriginal(input.trim());
  };

  return (
    <form onSubmit={e => { e.preventDefault(); onSave(original.trim(), translation.trim()); }}>
      <label htmlFor={`${id}-it`} className="mb-1.5 block text-sm font-semibold">Italiaans</label>
      <input
        id={`${id}-it`} ref={originalRef} value={original} lang="it" {...PLAIN_TYPING}
        onChange={e => setOriginal(e.target.value)} className={cn(FIELD, 'h-[56px]')}
      />

      <label htmlFor={`${id}-nl`} className="mb-1.5 mt-4 block text-sm font-semibold">Nederlands</label>
      <input
        id={`${id}-nl`} value={translation} {...PLAIN_TYPING}
        onChange={e => setTranslation(e.target.value)} className={cn(FIELD, 'h-[56px]')}
      />
      <p className="mt-1.5 text-sm text-ink-weak">Meer betekenissen? Zet er een puntkomma tussen.</p>

      {showUseMyAnswer && (
        <TextAction onClick={useMyAnswer} className="mt-2 text-left">
          {typedDutch
            ? `Mijn antwoord toevoegen als betekenis: ${input.trim()}`
            : `Mijn antwoord overnemen: ${input.trim()}`}
        </TextAction>
      )}

      <div className="mt-5 grid grid-cols-[auto_1fr] gap-2.5">
        <Button variant="quiet" onClick={onCancel}>Annuleren</Button>
        <Button type="submit" disabled={!original.trim() || !translation.trim()}>Opslaan</Button>
      </div>
    </form>
  );
}
