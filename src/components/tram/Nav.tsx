import { NavLink } from 'react-router-dom';
import { BarChart3, BookOpenText, Languages, MessagesSquare, Settings2, TramFront } from 'lucide-react';
import { cn } from '@/lib/utils';

const ITEMS = [
  { to: '/', label: 'Vandaag', icon: TramFront, end: true },
  { to: '/woorden', label: 'Woorden', icon: Languages },
  { to: '/grammatica', label: 'Grammatica', icon: BookOpenText },
  { to: '/lessen', label: 'Lessen', icon: MessagesSquare },
  { to: '/cijfers', label: 'Cijfers', icon: BarChart3 },
];

/**
 * Onderaan op de telefoon, als balk links op een breed scherm. Het actieve scherm
 * is een zwart vlak, zoals de halte waar je staat op een lijnkaart.
 */
export default function Nav() {
  return (
    <nav
      aria-label="Hoofdmenu"
      className={cn(
        'fixed inset-x-0 bottom-0 z-30 border-t border-hair bg-sheet pb-[env(safe-area-inset-bottom)]',
        'lg:inset-y-0 lg:left-0 lg:right-auto lg:w-[232px] lg:border-r lg:border-t-0 lg:px-4 lg:py-8',
      )}
    >
      <div className="sign mb-8 hidden px-3 text-[27px] leading-none tracking-[-0.045em] lg:block">vocale</div>
      <ul className="mx-auto flex max-w-[560px] lg:max-w-none lg:flex-col lg:gap-1">
        {ITEMS.map(({ to, label, icon: Icon, end }) => (
          <li key={to} className="min-w-0 flex-1">
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) => cn(
                'group flex h-[60px] flex-col items-center justify-center gap-[3px] text-[12px] font-semibold leading-none [font-stretch:86%]',
                'lg:h-12 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-sign lg:px-3 lg:text-base lg:[font-stretch:100%]',
                isActive ? 'text-ink lg:bg-ink lg:text-sheet' : 'text-ink-weak hover:text-ink lg:hover:bg-ink/5',
              )}
            >
              {({ isActive }) => (
                <>
                  <span
                    className={cn(
                      'grid h-7 w-[46px] place-items-center rounded-full transition-colors duration-150 lg:w-auto',
                      isActive && 'bg-ink text-sheet lg:bg-transparent',
                    )}
                  >
                    <Icon className="h-[21px] w-[21px]" strokeWidth={2.1} aria-hidden />
                  </span>
                  {label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
      <NavLink
        to="/menu"
        className={({ isActive }) => cn(
          'absolute inset-x-4 bottom-8 hidden h-12 items-center gap-3 rounded-sign px-3 font-semibold lg:flex',
          isActive ? 'bg-ink text-sheet' : 'text-ink-weak hover:bg-ink/5 hover:text-ink',
        )}
      >
        <Settings2 className="h-[21px] w-[21px]" strokeWidth={2.1} aria-hidden /> Instellingen
      </NavLink>
    </nav>
  );
}
