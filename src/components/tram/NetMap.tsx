import { constructionsOnLine, LINES } from '@/lib/grammar/constructions';
import type { ConstructionId, LineId } from '@/lib/grammar/constructions';
import type { Progress } from '@/lib/grammar/schedule';
import type { Lap } from '@/lib/ring/lap';
import { RingLine } from '@/components/ring/RingLine';
import { grammarLine } from './lines';

/**
 * De netkaart: vijf grammaticalijnen met twintig haltes, en daaromheen de ring met
 * je woorden. Hoe voller een halte, hoe beter je hem kent. De kaart is het
 * overzicht; de lijst eronder is om op te tikken en voor schermlezers.
 */

type Point = [number, number];

/** Knikpunten op een rooster van 360 bij 236, met alleen hoeken van 45 graden. */
const PATHS: Record<LineId, Point[]> = {
  congiuntivo: [[24, 30], [168, 30], [214, 76], [336, 76]],
  ipotesi: [[24, 84], [104, 84], [176, 156], [336, 156]],
  tempi: [[24, 206], [92, 206], [200, 98], [252, 98], [334, 180], [334, 212]],
  pronomi: [[262, 24], [262, 134], [218, 178], [218, 214]],
  frase: [[24, 146], [118, 146], [152, 112], [152, 60], [190, 22], [230, 22]],
};

/** Plek van elke halte, als aandeel van de lijnlengte. */
const STOPS: Record<LineId, number[]> = {
  congiuntivo: [0.2, 0.62, 0.96],
  ipotesi: [0.13, 0.33, 0.6, 0.78, 0.97],
  tempi: [0.12, 0.36, 0.545, 0.76, 0.97],
  pronomi: [0.14, 0.4, 0.74, 0.96],
  frase: [0.2, 0.55, 0.97],
};

function at(points: Point[], share: number): Point {
  const lengths = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]));
  let left = share * lengths.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lengths.length; i++) {
    if (left <= lengths[i]) {
      const t = left / lengths[i];
      return [points[i][0] + (points[i + 1][0] - points[i][0]) * t, points[i][1] + (points[i + 1][1] - points[i][1]) * t];
    }
    left -= lengths[i];
  }
  return points[points.length - 1];
}

/** Hetzelfde teken op de kaart en in de lijst. */
export function StationMark({ state, x = 0, y = 0, r = 7 }: { state: Progress; x?: number; y?: number; r?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r} className="fill-sheet stroke-ink" strokeWidth={2.6} />
      {state === 'onderweg' && <path d={`M0 ${-r + 2.6}A${r - 2.6} ${r - 2.6} 0 0 0 0 ${r - 2.6}Z`} className="fill-ink" />}
      {state === 'zeker' && <circle r={r - 1} className="fill-ink" />}
      {state === 'terug' && <circle r={r * 0.4} className="fill-fout" />}
    </g>
  );
}

/** Rand om de lijnen heen voor de ring. */
const FRAME = 34;

export default function NetMap({ states, ring }: {
  states: Record<ConstructionId, Progress>;
  /** Zonder haltes voor je woorden is er nog geen ring. */
  ring?: { stops: string[]; lap: Lap } | null;
}) {
  const box = ring ? `${-FRAME} ${-FRAME} ${360 + 2 * FRAME} ${236 + 2 * FRAME}` : '0 0 360 236';
  return (
    <svg viewBox={box} className="block w-full" aria-hidden>
      {ring && <RingLine stops={ring.stops} lap={ring.lap} box={[14 - FRAME, 20 - FRAME, 346 + FRAME, 222 + FRAME]} scale={0.9} />}
      {[...LINES].reverse().map(line => (
        <path
          key={line.id}
          d={PATHS[line.id].map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('')}
          className={grammarLine(line.id).stroke}
          fill="none" strokeWidth="9" strokeLinejoin="round" strokeLinecap="round"
        />
      ))}
      {LINES.flatMap(line => constructionsOnLine(line.id).map((c, i) => {
        const [x, y] = at(PATHS[line.id], STOPS[line.id][i]);
        return <StationMark key={c.id} state={states[c.id]} x={x} y={y} />;
      }))}
      {LINES.map(line => {
        const [x, y] = PATHS[line.id][0];
        const style = grammarLine(line.id);
        return (
          <g key={line.id} transform={`translate(${x} ${y})`}>
            <circle r="15" className={style.fill} />
            <text textAnchor="middle" dy="6" className={style.dark ? 'fill-sheet' : 'fill-ink'} style={{ fontSize: 17, fontWeight: 720 }}>
              {line.number}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
