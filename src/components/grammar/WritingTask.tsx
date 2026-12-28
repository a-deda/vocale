import { useRef, useState } from 'react';
import { reviewText } from '@/lib/ai';
import type { Review } from '@/lib/ai';
import type { OwnMistake } from '@/lib/grammar/store';
import type { WritingPrompt } from '@/lib/grammar/types';
import type { LineStyle } from '@/components/tram/lines';
import { AccentRow, insertAtCursor, SentenceInput } from '@/components/vocale/Input';
import { Button, SessionScreen, TextAction } from '@/components/vocale/Primitives';

/**
 * Zelf schrijven. Met AI krijg je je tekst nagekeken terug; zonder AI leg je hem
 * naast een voorbeeld en oordeel je zelf.
 */
export default function WritingTask({
  task, line, label, position, total, aiReady, onDone, onKeepMistakes, onClose,
}: {
  task: WritingPrompt;
  line: LineStyle;
  /** De constructie die erin hoort. */
  label: string;
  position: number;
  total: number;
  aiReady: boolean;
  onDone: (text: string, ok: boolean) => void;
  onKeepMistakes: (mistakes: OwnMistake[]) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState('');
  const [review, setReview] = useState<Review | 'busy' | null>(null);
  const [compare, setCompare] = useState(false);
  const [failed, setFailed] = useState(false);
  const [kept, setKept] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);

  const submit = async () => {
    if (!aiReady) { setCompare(true); return; }
    setReview('busy');
    const made = await reviewText({ task: task.prompt, text, label, model: task.model });
    if (made) setReview(made);
    else { setReview(null); setFailed(true); setCompare(true); }
  };

  const reviewed = review && review !== 'busy' ? review : null;
  const mistakes = reviewed?.points.filter(p => p.said && p.better && p.said !== p.better) ?? [];

  return (
    <SessionScreen
      line={line} position={position} total={total} onClose={onClose}
      label="Zelf schrijven"
      board={
        <>
          <p className="text-xl font-semibold sm:text-2xl">{task.prompt}</p>
          <p className="mt-2 text-sm opacity-85">Twee tot vier zinnen, met <span lang="it">{label}</span> erin.</p>
        </>
      }
    >
      {!reviewed && !compare && (
        <>
          <SentenceInput
            ref={ref} value={text} lang="it" rows={4} aria-label="Je tekst"
            placeholder="schrijf hier" onChange={e => setText(e.target.value)}
            className="min-h-[150px] text-lg" maxLength={1000}
            readOnly={review === 'busy'}
          />
          <AccentRow onInsert={char => insertAtCursor(ref.current, text, char, setText)} />
          <Button className="mt-3" disabled={text.trim().length < 8 || review === 'busy'} onClick={() => void submit()}>
            {review === 'busy' ? 'Wordt nagekeken' : aiReady ? 'Laat nakijken' : 'Vergelijk met een voorbeeld'}
          </Button>
          <div className="mt-1 text-center">
            <TextAction className="text-ink-weak" disabled={review === 'busy'} onClick={() => onDone('', false)}>Deze overslaan</TextAction>
          </div>
        </>
      )}

      {reviewed && (
        <div className="rise grid gap-5" role="status">
          <section>
            <h2 className="sign text-lg">Jouw tekst, nagekeken</h2>
            <p lang="it" className="italian mt-2 whitespace-pre-line rounded-sign bg-sheet p-4 text-lg">{reviewed.corrected || text}</p>
          </section>
          {reviewed.points.length > 0 ? (
            <section>
              <h2 className="sign text-lg">Wat er anders moet</h2>
              <ul className="mt-2 divide-y divide-hair rounded-sign bg-sheet px-4">
                {reviewed.points.map((p, i) => (
                  <li key={i} className="py-3">
                    {p.said && <p lang="it" className="text-ink-weak line-through decoration-fout decoration-2">{p.said}</p>}
                    {p.better && <p lang="it" className="italian">{p.better}</p>}
                    <p className="mt-0.5 text-sm text-ink-weak">{p.why}</p>
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <p className="rounded-sign bg-goed-tint p-4 font-semibold">Geen fouten gevonden.</p>
          )}
          <div>
            {!reviewed.usesConstruction && <p className="mb-1"><span lang="it" className="font-semibold">{label}</span> zit er nog niet goed in.</p>}
            {reviewed.note && <p className="text-ink-weak">{reviewed.note}</p>}
          </div>
          <div>
            <Button onClick={() => onDone(text, reviewed.verdict !== 'wrong')}>Verder</Button>
            {mistakes.length > 0 && (
              <div className="mt-1 text-center">
                <TextAction
                  disabled={kept}
                  onClick={() => { onKeepMistakes(mistakes.map(p => ({ said: p.said, correct: p.better, note: p.why }))); setKept(true); }}
                >
                  {kept ? 'Bewaard bij je lesfouten' : 'Deze fouten later oefenen'}
                </TextAction>
              </div>
            )}
          </div>
        </div>
      )}

      {compare && (
        <div className="rise grid gap-5">
          {failed && <p className="rounded-sign bg-giallo/35 p-4">Nakijken lukte nu niet. Vergelijk je tekst zelf met dit voorbeeld.</p>}
          <section>
            <h2 className="sign text-lg">Jouw tekst</h2>
            <p lang="it" className="mt-2 whitespace-pre-line rounded-sign bg-sheet p-4 text-lg font-medium">{text}</p>
          </section>
          <section>
            <h2 className="sign text-lg">Zo kan het ook</h2>
            <p lang="it" className="italian mt-2 rounded-sign bg-sheet p-4 text-lg">{task.model}</p>
          </section>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <Button onClick={() => onDone(text, true)}>Mijn vormen kloppen</Button>
            <Button variant="quiet" onClick={() => onDone(text, false)}>Er zat een fout in</Button>
          </div>
        </div>
      )}
    </SessionScreen>
  );
}
