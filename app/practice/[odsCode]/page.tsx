import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { IntervalBars, ModeBar } from "@/components/Breakdowns";
import { Callout, MetricCard } from "@/components/Callout";
import { SourceNote } from "@/components/SourceNote";
import { SpreadPlot } from "@/components/SpreadPlot";
import { TrendChart } from "@/components/TrendChart";
import { describePosition, shareOf, type ShareMeasure } from "@/lib/data/describe";
import { CONTEXT_NOTE, REASON_LABELS } from "@/lib/data/labels";
import { getAllPracticeCodes, getPeriod, getPracticeHistory } from "@/lib/data/load";
import { practiceReadings } from "@/lib/data/reading";
import {
  formatDate,
  formatInteger,
  formatPercent,
  formatPeriod,
  formatRate,
  practiceName,
} from "@/lib/format";

/**
 * Every page is prerendered from generateStaticParams, so the HTML is complete
 * without JavaScript. The page reads params at the top, which blocks an
 * instant shared shell; that's the trade-off for full static HTML.
 */
export const instant = false;

export function generateStaticParams() {
  return getAllPracticeCodes().map((odsCode) => ({ odsCode }));
}

export async function generateMetadata(props: PageProps<"/practice/[odsCode]">): Promise<Metadata> {
  const { odsCode } = await props.params;
  const data = getPracticeHistory(odsCode);
  if (!data) return {};
  const name = practiceName(data.latest.practice.name);
  return {
    title: name,
    description: `GP practice appointment activity at ${name} (${odsCode}), from published NHS England data.`,
  };
}

const MEASURES: { key: ShareMeasure; label: string }[] = [
  { key: "gp", label: "With a GP" },
  { key: "sameDay", label: "On the day of booking" },
  { key: "bookedAhead", label: "Booked a week or more ahead" },
  { key: "faceToFace", label: "Face to face" },
  { key: "missed", label: "Missed (patient didn't attend)" },
];

function share(value: number | null): string {
  return value === null ? "Not available" : formatPercent(value);
}

export default async function Page({ params }: PageProps<"/practice/[odsCode]">) {
  const { odsCode } = await params;
  const data = getPracticeHistory(odsCode);
  if (!data) notFound();

  const { latest, history, inLatestPeriod } = data;
  const { practice, area, england } = latest;
  const name = practiceName(practice.name);
  const period = formatPeriod(latest.period);
  const comparable = practice.notComparable.length === 0;
  const month = getPeriod(latest.period);
  const areaPractices = month.practices.filter((p) => p.area === practice.area);
  const position = describePosition(
    practice.appointmentsPer1000,
    area.practiceSpread,
    area.name,
    comparable,
  );
  const monthsPresent = history.filter((h) => h.practice).length;
  const readings = practiceReadings(practice, areaPractices, area.name);

  const dots = areaPractices
    .filter((p) => p.appointmentsPer1000 !== null)
    .map((p) => ({
      odsCode: p.odsCode,
      name: p.name,
      rate: p.appointmentsPer1000!,
      comparable: p.notComparable.length === 0,
    }));

  return (
    <>
      <section className="stack">
        <p className="breadcrumb">
          <Link href="/">Overview</Link> › <Link href={`/explore/${area.slug}`}>{area.name}</Link> ›{" "}
          {name}
        </p>
        <h1>{name}</h1>
        <p className="lede">
          GP practice in {area.name}.{" "}
          <span className="num">
            ODS code {practice.odsCode}
            {practice.postcode ? ` · ${practice.postcode}` : ""}
          </span>
          {practice.pcnName && !/unallocated/i.test(practice.pcnName)
            ? ` · ${practiceName(practice.pcnName)}`
            : ""}
        </p>
      </section>

      {!inLatestPeriod && (
        <Callout tone="warning" title={`No data for ${formatPeriod(data.latestPeriod)}`}>
          <p>
            This practice doesn&apos;t appear in the latest month. It may have closed or merged. The
            figures below are from {period}, the last month it appears in.
          </p>
        </Callout>
      )}

      {!comparable && (
        <Callout tone="neutral" title="Not comparable with other practices">
          {practice.notComparable.map((r) => (
            <p key={r}>{REASON_LABELS[r].long}</p>
          ))}
          <p className="small" style={{ marginTop: "0.4rem" }}>
            Its figures are shown, and count towards the {area.name} total, but they&apos;re left
            out of the range of practices.
          </p>
        </Callout>
      )}

      {practice.dataStatus !== "complete" && (
        <Callout tone="warning" title="Incomplete data">
          <p>
            {practice.dataStatus === "no-patient-count"
              ? "There's no registered-patient count for this practice, so a rate per 1,000 patients can't be worked out."
              : "There are no recorded appointments for this practice this month."}
          </p>
        </Callout>
      )}

      <section aria-label="Summary" className="grid grid--cards">
        <MetricCard
          label="Registered patients"
          value={
            practice.registeredPatients === null
              ? "Not available"
              : formatInteger(practice.registeredPatients)
          }
          note={`At ${formatDate(month.manifest.patientSnapshotDate)}`}
        />
        <MetricCard
          label="Recorded appointments"
          value={formatInteger(practice.appointments)}
          note={`In ${period}`}
        />
        <MetricCard
          label="Per 1,000 registered patients"
          value={formatRate(practice.appointmentsPer1000)}
          note={
            area.practiceSpread
              ? `Middle half of ${area.name} practices: ${formatRate(area.practiceSpread.lowerQuartile)} to ${formatRate(area.practiceSpread.upperQuartile)}`
              : undefined
          }
        />
      </section>

      {readings && (
        <section aria-labelledby="standout" className="panel">
          <div className="stack" style={{ gap: "0.4rem" }}>
            <h2 id="standout">What stands out</h2>
            <p className="muted small">
              Compared with comparable {area.name} practices in {period}.
            </p>
          </div>
          {readings.length === 0 ? (
            <p>
              On booking time, who you see, face-to-face appointments and missed appointments, this
              practice is within the middle half of {area.name} practices.
            </p>
          ) : (
            <ul className="readings">
              {readings.map((r) => (
                <li key={r.measure}>
                  <p>{r.fact}</p>
                  {r.meaning && (
                    <p className="reading">
                      <strong>Our reading:</strong> {r.meaning}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
          <p className="small muted">
            Our readings are interpretations of the published figures, not NHS advice. They describe
            how the practice seems to work, not how good it is.
          </p>
        </section>
      )}

      <Callout tone="context" title="Read this first">
        <p>
          {CONTEXT_NOTE} A higher or lower figure doesn&apos;t mean a practice is better or worse,
          or that it&apos;s easier to get an appointment there.
        </p>
      </Callout>

      <section aria-labelledby="within-area" className="panel">
        <div className="stack" style={{ gap: "0.4rem" }}>
          <h2 id="within-area">Within {area.name}</h2>
          <p className="muted">
            Appointments per 1,000 registered patients at each {area.name} practice in {period}.
          </p>
        </div>
        <SpreadPlot
          rows={[
            { label: area.name, colour: "#176b87", spread: area.practiceSpread, practices: dots },
          ]}
          summary={position}
          highlight={practice.odsCode}
        />
        <p style={{ borderTop: "1px solid var(--colour-border)", paddingTop: "1rem" }}>
          {position}
        </p>
      </section>

      {monthsPresent > 1 && (
        <section aria-labelledby="over-time" className="panel">
          <div className="stack" style={{ gap: "0.4rem" }}>
            <h2 id="over-time">Month by month</h2>
            <p className="muted">
              This practice&apos;s appointments per 1,000 registered patients, with the middle half
              of {area.name} practices shaded. It appears in {monthsPresent} of {history.length}{" "}
              loaded months.
            </p>
          </div>
          <TrendChart
            series={[
              {
                label: name,
                colour: "#18212f",
                points: history.map((h) => ({
                  period: h.period,
                  value: h.practice?.appointmentsPer1000 ?? null,
                })),
              },
              {
                label: `${area.name} median practice`,
                colour: "#176b87",
                dashed: true,
                points: history.map((h) => ({
                  period: h.period,
                  value: h.area?.practiceSpread?.median ?? null,
                  low: h.area?.practiceSpread?.lowerQuartile ?? null,
                  high: h.area?.practiceSpread?.upperQuartile ?? null,
                })),
              },
            ]}
            periods={history.map((h) => h.period)}
            format={formatRate}
            valueLabel="Appointments per 1,000 registered patients"
            caption={`Band: middle half of ${area.name} practices.`}
            summary={`${name}'s appointments per 1,000 registered patients over ${monthsPresent} months, shown against the middle half of ${area.name} practices.`}
          />
        </section>
      )}

      <section aria-labelledby="how" className="stack">
        <h2 id="how">How appointments were made, {period}</h2>
        <div className="table-wrap">
          <table className="data-table">
            <caption className="visually-hidden">
              Shares of appointments at this practice, in {area.name} and in England
            </caption>
            <thead>
              <tr>
                <th scope="col">Share of appointments</th>
                <th scope="col" className="right">
                  This practice
                </th>
                <th scope="col" className="right">
                  {area.name}
                </th>
                <th scope="col" className="right">
                  England
                </th>
              </tr>
            </thead>
            <tbody>
              {MEASURES.map((m) => (
                <tr key={m.key}>
                  <th scope="row">{m.label}</th>
                  <td className="right num">{share(shareOf(practice, m.key))}</td>
                  <td className="right num">{share(shareOf(area, m.key))}</td>
                  <td className="right num">{share(shareOf(england, m.key))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {practice.appointments > 0 && (
          <div className="grid">
            <IntervalBars breakdown={practice} />
            <ModeBar breakdown={practice} />
          </div>
        )}
      </section>

      <p className="small muted">
        Figures are as published by NHS England. Practice details come from the registered-patients
        file. <Link href="/methodology">How these figures are worked out</Link>.
      </p>
      <SourceNote manifest={month.manifest} />
    </>
  );
}
