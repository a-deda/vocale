import React from 'react';
import { ArrowLeft, Menu as MenuIcon, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import Nav from '@/components/tram/Nav';
import Track from '@/components/tram/Track';
import type { LineStyle } from '@/components/tram/lines';

/** De bouwstenen van elk scherm: bord, knop, rij, kop. */

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <span className="sign text-[22px] leading-none tracking-[-0.045em]">vocale</span>
    </span>
  );
}

/** Een licht vlak voor lijsten en cijfers. */
export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div {...props} className={cn('rounded-sign bg-sheet p-5', className)} />;
}

/** Kop boven een blok. */
export function Label({ className, children }: { className?: string; children: React.ReactNode }) {
  return <h2 className={cn('sign text-lg', className)}>{children}</h2>;
}

/** Bijschrift met cijfers: gewoon klein, cijfers op gelijke breedte. */
export function Data({ className, children }: { className?: string; children: React.ReactNode }) {
  return <span className={cn('tabular text-sm text-ink-weak', className)}>{children}</span>;
}

/** Italiaans zoals de app het toont. De taal staat erbij voor schermlezers en afbreken. */
export function ItalianText({ className, children }: { className?: string; children: React.ReactNode }) {
  return <span lang="it" className={cn('italian', className)}>{children}</span>;
}

type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'light';

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-ink text-sheet hover:bg-ink/90 active:bg-ink/80 disabled:bg-press disabled:text-ink-weak',
  /** Op een donker bord. */
  light: 'bg-sheet text-ink hover:bg-sheet/90 active:bg-sheet/80 disabled:opacity-60',
  secondary: 'bg-sheet text-ink hover:bg-press active:bg-press disabled:text-ink-weak',
  quiet: 'bg-transparent text-ink shadow-[inset_0_0_0_2px_oklch(var(--ink)/0.22)] hover:bg-ink/5 active:bg-ink/10 disabled:text-ink-weak',
};

export const Button = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }
>(({ variant = 'primary', className, ...props }, ref) => (
  <button
    ref={ref}
    type="button"
    {...props}
    className={cn(
      'sign flex min-h-[54px] w-full items-center justify-center gap-2 rounded-sign px-5 text-[17px]',
      'transition-colors duration-150 disabled:cursor-not-allowed',
      BUTTON_VARIANTS[variant],
      className,
    )}
  />
));
Button.displayName = 'Button';

/** Een actie als tekst: onderstreept, met een raakvlak van 44px. */
export function TextAction({ className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        'inline-flex min-h-[44px] items-center text-sm font-semibold underline decoration-[1.5px] underline-offset-4',
        'transition-opacity duration-150 hover:opacity-75 disabled:opacity-50',
        className,
      )}
    />
  );
}

export function Hairline({ className }: { className?: string }) {
  return <div className={cn('h-px bg-hair', className)} />;
}

export function IconButton({ label, className, children, ...props }:
  React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      {...props}
      aria-label={label}
      className={cn(
        'grid h-11 w-11 flex-none place-items-center rounded-full transition-colors duration-150 hover:bg-ink/5 active:bg-ink/10',
        className,
      )}
    >
      {children}
    </button>
  );
}

/**
 * Een gewoon scherm: navigatie onderaan op de telefoon, links op een breed scherm.
 * `wide` geeft de inhoud op een groot scherm twee kolommen de ruimte.
 */
export function Screen({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="min-h-dvh lg:pl-[232px]">
      <Nav />
      <main
        className={cn(
          'screen-top mx-auto w-full px-4 pb-[calc(var(--nav-h)+32px)] sm:px-6 lg:px-10 lg:pb-16 lg:pt-10',
          wide ? 'max-w-[1120px]' : 'max-w-[680px]',
        )}
      >
        {children}
      </main>
    </div>
  );
}

/** Kop van een hoofdscherm: titel links, menu rechts (op een breed scherm staat dat in de balk). */
export function ScreenHeader({ title, sub, lang }: { title: React.ReactNode; sub?: React.ReactNode; lang?: string }) {
  return (
    <header className="mb-5 flex items-start justify-between gap-4 lg:mb-8">
      <div className="min-w-0 pt-1">
        <h1 lang={lang} className="sign text-3xl lg:text-4xl">{title}</h1>
        {sub && <p className="mt-1 text-ink-weak">{sub}</p>}
      </div>
      <Link
        to="/menu"
        aria-label="Menu"
        className="-mr-2 grid h-11 w-11 flex-none place-items-center rounded-full transition-colors duration-150 hover:bg-ink/5 active:bg-ink/10 lg:hidden"
      >
        <MenuIcon className="h-6 w-6" strokeWidth={2.2} aria-hidden />
      </Link>
    </header>
  );
}

/** Kop van een onderliggend scherm: terug, en dan de titel. */
export function BackHeader({
  onBack, title, sub, label = 'Terug',
}: { onBack: () => void; title?: React.ReactNode; sub?: React.ReactNode; label?: string }) {
  return (
    <header className="mb-5 lg:mb-8">
      <button
        type="button"
        onClick={onBack}
        className="-ml-2 mb-1 inline-flex min-h-[44px] items-center gap-1.5 rounded-sign px-2 text-sm font-semibold transition-colors duration-150 hover:bg-ink/5"
      >
        <ArrowLeft className="h-5 w-5" strokeWidth={2.4} aria-hidden /> {label}
      </button>
      {title && <h1 className="sign text-3xl">{title}</h1>}
      {sub && <p className="mt-1 text-ink-weak">{sub}</p>}
    </header>
  );
}

/**
 * Het scherm tijdens een les. Boven het bord in de kleur van de lijn, eronder je
 * antwoord. Geen navigatie: je bent onderweg.
 */
export function SessionScreen({
  line, position, total, onClose, label, board, children, aside, titled = false,
}: {
  line: LineStyle;
  position?: number;
  total?: number;
  onClose: () => void;
  /** Klein kopje op het bord: wat er van je gevraagd wordt. */
  label?: React.ReactNode;
  board: React.ReactNode;
  children?: React.ReactNode;
  aside?: React.ReactNode;
  /** Het bord heeft zelf al een kop. */
  titled?: boolean;
}) {
  return (
    <main className="flex min-h-dvh flex-col">
      {!titled && <h1 className="sr-only">{line.name}</h1>}
      <div className={cn(line.panel, 'screen-top px-4 pb-6 sm:px-6 lg:pb-9')}>
        <div className="mx-auto w-full max-w-[680px]">
          <div className="-mx-2 flex items-center gap-1">
            <button
              type="button"
              onClick={onClose}
              aria-label="Les sluiten"
              className={cn(
                'grid h-11 w-11 flex-none place-items-center rounded-full transition-colors duration-150',
                line.dark ? 'hover:bg-sheet/15' : 'hover:bg-ink/10',
              )}
            >
              <X className="h-6 w-6" strokeWidth={2.4} aria-hidden />
            </button>
            {total !== undefined && position !== undefined && (
              <>
                <Track position={position} total={total} dark={line.dark} />
                <span className="tabular min-w-[52px] pr-2 text-right text-sm font-semibold">
                  {Math.min(position, total)} / {total}
                </span>
              </>
            )}
            {aside}
          </div>
          {label && <div className={cn('mt-3 text-sm font-semibold sm:mt-5', line.soft)}>{label}</div>}
          <div className="mt-1.5">{board}</div>
        </div>
      </div>
      <div className="mx-auto w-full max-w-[728px] flex-1 px-4 pb-[calc(24px+env(safe-area-inset-bottom))] pt-4 sm:px-6 lg:pt-6">
        {children}
      </div>
    </main>
  );
}

/** Een plek die nog leeg is, of iets dat niet lukte: wat er is, en wat je kunt doen. */
export function Notice({
  title, children, action, tone = 'plain', className,
}: {
  title?: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
  tone?: 'plain' | 'warn';
  className?: string;
}) {
  return (
    <div className={cn('rounded-sign p-5', tone === 'warn' ? 'bg-giallo/35' : 'bg-sheet', className)}>
      {title && <p className="sign text-lg">{title}</p>}
      {children && <div className={cn('text-ink-weak', tone === 'warn' && 'text-ink', title && 'mt-1.5')}>{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
