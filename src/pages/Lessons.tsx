import { useId, useState } from 'react';
import { ArrowRight, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useGrammar } from '@/components/GrammarProvider';
import LineBadge from '@/components/tram/LineBadge';
import { LEZIONE } from '@/components/tram/lines';
import { FIELD } from '@/components/vocale/Input';
import { Button, IconButton, Label, Notice, Screen, ScreenHeader } from '@/components/vocale/Primitives';
import { dateRelative } from '@/lib/dates';
import { CONSTRUCTIONS, isConstructionId } from '@/lib/grammar/constructions';
import type { OwnMistake } from '@/lib/grammar/store';
import { useLessonProgress } from '@/lib/grammar/use-lesson-progress';
import { cn } from '@/lib/utils';

/** Je opgenomen lessen, en wat je daaruit nog te oefenen hebt. */
export default function Lessons() {
  const { lessons, lessonState, openSentences, today, refreshLessons } = useGrammar();
  const progress = useLessonProgress();

  return (
    <Screen wide>
      <ScreenHeader title="Lessen" sub="Je fouten van toen, om nu goed te doen" />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-10">
        <div className="grid min-w-0 gap-5">
          {openSentences > 0 && (
            <section className={cn('rounded-sign p-4 sm:p-5', LEZIONE.panel)}>
              <div className="flex items-center gap-3">
                <LineBadge line={LEZIONE} size="lg" invert />
                <h2 className="sign text-2xl leading-tight">
                  {openSentences} {openSentences === 1 ? 'zin' : 'zinnen'} te oefenen
                </h2>
              </div>
              <p className={cn('mt-2.5', LEZIONE.soft)}>Een zin zit vast als je hem op drie verschillende dagen in één keer goed hebt.</p>
              <Link to="/laatste-les" className="sign mt-4 flex min-h-[52px] items-center justify-center gap-2 rounded-sign bg-sheet px-5 text-[17px] text-ink transition-colors duration-150 hover:bg-sheet/90">
                Oefen je laatste les <ArrowRight className="h-5 w-5" strokeWidth={2.6} aria-hidden />
              </Link>
            </section>
          )}

          {lessonState === 'loading' && lessons.length === 0 && (
            <div className="grid gap-3" aria-busy="true" aria-label="Laden">
              {[0, 1, 2].map(i => <div key={i} className="h-[92px] animate-pulse rounded-sign bg-press" />)}
            </div>
          )}

          {lessonState === 'missing' && (
            <Notice title="Geen lessen gevonden in deze database" tone="warn">
              Vocale zoekt de tabel van Aiuto in hetzelfde Supabase-project, en die is er niet. Draaien de twee apps in
              verschillende projecten, dan kan Vocale je lessen niet zien. Je kunt een fout hieronder wel zelf toevoegen.
            </Notice>
          )}
          {lessonState === 'error' && (
            <Notice
              title="Je lessen laden nu niet"
              action={<Button variant="quiet" onClick={() => void refreshLessons()}>Opnieuw proberen</Button>}
            >
              {lessons.length > 0 ? 'Hieronder staat wat er de vorige keer was.' : 'Controleer je verbinding.'}
            </Notice>
          )}
          {lessonState === 'ready' && lessons.length === 0 && (
            <Notice title="Nog geen opgenomen lessen">
              Neem een les op in Aiuto en laat hem ontleden. Je fouten en wat je ontweek staan daarna vanzelf hier.
            </Notice>
          )}

          {lessons.length > 0 && (
            <ul className="divide-y divide-hair rounded-sign bg-sheet">
              {lessons.map(lesson => {
                const { total, fixed } = progress(lesson);
                return (
                  <li key={lesson.id}>
                    <Link to={`/lessen/${encodeURIComponent(lesson.id)}`} className="flex min-h-[76px] items-center gap-3 px-4 py-3.5 transition-colors duration-150 hover:bg-press/60">
                      <span className="min-w-0 flex-1">
                        <span className="sign block text-lg leading-tight first-letter:uppercase">{dateRelative(lesson.date, today)}</span>
                        <span className="mt-0.5 block text-sm text-ink-weak">
                          {[lesson.topic, lesson.minutes && `${lesson.minutes} min`].filter(Boolean).join(', ') || 'Zonder onderwerp'}
                        </span>
                        {total > 0 && (
                          <span className="mt-2.5 flex items-center gap-2.5">
                            <span className="h-2 flex-1 overflow-hidden rounded-full bg-press" aria-hidden>
                              <span className="block h-full rounded-full bg-tramgroen" style={{ width: `${(fixed / total) * 100}%` }} />
                            </span>
                            <span className="tabular flex-none text-sm text-ink-weak">{fixed} van {total} vast</span>
                          </span>
                        )}
                      </span>
                      <ChevronRight className="h-5 w-5 flex-none text-ink-weak" strokeWidth={2.4} aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <OwnMistakes />
      </div>
    </Screen>
  );
}

/** Fouten die je zelf toevoegt: uit een gesprek, een bericht, of een les die niet is opgenomen. */
function OwnMistakes() {
  const { items, addItems, removeItem } = useGrammar();
  const [open, setOpen] = useState(false);
  const [said, setSaid] = useState('');
  const [correct, setCorrect] = useState('');
  const [note, setNote] = useState('');
  const [topic, setTopic] = useState('');
  const id = useId();
  const own = items.filter(i => i.source === 'own');
  const same = said.trim() !== '' && said.trim() === correct.trim();
  const valid = said.trim().includes(' ') && correct.trim().includes(' ') && !same;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    addItems([{
      source: 'own', construction: isConstructionId(topic) ? topic : null,
      payload: { said: said.trim(), correct: correct.trim(), note: note.trim() },
    }]);
    setSaid(''); setCorrect(''); setNote(''); setTopic(''); setOpen(false);
  };

  return (
    <section className="min-w-0">
      <Label>Zelf toegevoegd</Label>
      <p className="mt-0.5 text-sm text-ink-weak">Verbeterde iemand je? Zet de zin hier, dan komt hij terug in je oefeningen.</p>

      {open ? (
        <form onSubmit={save} className="mt-3 grid gap-3.5 rounded-sign bg-sheet p-4">
          <div>
            <label htmlFor={`${id}-said`} className="mb-1.5 block text-sm font-semibold">Wat je zei</label>
            <input id={`${id}-said`} lang="it" value={said} onChange={e => setSaid(e.target.value)} placeholder="Penso che è tardi" className={cn(FIELD, 'h-[52px] text-lg')} autoFocus />
          </div>
          <div>
            <label htmlFor={`${id}-ok`} className="mb-1.5 block text-sm font-semibold">Hoe het hoort</label>
            <input id={`${id}-ok`} lang="it" value={correct} onChange={e => setCorrect(e.target.value)} placeholder="Penso che sia tardi" className={cn(FIELD, 'h-[52px] text-lg')} />
            {same && <p className="mt-1.5 text-sm text-fout">Deze twee zinnen zijn hetzelfde.</p>}
          </div>
          <div>
            <label htmlFor={`${id}-topic`} className="mb-1.5 block text-sm font-semibold">Onderwerp, als je het weet</label>
            <select id={`${id}-topic`} value={topic} onChange={e => setTopic(e.target.value)} className={cn(FIELD, 'h-[52px] text-base')}>
              <option value="">Geen</option>
              {CONSTRUCTIONS.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor={`${id}-note`} className="mb-1.5 block text-sm font-semibold">Waarom, mag leeg blijven</label>
            <input id={`${id}-note`} value={note} onChange={e => setNote(e.target.value)} className={cn(FIELD, 'h-[52px] text-base')} />
          </div>
          <div className="grid grid-cols-[auto_1fr] gap-2.5">
            <Button variant="quiet" onClick={() => setOpen(false)}>Annuleren</Button>
            <Button type="submit" disabled={!valid}>Bewaren</Button>
          </div>
        </form>
      ) : (
        <Button variant="secondary" className="mt-3" onClick={() => setOpen(true)}>
          <Plus className="h-5 w-5" strokeWidth={2.6} aria-hidden /> Fout toevoegen
        </Button>
      )}

      {own.length > 0 && (
        <ul className="mt-3 divide-y divide-hair rounded-sign bg-sheet pl-4 pr-1">
          {own.map(item => {
            const m = item.payload as OwnMistake;
            return (
              <li key={item.id} className="flex items-center gap-1 py-2.5">
                <span className="min-w-0 flex-1">
                  <span lang="it" className="block text-sm text-ink-weak line-through decoration-fout decoration-2">{m.said}</span>
                  <span lang="it" className="italian block">{m.correct}</span>
                </span>
                <IconButton label={`Verwijder: ${m.correct}`} onClick={() => removeItem(item.id)}>
                  <Trash2 className="h-5 w-5 text-ink-weak" strokeWidth={2} aria-hidden />
                </IconButton>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
