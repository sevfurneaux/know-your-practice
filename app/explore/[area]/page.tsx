import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { IntervalBars, ModeBar } from "@/components/Breakdowns";
import { Callout, MetricCard } from "@/components/Callout";
import { PracticeTable, type PracticeRow } from "@/components/PracticeTable";
import { SourceNote } from "@/components/SourceNote";
import { SpreadPlot } from "@/components/SpreadPlot";
import { TrendChart } from "@/components/TrendChart";
import { describeNotComparable, describeSpread } from "@/lib/data/describe";
import { CONTEXT_NOTE, METRIC_DESCRIPTION, REASON_LABELS } from "@/lib/data/labels";
import { getArea, getPeriod, getTimeline } from "@/lib/data/load";
import { areaSeries, describeRange, describeSeason, englandSeries } from "@/lib/data/timeline";
import { NOT_COMPARABLE_REASONS } from "@/lib/data/schemas";
import {
  formatDate,
  formatInteger,
  formatPercent,
  formatPeriod,
  formatRate,
  practiceName,
} from "@/lib/format";

/** Below this share of registered patients covered, the page shows a coverage warning. */
const COVERAGE_WARNING = 0.95;

/**
 * Every page is prerendered from generateStaticParams, so the HTML is complete
 * without JavaScript. The page reads params at the top, which blocks an
 * instant shared shell; that's the trade-off for full static HTML.
 */
export const instant = false;

export function generateStaticParams() {
  return getPeriod().areas.map((a) => ({ area: a.slug }));
}

export async function generateMetadata(props: PageProps<"/explore/[area]">): Promise<Metadata> {
  const { area: slug } = await props.params;
  const data = getArea(slug);
  return data
    ? {
        title: data.area.name,
        description: `GP practice appointment activity in ${data.area.name}, from published NHS England data.`,
      }
    : {};
}

export default async function Page({ params }: PageProps<"/explore/[area]">) {
  const { area: slug } = await params;
  const data = getArea(slug);
  if (!data) notFound();
  const { area, england, practices, manifest } = data;
  const period = formatPeriod(area.reportingPeriod);
  const flagged = practices.filter((p) => p.notComparable.length > 0);
  const usedReasons = NOT_COMPARABLE_REASONS.filter((r) =>
    flagged.some((p) => p.notComparable.includes(r)),
  );

  const rows: PracticeRow[] = practices.map((p) => ({
    odsCode: p.odsCode,
    name: practiceName(p.name),
    postcode: p.postcode,
    patients: p.registeredPatients,
    appointments: p.appointments,
    rate: p.appointmentsPer1000,
    status: p.dataStatus,
    notComparable: p.notComparable.map((r) => REASON_LABELS[r].short),
  }));

  const dots = practices
    .filter((p) => p.appointmentsPer1000 !== null)
    .map((p) => ({
      odsCode: p.odsCode,
      name: p.name,
      rate: p.appointmentsPer1000!,
      comparable: p.notComparable.length === 0,
    }));

  const spreadSentence = describeSpread(area);
  const months = getTimeline();
  const series = areaSeries(months, area.slug);
  const englandTrend = englandSeries(months);
  const season = series ? describeSeason(series) : null;
  const notComparableSentence = describeNotComparable(area.practicesNotComparable);

  return (
    <>
      <section className="stack">
        <p className="breadcrumb">
          <Link href="/">Overview</Link> › {area.name}
        </p>
        <h1>{area.name}</h1>
        <p className="lede">
          {area.description} GP practice appointments in {period}.
        </p>
      </section>

      <Callout tone="context" title="Read this first">
        <p>
          {CONTEXT_NOTE}{" "}
          <strong>These figures don&apos;t show how easy it is to get an appointment.</strong>
        </p>
      </Callout>

      {area.coverage.patientCoverage < COVERAGE_WARNING && (
        <Callout tone="warning" title="Incomplete coverage">
          <p>
            Practices covering {formatPercent(area.coverage.patientCoverage)} of registered patients
            are included. Figures for {area.name} are partial.
          </p>
        </Callout>
      )}

      <section aria-label="Summary" className="grid grid--cards">
        <MetricCard
          label="Recorded appointments"
          value={formatInteger(area.appointments)}
          note={`In ${period}`}
        />
        <MetricCard
          label="Registered patients"
          value={formatInteger(area.coverage.patientsExpected)}
          note={`At ${formatDate(manifest.patientSnapshotDate)}`}
        />
        <MetricCard
          label="Practices included"
          value={`${area.coverage.practicesIncluded} of ${area.coverage.practicesExpected}`}
          note={`${formatPercent(area.coverage.patientCoverage)} of registered patients`}
        />
        <MetricCard
          label="With a GP"
          value={formatPercent(area.hcpTypes.GP / area.appointments)}
          note="The rest are with nurses, pharmacists and other practice staff"
        />
      </section>

      <section aria-labelledby="activity" className="panel">
        <div className="stack" style={{ gap: "0.4rem" }}>
          <h2 id="activity">Appointment activity across practices</h2>
          <p className="muted">
            Appointments per 1,000 registered patients at each practice in {period}.
          </p>
        </div>
        <SpreadPlot
          rows={[
            { label: area.name, colour: "#176b87", spread: area.practiceSpread, practices: dots },
          ]}
          summary={`${spreadSentence} England's median practice recorded ${formatRate(england.practiceSpread?.median ?? null)}.`}
          reference={
            england.practiceSpread
              ? {
                  label: `England median practice, ${formatRate(england.practiceSpread.median)}`,
                  value: england.practiceSpread.median,
                }
              : undefined
          }
        />
        <div
          className="grid"
          style={{ borderTop: "1px solid var(--colour-border)", paddingTop: "1rem" }}
        >
          <div className="stack">
            <p>{spreadSentence}</p>
            <p>
              Across all its practices, {area.name} recorded{" "}
              <strong className="num">{formatRate(area.appointmentsPer1000)}</strong> appointments
              per 1,000 registered patients ({formatInteger(area.appointmentsIncluded)} appointments
              for {formatInteger(area.registeredPatientsIncluded)} patients).
            </p>
            {notComparableSentence && <p className="muted small">{notComparableSentence}</p>}
          </div>
          <p className="small muted">{METRIC_DESCRIPTION}</p>
        </div>
      </section>

      {series && series.points.length > 1 && (
        <section aria-labelledby="over-time" className="panel">
          <div className="stack" style={{ gap: "0.4rem" }}>
            <h2 id="over-time">Month by month</h2>
            <p className="muted">
              Appointments per 1,000 registered patients at the median practice,{" "}
              {describeRange(series)}. The shaded band shows the middle half of comparable
              practices.
            </p>
          </div>
          <TrendChart
            series={[
              {
                label: area.name,
                colour: "#176b87",
                points: series.points.map((p) => ({
                  period: p.period,
                  value: p.spread?.median ?? null,
                  low: p.spread?.lowerQuartile ?? null,
                  high: p.spread?.upperQuartile ?? null,
                })),
              },
              {
                label: "England",
                colour: "#5c6676",
                dashed: true,
                points: englandTrend.points.map((p) => ({
                  period: p.period,
                  value: p.spread?.median ?? null,
                })),
              },
            ]}
            periods={englandTrend.points.map((p) => p.period)}
            format={formatRate}
            valueLabel="Median practice, appointments per 1,000 registered patients"
            caption="Line: median practice. Band: middle half of practices."
            summary={season ?? ""}
          />
          {season && (
            <p style={{ borderTop: "1px solid var(--colour-border)", paddingTop: "1rem" }}>
              {season} Activity usually rises in autumn, when vaccination clinics run, and dips in
              holiday months.
            </p>
          )}
        </section>
      )}

      <section className="grid" aria-label="Appointment breakdowns">
        <IntervalBars breakdown={area} />
        <ModeBar breakdown={area} />
      </section>

      <section aria-labelledby="practices" className="stack">
        <h2 id="practices">Practices in {area.name}</h2>
        <p className="muted">
          No ranking: sort by any column to explore, or select a practice for its own page. Rates
          for practices marked “not comparable” (*) are shown but left out of the range above.
        </p>
        <PracticeTable rows={rows} areaName={area.name} />
        {usedReasons.length > 0 && (
          <details className="small">
            <summary style={{ cursor: "pointer", fontWeight: 600, color: "var(--colour-primary)" }}>
              Why some practices aren&apos;t comparable
            </summary>
            <ul>
              {usedReasons.map((r) => (
                <li key={r}>
                  <strong>
                    {REASON_LABELS[r].short[0].toUpperCase() + REASON_LABELS[r].short.slice(1)}:
                  </strong>{" "}
                  {REASON_LABELS[r].long} In {area.name}:{" "}
                  {flagged
                    .filter((p) => p.notComparable.includes(r))
                    .map((p) => practiceName(p.name))
                    .join(", ")}
                  .
                </li>
              ))}
            </ul>
            <p>
              Practices are flagged because of the type of list they have, not because their figures
              look unusual.
            </p>
          </details>
        )}
      </section>

      <SourceNote manifest={manifest} />
    </>
  );
}
