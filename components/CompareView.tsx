import { describeOverlap, describeSpread } from "@/lib/data/describe";
import type { AreaComparison, AreaMetrics, PracticeMetrics } from "@/lib/data/schemas";
import { formatPercent, formatRate } from "@/lib/format";
import { Callout } from "./Callout";
import { SpreadPlot } from "./SpreadPlot";

const COLOURS = ["#176b87", "#b45a1c"];

function dots(practices: PracticeMetrics[], slug: string) {
  return practices
    .filter((p) => p.area === slug && p.appointmentsPer1000 !== null)
    .map((p) => ({
      odsCode: p.odsCode,
      name: p.name,
      rate: p.appointmentsPer1000!,
      comparable: p.notComparable.length === 0,
    }));
}

/** The full comparison of two areas, used once enough months are loaded. */
export function CompareView({
  a,
  b,
  comparison,
  practices,
}: {
  a: AreaMetrics;
  b: AreaMetrics;
  comparison: AreaComparison;
  practices: PracticeMetrics[];
}) {
  const overlap = describeOverlap(comparison, a, b);
  const coverageGap = Math.abs(a.coverage.patientCoverage - b.coverage.patientCoverage);
  const rows: [string, (m: AreaMetrics) => string, string][] = [
    [
      "Took place on the day of booking",
      (m) => formatPercent(m.intervals["Same Day"] / m.appointments),
      "Mixes urgent care with routine appointments booked on the day. Not a measure of speed.",
    ],
    [
      "Face to face",
      (m) => formatPercent(m.modes["Face-to-Face"] / m.appointments),
      "Practices record online consultations differently.",
    ],
    [
      "With a GP",
      (m) => formatPercent(m.hcpTypes.GP / m.appointments),
      "The rest are with nurses, pharmacists and other practice staff.",
    ],
    [
      "Patient coverage",
      (m) => formatPercent(m.coverage.patientCoverage),
      "Share of registered patients at included practices.",
    ],
  ];

  return (
    <>
      {coverageGap > 0.05 && (
        <Callout tone="warning" title="Coverage differs">
          <p>
            Patient coverage is {formatPercent(a.coverage.patientCoverage)} in {a.name} and{" "}
            {formatPercent(b.coverage.patientCoverage)} in {b.name}, so compare with care.
          </p>
        </Callout>
      )}

      <section aria-labelledby="ranges" className="panel">
        <h2 id="ranges">How practices compare</h2>
        <SpreadPlot
          rows={[
            {
              label: a.name,
              colour: COLOURS[0],
              spread: a.practiceSpread,
              practices: dots(practices, a.slug),
            },
            {
              label: b.name,
              colour: COLOURS[1],
              spread: b.practiceSpread,
              practices: dots(practices, b.slug),
            },
          ]}
          summary={`${describeSpread(a)} ${describeSpread(b)} ${overlap}`}
        />
        <div
          className="stack"
          style={{ borderTop: "1px solid var(--colour-border)", paddingTop: "1rem" }}
        >
          <p>
            {describeSpread(a)} {describeSpread(b)}
          </p>
          <p>{overlap}</p>
          <p className="small muted">
            Across all practices, the area figures are {formatRate(a.appointmentsPer1000)} per 1,000
            for {a.name} and {formatRate(b.appointmentsPer1000)} for {b.name}.
          </p>
        </div>
      </section>

      <section aria-labelledby="other" className="stack">
        <h2 id="other">Other measures</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Measure</th>
                <th scope="col" className="right">
                  {a.name}
                </th>
                <th scope="col" className="right">
                  {b.name}
                </th>
                <th scope="col">Read with</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, value, note]) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  <td className="right num">{value(a)}</td>
                  <td className="right num">{value(b)}</td>
                  <td className="small muted">{note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
