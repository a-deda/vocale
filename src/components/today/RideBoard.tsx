import { ArrowRight, Check } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

/** Het hele bord is de knop. Wat er in de rit zit hoef je niet te weten om te vertrekken. */
export default function RideBoard({ rode }: { rode: boolean }) {
  return (
    <Link
      to="/studeren"
      className={cn(
        'group flex min-h-[156px] items-end justify-between gap-4 rounded-sign px-5 py-[22px] transition-[filter,background-color] duration-150 lg:min-h-[210px] lg:p-8',
        rode ? 'bg-sheet hover:bg-press' : 'on-light bg-arancio text-ink hover:brightness-[0.96] active:brightness-[0.92]',
      )}
    >
      <h2 className="sign text-[34px] leading-[1.06] lg:text-[46px]">
        {rode ? <>Gereden.<br />Nog een rit?</> : <>De rit<br />van vandaag</>}
      </h2>
      <span className="grid h-[60px] w-[60px] flex-none place-items-center rounded-full bg-ink text-sheet lg:h-[72px] lg:w-[72px]">
        {rode
          ? <Check className="h-7 w-7" strokeWidth={3} aria-hidden />
          : <ArrowRight className="h-[30px] w-[30px] transition-transform duration-150 group-hover:translate-x-0.5" strokeWidth={2.6} aria-hidden />}
      </span>
    </Link>
  );
}
