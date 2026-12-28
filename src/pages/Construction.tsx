import { useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useGrammar } from '@/components/GrammarProvider';
import TheoryView from '@/components/grammar/TheoryView';
import LineBadge from '@/components/tram/LineBadge';
import { lineName, lineOfConstruction } from '@/components/tram/lines';
import { BackHeader, Button, Notice, Screen } from '@/components/vocale/Primitives';
import { construction, isConstructionId } from '@/lib/grammar/constructions';
import type { ConstructionId } from '@/lib/grammar/constructions';
import { accuracyOf } from '@/lib/grammar/priority';
import { progressText } from '@/lib/grammar/progress-text';
import { useBank } from '@/lib/grammar/use-bank';
import { useBack } from '@/lib/use-back';
import { cn } from '@/lib/utils';

export default function Construction() {
  const { id } = useParams();
  const back = useBack('/grammatica');
  const navigate = useNavigate();
  if (!isConstructionId(id)) {
    return (
      <Screen>
        <BackHeader onBack={back} />
        <Notice title="Deze halte bestaat niet" action={<Button onClick={() => navigate('/grammatica')}>Naar de netkaart</Button>} />
      </Screen>
    );
  }
  return <Station key={id} id={id} onBack={back} />;
}

/** Eén halte: hoe je ervoor staat, oefenen, en de uitleg om na te lezen. */
function Station({ id, onBack }: { id: ConstructionId; onBack: () => void }) {
  const { states, logs, signals, today, ai, generating, generateFor, freshCount, route, choose } = useGrammar();
  const bank = useBank();
  const [message, setMessage] = useState<string | null>(null);

  const info = construction(id);
  const line = lineOfConstruction(id);
  const accuracy = accuracyOf(logs, id);
  const count = (type: 'avoided' | 'error' | 'used_well') => signals.filter(s => s.construction === id && s.type === type).length;
  const fresh = freshCount(id);

  const inLessons = [
    count('avoided') > 0 && `${count('avoided')}× ontweken`,
    count('error') > 0 && `${count('error')}× fout`,
    count('used_well') > 0 && `${count('used_well')}× goed gebruikt`,
  ].filter(Boolean).join(', ');

  const make = async () => {
    setMessage(null);
    const made = await generateFor(id);
    setMessage(made ? `${made} verse oefeningen staan klaar. Je krijgt ze als eerste.` : 'Dat lukte nu niet. Probeer het straks nog eens.');
  };

  const isWeek = route.terminus.construction === id;

  return (
    <Screen wide>
      <BackHeader onBack={onBack} />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-10">
        <div className="grid gap-4 lg:sticky lg:top-10 lg:order-2">
          <section className={cn('rounded-sign p-4 sm:p-5', line.panel)}>
            <div className="flex items-center gap-3">
              <LineBadge line={line} size="lg" invert />
              <p className={cn('text-sm font-semibold', line.soft)}>{lineName(id)}</p>
            </div>
            <h1 lang="it" className="sign mt-3 text-3xl">{info.label}</h1>
            <p className="mt-1.5 text-lg">{info.nl}</p>
            <p lang="it" className="italian mt-3 text-lg">{info.example}</p>
            <Link
              to={`/les/${id}`}
              className={cn(
                'sign mt-4 flex min-h-[52px] items-center justify-center gap-2 rounded-sign px-5 text-[17px] transition-colors duration-150',
                line.dark ? 'bg-sheet text-ink hover:bg-sheet/90' : 'bg-ink text-sheet hover:bg-ink/90',
              )}
            >
              Oefen vijf minuten <ArrowRight className="h-5 w-5" strokeWidth={2.6} aria-hidden />
            </Link>
          </section>

          <dl className="divide-y divide-hair rounded-sign bg-sheet px-4">
            <Fact label="Stand">{progressText(states[id], today)}</Fact>
            <Fact label="In één keer goed">
              {accuracy.count > 0 ? `${Math.round(accuracy.share * 100)}% van je laatste ${accuracy.count}` : 'nog niet geoefend'}
            </Fact>
            {inLessons && <Fact label="In je lessen">{inLessons}</Fact>}
            {fresh > 0 && <Fact label="Verse oefeningen">{fresh} klaar</Fact>}
          </dl>

          {ai === 'ready' && (
            <Button variant="secondary" disabled={generating !== null} onClick={() => void make()}>
              <Sparkles className="h-5 w-5" strokeWidth={2.2} aria-hidden />
              {generating === id ? 'Wordt gemaakt, even geduld' : 'Maak verse oefeningen'}
            </Button>
          )}
          {message && <p role="status" className="px-1 text-sm">{message}</p>}
          {!isWeek && !route.terminus.done && (
            <Button variant="quiet" onClick={() => { choose('week', id); setMessage('Dit is nu het onderwerp van je weekles.'); }}>
              Maak dit de weekles
            </Button>
          )}
          {isWeek && !route.terminus.done && (
            <p className="px-1 text-sm text-ink-weak">
              Dit is het onderwerp van je <Link to="/capolinea" className="font-semibold text-ink underline underline-offset-4">weekles</Link>.
            </p>
          )}
        </div>

        <div className="min-w-0">
          {bank === 'failed'
            ? <Notice title="De uitleg laadt niet">Controleer je verbinding en open dit scherm opnieuw.</Notice>
            : bank
              ? <TheoryView theory={bank.BANK[id].theory} />
              : <div className="h-[420px] animate-pulse rounded-sign bg-press" aria-busy="true" aria-label="Laden" />}
        </div>
      </div>
    </Screen>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3">
      <dt className="text-ink-weak">{label}</dt>
      <dd className="tabular text-right font-semibold">{children}</dd>
    </div>
  );
}
