import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { IntervalBars, ModeBar } from "@/components/Breakdowns";
import { Callout } from "@/components/Callout";
import { PracticeTable, type PracticeRow } from "@/components/PracticeTable";
import { SourceNote } from "@/components/SourceNote";
import { TrendChart } from "@/components/TrendChart";
import { describeNotComparable } from "@/lib/data/describe";
import { CONTEXT_NOTE, REASON_LABELS } from "@/lib/data/labels";
import { POOLED_MONTHS, pooledBreakdown, preferenceLists } from "@/lib/data/preferences";
import { shareOf } from "@/lib/data/describe";
import { getArea, getPeriod, getTimeline } from "@/lib/data/load";
import { areaSeries, describeRange, describeSeason, englandSeries } from "@/lib/data/timeline";
import { NOT_COMPARABLE_REASONS } from "@/lib/data/schemas";
import { formatPercent, formatPeriod, formatRate, practiceName, shareLevel } from "@/lib/format";

/** "August 2026" and "October 2026" → "August to October 2026". */
function periodRange(from: string, to: string): string {
  const a = formatPeriod(from);
  const b = formatPeriod(to);
  if (from === to) return b;
  return from.slice(0, 4) === to.slice(0, 4) ? `${a.split(" ")[0]} to ${b}` : `${a} to ${b}`;
}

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
  const { area, practices, manifest } = data;
  const period = formatPeriod(area.reportingPeriod);
  const flagged = practices.filter((p) => p.notComparable.length > 0);
  const usedReasons = NOT_COMPARABLE_REASONS.filter((r) =>
    flagged.some((p) => p.notComparable.includes(r)),
  );

  const months = getTimeline();
  const recent = months.slice(-POOLED_MONTHS);
  const sharePeriod = periodRange(recent[0].period, recent[recent.length - 1].period);
  const lists = preferenceLists(months, area.slug);

  const rows: PracticeRow[] = practices.map((p) => {
    const pooled = pooledBreakdown(recent, p.odsCode)?.breakdown;
    const share = (m: Parameters<typeof shareOf>[1]) => (pooled ? shareOf(pooled, m) : null);
    return {
      odsCode: p.odsCode,
      name: practiceName(p.name),
      postcode: p.postcode,
      patients: p.registeredPatients,
      appointments: p.appointments,
      rate: p.appointmentsPer1000,
      sameDay: share("sameDay"),
      bookedAhead: share("bookedAhead"),
      gp: share("gp"),
      faceToFace: share("faceToFace"),
      status: p.dataStatus,
      notComparable: p.notComparable.map((r) => REASON_LABELS[r].short),
    };
  });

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
          {practices.length} GP practices. Practices here work in very different ways, so the one
          that suits you depends on what matters to you.
        </p>
      </section>

      {area.coverage.patientCoverage < COVERAGE_WARNING && (
        <Callout tone="warning" title="Incomplete coverage">
          <p>
            Practices covering {formatPercent(area.coverage.patientCoverage)} of registered patients
            are included. Figures for {area.name} are partial.
          </p>
        </Callout>
      )}

      <section aria-labelledby="suits" className="stack">
        <div className="stack" style={{ gap: "0.4rem" }}>
          <h2 id="suits">Find a practice that suits you</h2>
          <p className="muted">
            The {lists[0].practices.length} practices with the highest share of appointments for
            each, {sharePeriod}.
          </p>
        </div>
        <div className="prefs">
          {lists.map((l) => (
            <section key={l.measure} aria-labelledby={`pref-${l.measure}`} className="pref">
              <div className="pref__head">
                <h3 id={`pref-${l.measure}`}>{l.want}</h3>
                <p className="small muted">Share of appointments {l.what}</p>
              </div>
              <ol>
                {l.practices.map((p) => (
                  <li key={p.odsCode}>
                    <span className="pref__practice">
                      <Link href={`/practice/${p.odsCode}`}>{practiceName(p.name)}</Link>
                      {p.postcode && <span className="small muted num">{p.postcode}</span>}
                    </span>
                    <span className={`share-badge share-badge--${shareLevel(p.share)} num`}>
                      {formatPercent(p.share, 0)}
                    </span>
                  </li>
                ))}
              </ol>
              <Link
                href={`/explore/${area.slug}/${l.slug}`}
                className="pref__more"
                aria-label={`See all ${l.total} practices: ${l.want.toLowerCase()}`}
              >
                See all {l.total} practices →
              </Link>
            </section>
          ))}
        </div>
        <p className="small muted">
          These show how practices work, not how good they are. Check that a practice covers your
          address and is taking new patients. Practices that aren&apos;t comparable, such as student
          practices, aren&apos;t listed.
        </p>
      </section>

      <section aria-labelledby="practices" className="stack">
        <h2 id="practices">Every practice in {area.name}</h2>
        <p className="muted">
          Sort by any column to see where a practice falls. Shares of appointments are for{" "}
          {sharePeriod}; &ldquo;booked ahead&rdquo; means a week or more. Per 1,000 patients and
          patients are for {period}. Practices marked * aren&apos;t comparable.
        </p>
        <PracticeTable
          rows={rows}
          areaName={area.name}
          sharePeriod={sharePeriod}
          ratePeriod={period}
        />
        <p className="small muted">
          {CONTEXT_NOTE} More appointments per 1,000 patients doesn&apos;t mean easier to get one.
        </p>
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
            {notComparableSentence && <p>{notComparableSentence}</p>}
            <p>
              Practices are flagged because of the type of list they have, not because their figures
              look unusual.
            </p>
          </details>
        )}
      </section>

      <h2 className="detail-title">{area.name} over time</h2>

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

      <SourceNote manifest={manifest} />
    </>
  );
}
