import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { kg, type Point } from '../lib/body';
import { shortDate } from '../lib/dates';

const HEIGHT = 230;
const EDGE = { top: 14, right: 8, bottom: 30, left: 40 };

/** Whole-kilogram rules that divide the range into about four. */
function rules(low: number, high: number) {
  const step = [1, 2, 5, 10, 20, 50].find((s) => (high - low) / 1000 / s <= 5) ?? 100;
  const found: number[] = [];
  for (let k = Math.ceil(low / 1000 / step) * step; k <= high / 1000; k += step) found.push(k * 1000);
  return found;
}

/**
 * Every weigh-in as a dot, the steadier line through them, and the goal as a dotted rule. The list of weigh-ins
 * further down the page holds the same numbers as text.
 */
export function Chart({ points, goal }: { points: Point[]; goal: number | null }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [read, setRead] = useState<Point | null>(null);

  // drawn at its real width, so the lettering keeps its size on every screen
  useLayoutEffect(() => {
    const el = box.current!;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const first = points[0]!;
  const last = points.at(-1)!;
  const values = points.flatMap((p) => [p.grams, p.steady]).concat(goal ?? []);
  const middle = (Math.min(...values) + Math.max(...values)) / 2;
  const reach = Math.max(1000, (Math.max(...values) - Math.min(...values)) / 2) * 1.12;
  const [low, high] = [middle - reach, middle + reach];
  const x = (at: number) => EDGE.left + ((at - first.at) / Math.max(1, last.at - first.at)) * (width - EDGE.left - EDGE.right);
  const y = (grams: number) => EDGE.top + ((high - grams) / (high - low)) * (HEIGHT - EDGE.top - EDGE.bottom);

  const readAt = (e: PointerEvent<SVGSVGElement>) => {
    const at = e.clientX - e.currentTarget.getBoundingClientRect().left;
    setRead(points.reduce((near, p) => (Math.abs(x(p.at) - at) < Math.abs(x(near.at) - at) ? p : near)));
  };
  const day = (at: number) => shortDate(new Date(at));
  const goalNear = goal === null ? null : y(goal);

  return (
    <div className="chart" ref={box}>
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          viewBox={`0 0 ${width} ${HEIGHT}`}
          role="img"
          aria-label={`Weight from ${day(first.at)} to ${day(last.at)}: the trend goes from ${kg(first.steady)} to ${kg(last.steady)} kg.`}
          onPointerMove={readAt}
          onPointerDown={readAt}
          onPointerLeave={() => setRead(null)}
        >
          {/* takes the pointer between the marks too */}
          <rect width={width} height={HEIGHT} fill="transparent" />
          {rules(low, high).map((g) => (
            <g key={g}>
              <line className="chart__rule" x1={EDGE.left} x2={width - EDGE.right} y1={y(g)} y2={y(g)} />
              <text x={EDGE.left - 10} y={y(g)} textAnchor="end" dominantBaseline="central">
                {g / 1000}
              </text>
            </g>
          ))}
          {goalNear !== null && (
            <>
              <line className="chart__goal" x1={EDGE.left} x2={width - EDGE.right} y1={goalNear} y2={goalNear} strokeWidth="2" />
              <text x={EDGE.left + 4} y={goalNear - 8}>
                Goal
              </text>
            </>
          )}
          <path className="chart__line" d={`M${points.map((p) => `${x(p.at).toFixed(1)} ${y(p.steady).toFixed(1)}`).join('L')}`} />
          {points.map((p) => (
            <circle
              key={p.id}
              className={p === read ? 'chart__dot is-read' : 'chart__dot'}
              cx={x(p.at)}
              cy={y(p.grams)}
              r={p === read ? 5 : 3.5}
            />
          ))}
          <text x={EDGE.left} y={HEIGHT - 4}>
            {day(first.at)}
          </text>
          <text x={width - EDGE.right} y={HEIGHT - 4} textAnchor="end">
            {day(last.at)}
          </text>
        </svg>
      )}
      <p className="chart__note">
        {read ? `${day(read.at)}: ${kg(read.grams)} kg, trend ${kg(read.steady)}.` : 'Dots are your weigh-ins. The line is the trend.'}
      </p>
    </div>
  );
}
