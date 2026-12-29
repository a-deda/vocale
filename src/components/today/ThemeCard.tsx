import { Link } from 'react-router-dom';
import ThemeRing from '@/components/ring/ThemeRing';
import { Label } from '@/components/vocale/Primitives';
import { shareKnown } from '@/lib/ring/themes';
import type { ThemeInfo } from '@/lib/ring/themes';

/** Je woordenschat per thema. Tik op een zwak thema en je rijdt erheen. */
export default function ThemeCard({ themes, total, forward, weak }: {
  themes: ThemeInfo[]; total: number; forward: ThemeInfo[]; weak: ThemeInfo[];
}) {
  return (
    <section aria-labelledby="themakaart" className="rounded-sign bg-sheet p-4 sm:p-5">
      <div id="themakaart"><Label>Je woordenschat per thema</Label></div>
      <div className="mt-3 flex items-center gap-5">
        <Link to="/woorden" aria-label={`Alle thema's. Je kent nu naar schatting ${Math.round(total * 100)} procent van je woorden.`} className="flex-none rounded-full">
          <ThemeRing parts={themes.map(t => ({ key: t.key, share: shareKnown(t) }))} total={total} className="h-[136px] w-[136px] sm:h-[168px] sm:w-[168px]" />
        </Link>
        <div className="min-w-0 flex-1">
          {forward.length > 0 && (
            <>
              <h3 className="text-sm font-semibold">Vooruit vandaag</h3>
              <p lang="it" className="mb-2.5 leading-snug text-ink-weak">{forward.map(t => t.name).join(', ')}</p>
            </>
          )}
          {weak.length > 0 && (
            <>
              <h3 className="text-sm font-semibold">Kan sterker</h3>
              <ul className="flex flex-wrap gap-x-4">
                {weak.map(t => (
                  <li key={t.key}>
                    <Link to={`/studeren/${t.key}`} lang="it" className="inline-flex min-h-[44px] items-center font-semibold underline decoration-[1.5px] underline-offset-4">{t.name}</Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
