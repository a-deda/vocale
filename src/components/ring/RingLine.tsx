import type { Lap } from '@/lib/ring/lap';

type Point = [number, number];

/** Een rechthoek met hoeken van 45 graden, zoals elke lijn op de kaart. Begint linksboven, met de klok mee. */
function corners([x1, y1, x2, y2]: [number, number, number, number], cut: number): Point[] {
  return [
    [x1 + cut, y1], [x2 - cut, y1], [x2, y1 + cut], [x2, y2 - cut],
    [x2 - cut, y2], [x1 + cut, y2], [x1, y2 - cut], [x1, y1 + cut],
  ];
}

/** Het punt op een gesloten lijn, als aandeel van de omtrek. */
export function alongRing(points: Point[], share: number): Point {
  const closed = [...points, points[0]];
  const lengths = points.map((p, i) => Math.hypot(closed[i + 1][0] - p[0], closed[i + 1][1] - p[1]));
  let left = (((share % 1) + 1) % 1) * lengths.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lengths.length; i++) {
    if (left <= lengths[i]) {
      const t = lengths[i] === 0 ? 0 : left / lengths[i];
      return [closed[i][0] + (closed[i + 1][0] - closed[i][0]) * t, closed[i][1] + (closed[i + 1][1] - closed[i][1]) * t];
    }
    left -= lengths[i];
  }
  return points[0];
}

const path = (points: Point[]) => `${points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')}Z`;

/**
 * De ring zelf: vol waar je geweest bent, open waar je nog komt, en de tram bij de
 * eerstvolgende halte. Bij een volle ring staat er geen tram meer: je bent rond.
 */
export function RingLine({ stops, lap, box, scale = 1 }: {
  stops: string[];
  lap: Lap;
  box: [number, number, number, number];
  scale?: number;
}) {
  const [x1, y1, x2, y2] = box;
  const points = corners(box, Math.min(x2 - x1, y2 - y1) * 0.16);
  const at = stops.map((_, i) => alongRing(points, i / stops.length));
  const r = 6 * scale;
  return (
    <g>
      <path d={path(points)} fill="none" className="stroke-arancio" strokeWidth={9 * scale} strokeLinejoin="round" />
      {stops.map((key, i) => {
        const [x, y] = at[i];
        if (key === lap.next && !lap.closed) return null;
        const done = lap.visited.has(key);
        return <circle key={key} cx={x} cy={y} r={r} strokeWidth={2.4 * scale} className={done ? 'fill-ink stroke-ink' : 'fill-sheet stroke-ink'} />;
      })}
      {!lap.closed && stops.includes(lap.next) && (
        <g transform={`translate(${at[stops.indexOf(lap.next)].join(' ')}) scale(${scale})`}>
          <TramMark />
        </g>
      )}
    </g>
  );
}

/** Dezelfde tram als op de daglijn, maar dan klein genoeg voor op het spoor. */
function TramMark() {
  return (
    <g transform="translate(-13 -17.5) scale(0.93)">
      <path d="M9 3.2 14 .8l5 2.4" fill="none" className="stroke-ink" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="1.5" y="4" width="25" height="30" rx="6" className="fill-arancio stroke-ink" strokeWidth="2.4" />
      <rect x="7" y="6.8" width="14" height="4.4" rx="1.2" className="fill-ink" />
      <path d="M5 14.2h18v8.2a1.6 1.6 0 0 1-1.6 1.6H6.6A1.6 1.6 0 0 1 5 22.4z" className="fill-sheet stroke-ink" strokeWidth="1.8" />
      <circle cx="14" cy="28.8" r="2.3" className="fill-sheet stroke-ink" strokeWidth="1.6" />
    </g>
  );
}
