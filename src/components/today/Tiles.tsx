import { Link } from 'react-router-dom';
import LineBadge from '@/components/tram/LineBadge';
import type { LineStyle } from '@/components/tram/lines';

export interface TileInfo { to: string; line: LineStyle; name: string; about: string }

/** Vier manieren om zelf te kiezen. Elke tegel is in zijn geheel de knop. */
export default function Tiles({ tiles }: { tiles: TileInfo[] }) {
  return (
    <ul className="grid grid-cols-2 gap-2.5 lg:grid-cols-4 lg:gap-4">
      {tiles.map(t => (
        <li key={t.to}>
          <Link to={t.to} className="flex h-full min-h-[124px] flex-col rounded-sign bg-sheet p-3.5 transition-colors duration-150 hover:bg-press">
            <LineBadge line={t.line} />
            <span className="mt-auto pt-3">
              <span className="sign block text-lg leading-tight">{t.name}</span>
              <span className="mt-0.5 block text-sm leading-snug text-ink-weak">{t.about}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
