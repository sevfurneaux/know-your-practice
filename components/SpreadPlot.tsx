import Link from "next/link";
import type { Spread } from "@/lib/data/schemas";
import { formatInteger, formatRate, practiceName } from "@/lib/format";

export interface SpreadRow {
  label: string;
  colour: string;
  spread: Spread | null;
  practices: { odsCode: string; name: string; rate: number; comparable: boolean }[];
}

const WIDTH = 1000;
const ROW = 64;

/** A stable vertical offset per practice, so dots don't overlap the same way every row. */
function jitter(code: string): number {
  let h = 0;
  for (const c of code) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return ((h % 1000) / 1000 - 0.5) * (ROW - 26);
}

/** Rounds the axis maximum up to the next 200, so it always starts at zero and fits every dot. */
export function axisMax(values: number[]): number {
  const max = Math.max(200, ...values);
  return Math.ceil(max / 200) * 200;
}

/**
 * Dot plot of practice rates: one dot per practice, a box for the middle half
 * of comparable practices and a line for their median. Practices that aren't
 * comparable are hollow and outside the box. The axis always starts at zero.
 */
export function SpreadPlot({
  rows,
  summary,
  reference,
  highlight,
}: {
  rows: SpreadRow[];
  summary: string;
  reference?: { label: string; value: number };
  /** ODS code of a practice to mark, on a practice's own page. */
  highlight?: string;
}) {
  const max = axisMax([
    ...rows.flatMap((r) => r.practices.map((p) => p.rate)),
    reference?.value ?? 0,
  ]);
  const x = (v: number) => (v / max) * WIDTH;
  const ticks = Array.from({ length: 4 }, (_, i) => (max / 4) * i);
  const hasHollow = rows.some((r) => r.practices.some((p) => !p.comparable));

  return (
    <figure className="stack" style={{ margin: 0 }}>
      <div role="img" aria-label={summary} className="stack" style={{ gap: "0.75rem" }}>
        {rows.map((row) => (
          <div key={row.label} className="spread-row">
            <span style={{ fontWeight: 600, fontSize: "0.95rem" }} aria-hidden="true">
              <span className="legend-swatch" style={{ background: row.colour }} />
              {row.label}
            </span>
            <div style={{ position: "relative", height: ROW }} aria-hidden="true">
              <svg
                viewBox={`0 0 ${WIDTH} ${ROW}`}
                preserveAspectRatio="none"
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
              >
                <rect width={WIDTH} height={ROW} rx="8" fill="#f2f4f7" />
                {row.spread && (
                  <>
                    <rect
                      x={x(row.spread.lowerQuartile)}
                      y={6}
                      width={x(row.spread.upperQuartile) - x(row.spread.lowerQuartile)}
                      height={ROW - 12}
                      rx="6"
                      fill="none"
                      stroke={row.colour}
                      strokeWidth="2"
                      vectorEffect="non-scaling-stroke"
                    />
                    <line
                      x1={x(row.spread.median)}
                      x2={x(row.spread.median)}
                      y1={2}
                      y2={ROW - 2}
                      stroke="#18212f"
                      strokeWidth="3"
                      vectorEffect="non-scaling-stroke"
                    />
                  </>
                )}
                {reference && (
                  <line
                    x1={x(reference.value)}
                    x2={x(reference.value)}
                    y1={0}
                    y2={ROW}
                    stroke="#5c6676"
                    strokeWidth="2"
                    strokeDasharray="5 4"
                    vectorEffect="non-scaling-stroke"
                  />
                )}
              </svg>
              {[...row.practices]
                // Draw the highlighted practice last, so it sits on top.
                .sort((p, q) => Number(p.odsCode === highlight) - Number(q.odsCode === highlight))
                .map((p) => {
                  const marked = p.odsCode === highlight;
                  const size = marked ? 16 : p.comparable ? 9 : 11;
                  return (
                    <Link
                      key={p.odsCode}
                      href={`/practice/${p.odsCode}`}
                      tabIndex={-1}
                      className="spread-dot"
                      title={`${practiceName(p.name)}: ${formatRate(p.rate)} per 1,000${p.comparable ? "" : " (not comparable)"}`}
                      style={{
                        left: `${(p.rate / max) * 100}%`,
                        top: marked ? ROW / 2 : ROW / 2 + jitter(p.odsCode),
                        width: size,
                        height: size,
                        background: marked ? "#18212f" : p.comparable ? row.colour : "#ffffff",
                        border: marked
                          ? "3px solid #ffffff"
                          : p.comparable
                            ? "none"
                            : "2px solid #3d4757",
                        boxShadow: marked ? "0 0 0 2px #18212f" : undefined,
                        opacity: marked || !p.comparable ? 1 : 0.8,
                        zIndex: marked ? 2 : 1,
                      }}
                    />
                  );
                })}
            </div>
          </div>
        ))}
        <div className="spread-row spread-row--axis" aria-hidden="true">
          <span />
          <div className="spread-axis num small muted">
            {[...ticks, max].map((t, i, all) => (
              <span
                key={t}
                style={{
                  left: `${(t / max) * 100}%`,
                  transform:
                    i === 0
                      ? "none"
                      : i === all.length - 1
                        ? "translateX(-100%)"
                        : "translateX(-50%)",
                }}
              >
                {formatInteger(t)}
              </span>
            ))}
          </div>
        </div>
      </div>
      <figcaption>
        <ul className="chart-legend">
          <li>
            Each dot is a practice. Box: middle half of comparable practices. Solid line: median.
          </li>
          {highlight && (
            <li>
              <span
                className="legend-swatch"
                style={{ background: "#18212f", borderRadius: "50%" }}
              />
              This practice
            </li>
          )}
          {reference && <li>Dashed line: {reference.label}.</li>}
          {hasHollow && (
            <li>
              <span
                className="legend-swatch"
                style={{ background: "#fff", border: "2px solid #3d4757", borderRadius: "50%" }}
              />
              Not comparable, left out of the box and median
            </li>
          )}
          <li>Appointments per 1,000 registered patients. Axis starts at zero.</li>
        </ul>
      </figcaption>
    </figure>
  );
}
