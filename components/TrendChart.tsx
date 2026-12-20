import { formatPeriod } from "@/lib/format";

export interface TrendSeries {
  label: string;
  colour: string;
  /** Dashed lines are for reference series, such as England. */
  dashed?: boolean;
  points: { period: string; value: number | null; low?: number | null; high?: number | null }[];
}

const W = 1000;
const H = 300;

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function shortPeriod(period: string): string {
  const [year, month] = period.split("-");
  return `${SHORT_MONTHS[Number(month) - 1]} ${year.slice(2)}`;
}

/** Rounds up to a tidy axis maximum so the axis can start at zero. */
export function niceMax(value: number): number {
  if (value <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * magnitude >= value / 4)! * magnitude;
  return Number((Math.ceil(value / step) * step).toPrecision(12));
}

/**
 * Line chart over months. Each series can carry a band (for example the
 * middle half of practices). The vertical axis always starts at zero.
 */
export function TrendChart({
  series,
  periods,
  format,
  summary,
  caption,
  valueLabel,
  compact = false,
}: {
  series: TrendSeries[];
  periods: string[];
  format: (value: number) => string;
  summary: string;
  caption: string;
  valueLabel: string;
  /** Small multiples: fewer ticks, month labels only at the ends, no legend. */
  compact?: boolean;
}) {
  const values = series.flatMap((s) =>
    s.points.flatMap((p) => [p.value, p.high ?? null].filter((v): v is number => v !== null)),
  );
  const max = niceMax(Math.max(...values, 0));
  const ticks = compact ? [0, max / 2, max] : [0, max / 4, max / 2, (3 * max) / 4, max];
  const labelled = compact
    ? periods.filter((_, i) => i === 0 || i === periods.length - 1)
    : periods;
  const x = (period: string) =>
    periods.length < 2 ? W / 2 : (periods.indexOf(period) / (periods.length - 1)) * W;
  const y = (v: number) => H - (v / max) * H;
  const xPct = (period: string) => (x(period) / W) * 100;
  const yPct = (v: number) => (y(v) / H) * 100;

  return (
    <figure className="stack" style={{ margin: 0 }}>
      <div role="img" aria-label={summary} className="trend">
        <div className="trend__y num small muted" aria-hidden="true">
          {ticks.map((t) => (
            <span key={t} style={{ top: `${yPct(t)}%` }}>
              {format(t)}
            </span>
          ))}
        </div>
        <div className="trend__plot" aria-hidden="true">
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
            {ticks.map((t) => (
              <line
                key={t}
                x1={0}
                x2={W}
                y1={y(t)}
                y2={y(t)}
                stroke={t === 0 ? "#8a94a3" : "#e2e6ec"}
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {series.map((s) => {
              const band = s.points.filter(
                (p) =>
                  p.low !== undefined && p.low !== null && p.high !== null && p.high !== undefined,
              );
              if (band.length < 2) return null;
              const top = band.map((p) => `${x(p.period)},${y(p.high!)}`);
              const bottom = [...band].reverse().map((p) => `${x(p.period)},${y(p.low!)}`);
              return (
                <polygon
                  key={`${s.label}-band`}
                  points={[...top, ...bottom].join(" ")}
                  fill={s.colour}
                  opacity="0.14"
                />
              );
            })}
            {series.map((s) => (
              <polyline
                key={s.label}
                points={s.points
                  .filter((p) => p.value !== null)
                  .map((p) => `${x(p.period)},${y(p.value!)}`)
                  .join(" ")}
                fill="none"
                stroke={s.colour}
                strokeWidth={s.dashed ? 2 : 3}
                strokeDasharray={s.dashed ? "6 5" : undefined}
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
          {series
            .filter((s) => !compact && !s.dashed)
            .flatMap((s) =>
              s.points
                .filter((p) => p.value !== null)
                .map((p) => (
                  <span
                    key={`${s.label}-${p.period}`}
                    className="trend__point"
                    title={`${s.label}, ${formatPeriod(p.period)}: ${format(p.value!)}`}
                    style={{
                      left: `${xPct(p.period)}%`,
                      top: `${yPct(p.value!)}%`,
                      background: s.colour,
                    }}
                  />
                )),
            )}
        </div>
        <span aria-hidden="true" />
        <div className="trend__x num small muted" aria-hidden="true">
          {labelled.map((p, i) => (
            <span
              key={p}
              className={i === 0 || i === labelled.length - 1 ? undefined : "trend__x-mid"}
              style={{
                left: `${xPct(p)}%`,
                transform:
                  i === 0
                    ? "none"
                    : i === labelled.length - 1
                      ? "translateX(-100%)"
                      : "translateX(-50%)",
              }}
            >
              {shortPeriod(p)}
            </span>
          ))}
        </div>
      </div>
      <figcaption className="stack" style={{ gap: "0.5rem" }}>
        {!compact && (
          <ul className="chart-legend">
            {series.map((s) => (
              <li key={s.label}>
                <span
                  className="legend-line"
                  style={{
                    borderTopColor: s.colour,
                    borderTopStyle: s.dashed ? "dashed" : "solid",
                  }}
                />
                {s.label}
              </li>
            ))}
            <li>{caption} Axis starts at zero.</li>
          </ul>
        )}
        <details className="small">
          <summary className="details-summary">Show the figures</summary>
          <div className="table-wrap" style={{ marginTop: "0.5rem" }}>
            <table className="data-table" style={{ minWidth: 0 }}>
              <caption className="visually-hidden">{valueLabel} by month</caption>
              <thead>
                <tr>
                  <th scope="col">Month</th>
                  {series.map((s) => (
                    <th key={s.label} scope="col" className="right">
                      {s.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {periods.map((p) => (
                  <tr key={p}>
                    <th scope="row">{formatPeriod(p)}</th>
                    {series.map((s) => {
                      const v = s.points.find((pt) => pt.period === p)?.value ?? null;
                      return (
                        <td key={s.label} className="right num">
                          {v === null ? "Not available" : format(v)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </figcaption>
    </figure>
  );
}
