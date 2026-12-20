import { describeOverlap, describeSpread } from "@/lib/data/describe";
import type { AreaComparison, AreaMetrics, PracticeMetrics } from "@/lib/data/schemas";
import { formatPercent, formatPeriod, formatRate } from "@/lib/format";
import { Callout } from "./Callout";
import { AREA_COLOURS } from "./CompareOverTime";
import { SpreadPlot } from "./SpreadPlot";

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

/** Practice-by-practice comparison of two areas for one month. */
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
  const period = formatPeriod(comparison.reportingPeriod);

  return (
    <>
      {coverageGap > 0.05 && (
        <Callout tone="warning" title="Coverage differs">
          <p>
            Patient coverage in {period} is {formatPercent(a.coverage.patientCoverage)} in {a.name}{" "}
            and {formatPercent(b.coverage.patientCoverage)} in {b.name}, so compare with care.
          </p>
        </Callout>
      )}

      <section aria-labelledby="latest" className="panel">
        <div className="stack" style={{ gap: "0.4rem" }}>
          <h2 id="latest">Practice by practice, {period}</h2>
          <p className="muted">
            Appointments per 1,000 registered patients at each practice in the latest month.
          </p>
        </div>
        <SpreadPlot
          rows={[
            {
              label: a.name,
              colour: AREA_COLOURS[0],
              spread: a.practiceSpread,
              practices: dots(practices, a.slug),
            },
            {
              label: b.name,
              colour: AREA_COLOURS[1],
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
    </>
  );
}
