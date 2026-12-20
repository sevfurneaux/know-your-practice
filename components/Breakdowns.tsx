import { intervalShares, modeShares } from "@/lib/data/describe";
import { INTERVAL_LABELS, MODE_LABELS, SAME_DAY_NOTE } from "@/lib/data/labels";
import type { AppointmentBreakdown } from "@/lib/data/schemas";
import { formatInteger, formatPercent } from "@/lib/format";

/** Horizontal bars for booking-to-appointment intervals. Bars start at zero; labels carry the values. */
export function IntervalBars({ breakdown }: { breakdown: AppointmentBreakdown }) {
  const rows = intervalShares(breakdown);
  return (
    <figure className="panel" style={{ margin: 0 }}>
      <figcaption>
        <h3>Time from booking to appointment</h3>
      </figcaption>
      <div className="bars">
        {rows.map((r) => (
          <div key={r.key} style={{ display: "contents" }}>
            <span>{INTERVAL_LABELS[r.key]}</span>
            <span className="bar-track" aria-hidden="true">
              <span className="bar-fill" style={{ display: "block", width: `${r.share * 100}%` }} />
            </span>
            <span className="num small" style={{ textAlign: "right" }}>
              {formatPercent(r.share)} <span className="muted">({formatInteger(r.count)})</span>
            </span>
          </div>
        ))}
      </div>
      <p className="small muted">{SAME_DAY_NOTE}</p>
    </figure>
  );
}

const MODE_COLOURS = ["#176b87", "#5d9cb2", "#a9cbd8", "#7a5c99", "#c5ccd6"];

/** Stacked bar of appointment modes, with every value written out in the legend. */
export function ModeBar({ breakdown }: { breakdown: AppointmentBreakdown }) {
  const rows = modeShares(breakdown);
  return (
    <figure className="panel" style={{ margin: 0 }}>
      <figcaption>
        <h3>How appointments were delivered</h3>
      </figcaption>
      <div className="stacked" aria-hidden="true">
        {rows.map((r, i) =>
          r.share > 0 ? (
            <span key={r.key} style={{ flex: r.share, background: MODE_COLOURS[i] }} />
          ) : null,
        )}
      </div>
      <ul
        className="chart-legend"
        style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(11rem, 1fr))" }}
      >
        {rows.map((r, i) => (
          <li key={r.key}>
            <span className="legend-swatch" style={{ background: MODE_COLOURS[i] }} />
            {MODE_LABELS[r.key]} <strong className="num">{formatPercent(r.share)}</strong>
          </li>
        ))}
      </ul>
      <p className="small muted">
        Practices record online consultations differently, so compare modes with care.
      </p>
    </figure>
  );
}
