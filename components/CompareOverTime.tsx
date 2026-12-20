import { SAME_DAY_NOTE } from "@/lib/data/labels";
import {
  describeMedianConsistency,
  describeOverlapMonths,
  describeRange,
  describeShareConsistency,
  type MonthData,
  type Series,
  type ShareKey,
} from "@/lib/data/timeline";
import { formatPercent, formatRate } from "@/lib/format";
import { TrendChart, type TrendSeries } from "./TrendChart";

export const AREA_COLOURS = ["#176b87", "#b45a1c"];
export const ENGLAND_COLOUR = "#5c6676";

const QUESTIONS: { key: ShareKey; title: string; what: string; note: string }[] = [
  {
    key: "gp",
    title: "Who will I see?",
    what: "of appointments with a GP",
    note: "Share of appointments with a GP. The rest are with nurses, pharmacists and other practice staff.",
  },
  {
    key: "sameDay",
    title: "How do practices book?",
    what: "of appointments on the day they were booked",
    note: `Share of appointments on the day they were booked. ${SAME_DAY_NOTE}`,
  },
  {
    key: "faceToFace",
    title: "Will it be in person?",
    what: "of face-to-face appointments",
    note: "Share of appointments face to face. Practices record online consultations differently.",
  },
  {
    key: "missed",
    title: "Do people turn up?",
    what: "of missed appointments",
    note: "Share of appointments the patient didn't attend. Appointments booked further ahead may be missed more often.",
  },
];

function shareSeries(s: Series, colour: string, key: ShareKey, dashed = false): TrendSeries {
  return {
    label: s.label,
    colour,
    dashed,
    points: s.points.map((p) => ({ period: p.period, value: p.shares[key] })),
  };
}

/** The month-by-month comparison of two areas. */
export function CompareOverTime({
  a,
  b,
  england,
  months,
}: {
  a: Series;
  b: Series;
  england: Series;
  months: MonthData[];
}) {
  const periods = england.points.map((p) => p.period);
  const range = describeRange(england);
  const consistency = describeMedianConsistency(a, b);
  const overlap = describeOverlapMonths(months, [a.key, b.key]);

  const medianSeries: TrendSeries[] = [
    ...[a, b].map((s, i) => ({
      label: s.label,
      colour: AREA_COLOURS[i],
      points: s.points.map((p) => ({
        period: p.period,
        value: p.spread?.median ?? null,
        low: p.spread?.lowerQuartile ?? null,
        high: p.spread?.upperQuartile ?? null,
      })),
    })),
    {
      label: "England",
      colour: ENGLAND_COLOUR,
      dashed: true,
      points: england.points.map((p) => ({ period: p.period, value: p.spread?.median ?? null })),
    },
  ];

  return (
    <>
      <section aria-labelledby="over-time" className="panel">
        <div className="stack" style={{ gap: "0.4rem" }}>
          <h2 id="over-time">Month by month</h2>
          <p className="muted">
            Appointments per 1,000 registered patients at the median practice, {range}. Shaded bands
            show the middle half of comparable practices.
          </p>
        </div>
        <TrendChart
          series={medianSeries}
          periods={periods}
          format={formatRate}
          valueLabel="Median practice, appointments per 1,000 registered patients"
          caption="Line: median practice. Band: middle half of practices."
          summary={`${consistency} ${overlap ?? ""}`}
        />
        <div
          className="stack"
          style={{ borderTop: "1px solid var(--colour-border)", paddingTop: "1rem" }}
        >
          <p>
            <strong>{consistency}</strong>
          </p>
          {overlap && <p>{overlap}</p>}
          <p className="small muted">
            Both areas rise and fall together through the year, so a single month can make the gap
            look bigger or smaller than it usually is.
          </p>
        </div>
      </section>

      <section aria-labelledby="questions" className="stack">
        <h2 id="questions">How appointments differ</h2>
        <p className="muted" style={{ maxWidth: "46rem" }}>
          Four questions a patient might ask, answered for each area as a whole. Practices within
          each area vary much more than these lines suggest.
        </p>
        <ul className="chart-legend" aria-label="Key for the four charts">
          {[a.label, b.label].map((label, i) => (
            <li key={label}>
              <span className="legend-line" style={{ borderTopColor: AREA_COLOURS[i] }} />
              {label}
            </li>
          ))}
          <li>
            <span
              className="legend-line"
              style={{ borderTopColor: ENGLAND_COLOUR, borderTopStyle: "dashed" }}
            />
            England
          </li>
          <li>{describeRange(england)}. Axes start at zero.</li>
        </ul>
        <div className="grid grid--trends">
          {QUESTIONS.map((q) => {
            const sentence = describeShareConsistency(a, b, q.key, q.what);
            return (
              <article key={q.key} className="panel">
                <h3>{q.title}</h3>
                <TrendChart
                  series={[
                    shareSeries(a, AREA_COLOURS[0], q.key),
                    shareSeries(b, AREA_COLOURS[1], q.key),
                    shareSeries(england, ENGLAND_COLOUR, q.key, true),
                  ]}
                  periods={periods}
                  format={(v) => formatPercent(v, 0)}
                  valueLabel={q.note}
                  caption=""
                  compact
                  summary={`${q.note} ${sentence}`}
                />
                <p>{sentence}</p>
                <p className="small muted">{q.note}</p>
              </article>
            );
          })}
        </div>
      </section>
    </>
  );
}
