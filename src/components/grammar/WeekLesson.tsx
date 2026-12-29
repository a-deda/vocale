import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useGrammar } from '@/components/GrammarProvider';
import LineBadge from '@/components/tram/LineBadge';
import { CAPOLINEA } from '@/components/tram/lines';
import { WEEKDAYS_NL } from '@/lib/dates';
import { construction } from '@/lib/grammar/constructions';
import { cn } from '@/lib/utils';

/** De weekles: één onderwerp per week de diepte in. */
export default function WeekLesson() {
  const { terminus } = useGrammar().route;
  const topic = construction(terminus.construction);
  return (
    <section aria-label="De weekles" className="rubber on-dark rounded-sign p-4 text-sheet sm:p-5">
      <div className="flex items-center gap-3">
        <LineBadge line={CAPOLINEA} size="lg" invert />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-sheet/85">Weekles</p>
          <h2 lang="it" className="sign text-2xl leading-tight">{topic.label}</h2>
        </div>
      </div>
      <p className="mt-3 text-sm text-sheet/85">
        {terminus.done
          ? 'Gedaan. Volgende week ligt er een nieuw onderwerp.'
          : <>{topic.nl}. {terminus.ready ? 'Neem er een kwartier tot een half uur voor.' : `Staat klaar voor ${WEEKDAYS_NL[terminus.day]}, eerder mag ook.`}</>}
      </p>
      {!terminus.done && (
        <Link
          to="/capolinea"
          className={cn(
            'sign mt-4 flex min-h-[52px] items-center justify-center gap-2 rounded-sign px-5 text-[17px] transition-colors duration-150',
            terminus.ready ? 'bg-sheet text-ink hover:bg-sheet/90' : 'text-sheet shadow-[inset_0_0_0_2px_oklch(var(--sheet)/0.45)] hover:bg-sheet/10',
          )}
        >
          Bekijk de weekles <ArrowRight className="h-5 w-5" strokeWidth={2.6} aria-hidden />
        </Link>
      )}
    </section>
  );
}
