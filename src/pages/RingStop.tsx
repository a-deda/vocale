import { useMemo, useState } from 'react';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useGrammar } from '@/components/GrammarProvider';
import { useStore } from '@/components/StoreProvider';
import { SpeakButton } from '@/components/grammar/Sentence';
import CorrectionEditor from '@/components/study/CorrectionEditor';
import LineBadge from '@/components/tram/LineBadge';
import { PAROLE } from '@/components/tram/lines';
import { BackHeader, Label, Notice, Screen, TextAction } from '@/components/vocale/Primitives';
import WordList from '@/components/vocale/WordList';
import { retrievabilityToday, startingState, strongestState, wordState } from '@/lib/fsrs';
import { plain, render, variantCount } from '@/lib/ring/sentence';
import { ringStop } from '@/lib/ring/stops';
import { cn } from '@/lib/utils';

const SAMPLES = 3;

/** Eén halte van de ring: haar woorden, een paar zinnen, en de rit ernaartoe. */
export default function RingStopPage() {
  const navigate = useNavigate();
  const { halte } = useParams();
  const { words, fsrsStates, updateWord } = useStore();
  const { stops, lap, sentences, today } = useGrammar();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [round, setRound] = useState(0);

  const info = ringStop(halte);
  const tally = stops.find(s => s.key === halte);

  // Wat het verst weg is staat bovenaan: dat is wat er als eerste langskomt.
  const rows = useMemo(() => words
    .filter(w => w.category === halte)
    .map(word => {
      const states = fsrsStates[word.id] ?? {};
      const start = startingState(states, 'typed_nl_it');
      return {
        word, state: wordState(states, today), stability: strongestState(states)?.stability ?? null,
        recall: start.stability === null ? -1 : retrievabilityToday(start, today) ?? 0,
      };
    })
    .sort((a, b) => a.recall - b.recall), [words, fsrsStates, halte, today]);

  const samples = useMemo(() => {
    const pool = sentences.filter(s => s.theme === halte);
    const from = pool.length ? Math.floor(Math.random() * pool.length) : 0;
    return Array.from({ length: Math.min(SAMPLES, pool.length) }, (_, i) => pool[(from + i * 7) % pool.length])
      .filter((s, i, all) => all.indexOf(s) === i)
      .map(s => render(s, Math.floor(Math.random() * variantCount(s))));
    // `round` laat andere zinnen zien.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sentences, halte, round]);

  const back = () => navigate('/woorden');
  const editing = editingId ? words.find(w => w.id === editingId) : undefined;

  if (!info || !tally) {
    return (
      <Screen>
        <BackHeader onBack={back} title={info?.name ?? 'Halte'} label="Woorden" />
        <Notice title="Deze halte heeft nog geen woorden">
          Nieuwe woorden krijgen vanzelf een halte. Dat gebeurt één keer per week.
        </Notice>
      </Screen>
    );
  }

  if (editing) {
    return (
      <Screen>
        <BackHeader onBack={() => setEditingId(null)} title="Woord aanpassen" label={info.name} />
        <CorrectionEditor
          word={editing} input="" typedDutch={false} showUseMyAnswer={false}
          onCancel={() => setEditingId(null)}
          onSave={(original, translation) => {
            if (original && translation) void updateWord(editing.id, { original, translation });
            setEditingId(null);
          }}
        />
      </Screen>
    );
  }

  const done = lap?.visited.has(info.key);
  return (
    <Screen>
      <BackHeader onBack={back} label="Woorden" />
      <section className={cn('rounded-sign p-4 sm:p-5', PAROLE.panel)}>
        <div className="flex items-center gap-3">
          <LineBadge line={PAROLE} size="lg" invert />
          <div className="min-w-0">
            <h1 lang="it" className="sign text-3xl leading-tight">{info.name}</h1>
            <p className={cn('font-medium', PAROLE.soft)}>{info.nl}</p>
          </div>
        </div>
        <p className="mt-3.5 text-lg font-semibold leading-snug">
          Je kent er nu naar schatting {Math.round(tally.known)} van de {tally.count}.
        </p>
        <Link
          to={`/studeren/${info.key}`}
          className="sign mt-4 flex min-h-[52px] items-center justify-center gap-2 rounded-sign bg-ink px-5 text-[17px] text-sheet transition-colors duration-150 hover:bg-ink/90"
        >
          {done ? 'Nog een keer' : 'Begin'} <ArrowRight className="h-5 w-5" strokeWidth={2.6} aria-hidden />
        </Link>
      </section>

      {samples.length > 0 && (
        <section className="mt-8">
          <div className="flex items-center justify-between gap-3">
            <Label>In zinnen</Label>
            <TextAction onClick={() => setRound(r => r + 1)} className="gap-1.5">
              <RefreshCw className="h-4 w-4" strokeWidth={2.4} aria-hidden /> Andere zinnen
            </TextAction>
          </div>
          <ul className="mt-1 divide-y divide-hair rounded-sign bg-sheet">
            {samples.map(s => (
              <li key={s.id} className="flex items-start gap-2 py-3 pl-4 pr-2">
                <div className="min-w-0 flex-1">
                  <p lang="it" className="text-lg font-medium leading-snug">
                    {s.it.map((p, i) => (p.wordId ? <b key={i} className="italian">{p.text}</b> : <span key={i}>{p.text}</span>))}
                  </p>
                  <p className="mt-0.5 text-sm text-ink-weak">{plain(s.nl)}</p>
                </div>
                <SpeakButton text={plain(s.it)} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-8">
        <Label>Woorden</Label>
        <WordList className="mt-2" rows={rows} onPick={setEditingId} />
        <p className="mt-3 text-sm text-ink-weak">
          Bovenaan staat wat het verst weg is. Tik op een woord om het te wijzigen.
        </p>
      </section>
    </Screen>
  );
}
