import { Check, X } from 'lucide-react';
import type { Theory } from '@/lib/grammar/types';
import { cn } from '@/lib/utils';
import { SpeakButton } from './Sentence';

/** `-ete` en `-anno` zijn uitgangen: het streepje mag niet alleen op de vorige regel blijven staan. */
const keepEndings = (s: string) => s.replace(/(^|[\s(])-(?=\p{L})/gu, '$1-\u2060');

/** De uitleg van één constructie: wanneer, hoe, de vormen, de valkuilen, voorbeelden. */
export default function TheoryView({ theory, className }: { theory: Theory; className?: string }) {
  return (
    <div className={cn('grid grid-cols-1 gap-7', className)}>
      <section>
        <h2 className="sign text-lg">Wanneer</h2>
        <p className="mt-1.5 max-w-[62ch] text-lg">{keepEndings(theory.when)}</p>
        {theory.signals && theory.signals.length > 0 && (
          <>
            <p className="mt-3 text-sm text-ink-weak">Vaak in de buurt van</p>
            <ul className="mt-1.5 flex flex-wrap gap-1.5">
              {theory.signals.map(s => (
                <li key={s} lang="it" className="italian rounded-key bg-sheet px-2.5 py-1 text-base">{s}</li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section>
        <h2 className="sign text-lg">Hoe</h2>
        <p className="mt-1.5 max-w-[62ch]">{keepEndings(theory.how)}</p>
      </section>

      {theory.forms.map(form => (
        <section key={form.caption}>
          <h2 className="sign text-lg">{form.caption}</h2>
          <div className="-mx-4 mt-2 overflow-x-auto px-4 no-bar sm:mx-0 sm:px-0" tabIndex={0} role="group" aria-label={form.caption}>
            <table className="w-full border-collapse overflow-hidden rounded-sign bg-sheet text-left">
              {form.head.some(Boolean) && (
                <thead>
                  <tr className="border-b-2 border-ink">
                    {form.head.map((h, i) => !h ? <td key={i} /> : <th key={i} scope="col" lang="it" className="px-3.5 py-2 text-sm font-semibold first:pl-4 max-sm:px-2.5 max-[359px]:px-1.5 max-sm:first:pl-3.5">{h}</th>)}
                  </tr>
                </thead>
              )}
              <tbody>
                {form.rows.map((row, r) => (
                  <tr key={r} className="border-b border-hair align-top last:border-0">
                    {row.map((cell, i) => i === 0
                      ? <th key={i} scope="row" lang="it" className="py-2 pl-4 pr-3.5 text-base font-medium text-ink-weak max-sm:pl-3.5 max-sm:pr-2.5 max-sm:text-[15px] max-[359px]:text-sm">{cell}</th>
                      : <td key={i} lang="it" className="italian px-3.5 py-2 text-base max-sm:px-2.5 max-[359px]:px-1.5 max-sm:text-[15px] max-[359px]:text-sm max-sm:[font-stretch:100%]">{cell}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      <section>
        <h2 className="sign text-lg">Voorbeelden</h2>
        <ul className="mt-2 divide-y divide-hair rounded-sign bg-sheet px-4">
          {theory.examples.map(e => (
            <li key={e.it} className="flex items-center gap-2 py-3">
              <div className="min-w-0 flex-1">
                <p lang="it" className="italian text-lg">{e.it}</p>
                <p className="text-sm text-ink-weak">{e.nl}</p>
              </div>
              <SpeakButton text={e.it} className="-mr-2" />
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="sign text-lg">Waar het misgaat</h2>
        <ul className="mt-2 divide-y divide-hair rounded-sign bg-sheet px-4">
          {theory.traps.map(t => (
            <li key={t.wrong} className="py-3.5">
              <p className="flex items-start gap-2.5 text-ink-weak">
                <X className="mt-1 h-[18px] w-[18px] flex-none text-fout" strokeWidth={3} aria-label="Fout" />
                <span lang="it">{t.wrong}</span>
              </p>
              <p className="mt-1 flex items-start gap-2.5">
                <Check className="mt-1 h-[18px] w-[18px] flex-none text-goed" strokeWidth={3} aria-label="Goed" />
                <span lang="it" className="italian">{t.right}</span>
              </p>
              <p className="ml-7 mt-1 text-sm text-ink-weak">{t.why}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
