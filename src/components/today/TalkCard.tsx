import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import ShareBar, { ShareLegend } from '@/components/stats/ShareBar';
import { Label } from '@/components/vocale/Primitives';
import { dateShort } from '@/lib/dates';
import { shareOf } from '@/lib/talk';
import type { LessonTalk } from '@/lib/use-talk';

/** Na een les: hoeveel jij zei, naast de docent en naast de vorige keer. */
export default function TalkCard({ last, before }: { last: LessonTalk; before?: LessonTalk }) {
  return (
    <section aria-labelledby="spreekmeter" className="rounded-sign bg-sheet p-4 sm:p-5">
      <div id="spreekmeter"><Label>Zelf gezegd in je les</Label></div>
      <p className="mt-3 flex items-end gap-2.5">
        <span className="roll text-[52px] leading-[0.85]">{last.mine}</span>
        <span className="leading-tight">
          <b>woorden</b>
          {before && <span className="block text-sm text-ink-weak">vorige les {before.mine}</span>}
        </span>
      </p>
      <div className="mt-4 grid gap-2">
        <ShareBar label="nu" share={shareOf(last)} />
        {before && <ShareBar label={dateShort(before.date)} share={shareOf(before)} />}
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-3">
        <ShareLegend />
        <Link to="/cijfers?tab=spreken" className="-my-2 inline-flex min-h-[44px] items-center gap-0.5 text-sm font-semibold underline underline-offset-4">
          Meer <span className="sr-only">over spreken</span><ChevronRight className="h-4 w-4" strokeWidth={2.4} aria-hidden />
        </Link>
      </div>
    </section>
  );
}
