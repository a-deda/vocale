import { useEffect, useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useGrammar } from '@/components/GrammarProvider';
import { useStore } from '@/components/StoreProvider';
import { SentenceDiff, SpeakButton } from '@/components/grammar/Sentence';
import CorrectionEditor from '@/components/study/CorrectionEditor';
import { PAROLE } from '@/components/tram/lines';
import { BackHeader, Label, Notice, Screen, TextAction } from '@/components/vocale/Primitives';
import { supabase } from '@/integrations/supabase/client';
import { dateShort, dayKeyOf } from '@/lib/dates';
import { GRADE, retrievabilityToday, startingState } from '@/lib/fsrs';
import { isClear } from '@/lib/grammar/lessons';
import { mentions } from '@/lib/ring/judge';
import { plain, render, variantCount, wordsIn } from '@/lib/ring/sentence';
import { ringStop } from '@/lib/ring/stops';
import { formatTranslationsClean, stripAnnotations } from '@/lib/translation-utils';
import { useBack } from '@/lib/use-back';
import { cn } from '@/lib/utils';

const SAMPLES = 4;
const ERRORS = 3;
/** Meer beurten dan dit heeft geen enkel woord; een grens zodat het antwoord klein blijft. */
const MAX_TURNS = 400;

interface Turns { days: number; wrong: number; lastWrong: string | null }

/** Op hoeveel dagen dit woord gevraagd is en op hoeveel het misging. Laadt los: de pagina wacht er niet op. */
function useTurns(cardId: string | undefined): Turns | null {
  const [turns, setTurns] = useState<Turns | null>(null);
  useEffect(() => {
    setTurns(null);
    if (!cardId) return;
    let cancelled = false;
    void supabase.from('review_logs').select('grade, reviewed_at').eq('card_id', cardId)
      .order('reviewed_at', { ascending: false }).limit(MAX_TURNS)
      .then(({ data, error }) => {
        if (cancelled || error || !data) return;
        const wrong = [...new Set(data.filter(r => r.grade === GRADE.FORGOT).map(r => dayKeyOf(r.reviewed_at)))];
        setTurns({ days: new Set(data.map(r => dayKeyOf(r.reviewed_at))).size, wrong: wrong.length, lastWrong: wrong[0] ?? null });
      });
    return () => { cancelled = true; };
  }, [cardId]);
  return turns;
}

const howItStands = (recall: number | null): string =>
  recall === null ? 'Nog niet geoefend.'
    : recall >= 0.85 ? 'Dit weet je nu waarschijnlijk nog.'
      : recall >= 0.6 ? 'Dit zakt langzaam weg.'
        : 'Dit ben je nu waarschijnlijk kwijt.';

/** Eén woord: wat het betekent, hoe het ervoor staat, waar het in voorkomt, en meteen oefenen. */
export default function WordPage() {
  const { woord } = useParams();
  const back = useBack('/woorden');
  const { words, fsrsStates, updateWord, loading } = useStore();
  const { sentences, lessons, stumbles, today } = useGrammar();
  const [editing, setEditing] = useState(false);

  const word = words.find(w => w.id === woord);
  const turns = useTurns(word?.id);

  const samples = useMemo(() => sentences
    .filter(s => word && s.wordIds.includes(word.id))
    .flatMap(s => {
      // Niet in elke gedaante van een zin staat het woord ook echt.
      const shapes = Array.from({ length: variantCount(s) }, (_, v) => render(s, v));
      return shapes.find(shape => wordsIn(shape).includes(word!.id)) ?? [];
    })
    .slice(0, SAMPLES), [sentences, word]);

  const mistakes = useMemo(() => (word ? lessons.flatMap(l => l.errors
    .filter(e => isClear(e) && mentions(e.correct, word.original))
    .map(e => ({ ...e, lesson: l.id, date: l.date }))) : []).slice(0, ERRORS), [lessons, word]);

  if (!word) {
    return (
      <Screen>
        <BackHeader onBack={back} label="Woorden" />
        {loading
          ? <div className="h-[220px] animate-pulse rounded-sign bg-press" aria-busy="true" aria-label="Laden" />
          : <Notice title="Dit woord is er niet">Misschien is het weggehaald.</Notice>}
      </Screen>
    );
  }

  if (editing) {
    return (
      <Screen>
        <BackHeader onBack={() => setEditing(false)} title="Woord aanpassen" label="Terug" />
        <CorrectionEditor
          word={word} input="" typedDutch={false} showUseMyAnswer={false}
          onCancel={() => setEditing(false)}
          onSave={(original, translation) => {
            if (original && translation) void updateWord(word.id, { original, translation });
            setEditing(false);
          }}
        />
      </Screen>
    );
  }

  const state = startingState(fsrsStates[word.id] ?? {}, 'typed_nl_it');
  const recall = state.stability === null ? null : retrievabilityToday(state, today) ?? 0;
  const stop = ringStop(word.category);
  const name = stripAnnotations(word.original);
  const kind = [word.partOfSpeech, stop && <Link key="thema" to={`/thema/${stop.key}`} className="underline underline-offset-4">thema <span lang="it">{stop.name}</span></Link>].filter(Boolean);

  return (
    <Screen>
      <BackHeader onBack={back} label="Terug" />
      <section className={cn('rounded-sign p-4 sm:p-5', PAROLE.panel)}>
        <div className="flex items-start justify-between gap-2">
          <h1 lang="it" className="italian min-w-0 break-words text-3xl leading-tight">{name}</h1>
          <SpeakButton text={name} className="-mr-1 -mt-1" />
        </div>
        <p className="mt-1 break-words text-xl font-semibold leading-snug">{formatTranslationsClean(word.translation)}</p>
        {kind.length > 0 && (
          <p className={cn('mt-1.5', PAROLE.soft)}>{kind.map((part, i) => <span key={i}>{i > 0 && ', '}{part}</span>)}</p>
        )}
        <Link
          to={`/woord/${word.id}/oefenen`}
          className="sign mt-4 flex min-h-[52px] items-center justify-center gap-2 rounded-sign bg-ink px-5 text-[17px] text-sheet transition-colors duration-150 hover:bg-ink/90"
        >
          Oefen dit woord <ArrowRight className="h-5 w-5" strokeWidth={2.6} aria-hidden />
        </Link>
      </section>

      <section className="mt-8">
        <div className="flex items-center justify-between gap-3">
          <Label>Hoe het ervoor staat</Label>
          <TextAction onClick={() => setEditing(true)}>Aanpassen</TextAction>
        </div>
        <p className="mt-1">
          {howItStands(recall)}
          {stumbles.includes(word.id) && ' Het is een struikelwoord.'}
          {recall !== null && turns && turns.days > 0 && (
            <span className="text-ink-weak">
              {' '}Gevraagd op {turns.days} {turns.days === 1 ? 'dag' : 'dagen'},{' '}
              {turns.lastWrong === null ? 'nog nooit mis.'
                : `waarvan ${turns.wrong} keer mis, voor het laatst ${turns.lastWrong === today ? 'vandaag' : `op ${dateShort(turns.lastWrong)}`}.`}
            </span>
          )}
        </p>
      </section>

      {samples.length > 0 && (
        <section className="mt-8">
          <Label>In zinnen</Label>
          <ul className="mt-2 divide-y divide-hair rounded-sign bg-sheet">
            {samples.map(s => (
              <li key={s.id} className="flex items-start gap-2 py-3 pl-4 pr-2">
                <div className="min-w-0 flex-1">
                  <p lang="it" className="text-lg font-medium leading-snug">
                    {s.it.map((p, i) => (p.wordId === word.id ? <b key={i} className="italian">{p.text}</b> : <span key={i}>{p.text}</span>))}
                  </p>
                  <p className="mt-0.5 text-sm text-ink-weak">{plain(s.nl)}</p>
                </div>
                <SpeakButton text={plain(s.it)} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {mistakes.length > 0 && (
        <section className="mt-8">
          <Label>Uit je lessen</Label>
          <ul className="mt-2 divide-y divide-hair rounded-sign bg-sheet">
            {mistakes.map(e => (
              <li key={`${e.lesson}|${e.key}`}>
                <Link to={`/lessen/${e.lesson}`} className="block px-4 py-3 transition-colors duration-150 hover:bg-press/60">
                  <SentenceDiff said={e.said} right={e.correct} label="Jij zei" />
                  <span className="mt-1 block text-sm text-ink-weak">Les van {dateShort(e.date)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Screen>
  );
}
