import React from 'react';
import { Label } from '@/components/vocale/Primitives';
import { cn } from '@/lib/utils';

/** Eén vraag, één antwoord: kop, eventueel een toelichting, dan de cijfers. */
export function StatBlock({
  label, note, className, children,
}: { label: string; note?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section className={cn('min-w-0 rounded-sign bg-sheet p-4 sm:p-5', className)}>
      <Label>{label}</Label>
      {note && <p className="mt-0.5 text-sm text-ink-weak">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Wat een blok zegt als het nog niets te tonen heeft, en wanneer het zich vult. */
export function EmptyNote({ title, body }: { title: string; body?: string }) {
  return (
    <div>
      <p className="font-semibold">{title}</p>
      {body && <p className="mt-0.5 text-ink-weak">{body}</p>}
    </div>
  );
}

/** Legenda met vierkantjes; nodig zodra er twee reeksen zijn. */
export function Legend({ items }: { items: { label: string; className: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-weak">
      {items.map(i => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span className={cn('h-3 w-3 rounded-[3px]', i.className)} aria-hidden />{i.label}
        </li>
      ))}
    </ul>
  );
}

/** Dezelfde cijfers als tabel, voor wie de grafiek niet kan zien of precies wil lezen. */
export function ChartTable({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <details className="group mt-2">
      <summary className="inline-flex min-h-[44px] cursor-pointer list-none items-center text-sm font-semibold underline underline-offset-4 [&::-webkit-details-marker]:hidden">
        <span className="group-open:hidden">Toon als tabel</span>
        <span className="hidden group-open:inline">Verberg tabel</span>
      </summary>
      <div className="overflow-x-auto">
        <table className="tabular w-full text-left text-sm">
          <thead>
            <tr className="border-b-2 border-ink">
              {head.map((h, i) => <th key={h} scope="col" className={cn('py-1.5 pr-3 font-semibold', i > 0 && 'text-right')}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={row[0]} className="border-b border-hair">
                {row.map((cell, i) => i === 0
                  ? <th key={i} scope="row" className="py-1.5 pr-3 font-normal text-ink-weak">{cell}</th>
                  : <td key={i} className="py-1.5 pr-3 text-right">{cell}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
