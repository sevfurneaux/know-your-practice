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
import {
  describeRateChange,
  measurePosition,
  nearbyPractices,
  positionLabel,
  STEADY,
  yearChange,
} from "@/lib/data/questions";
import { practiceReadings, type Reading } from "@/lib/data/reading";
import type { PracticeMetrics } from "@/lib/data/schemas";
import {
  formatDate,
  formatInteger,
  formatPercent,
  formatPeriod,
  formatRate,
  practiceName,
  shareLevel,
} from "@/lib/format";
import { SITE_NAME } from "@/lib/site";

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
  { key: "sameDay", label: "Same-day" },
  { key: "bookedAhead", label: "Booked a week or more ahead" },
  { key: "faceToFace", label: "Face to face" },
  { key: "missed", label: "Missed (patient didn't attend)" },
];

function share(value: number | null): string {
  return value === null ? "Not available" : formatPercent(value);
}

function pct(p: PracticeMetrics, measure: ShareMeasure): string {
  const v = shareOf(p, measure);
  return v === null ? "–" : formatPercent(v, 0);
}

/** A Google Maps search for the practice, by name and postcode. */
function mapsUrl(name: string, postcode: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name}, ${postcode}`)}`;
}

function modeShare(p: PracticeMetrics, mode: keyof PracticeMetrics["modes"]): number | null {
  return p.appointments > 0 ? p.modes[mode] / p.appointments : null;
}

const QUESTIONS = [
  { id: "expect", text: "How do I get an appointment here?" },
  { id: "when-needed", text: "Can I get an appointment when I need one?" },
  { id: "changed", text: "Has it changed in the last year?" },
  { id: "nearby", text: "How does it compare with practices nearby?" },
];

function Badge({ value, size }: { value: number | null; size?: "lg" | "sm" }) {
  const cls = `share-badge ${size ? `share-badge--${size}` : ""} num`;
  return value === null ? (
    <span className={`${cls} share-badge--none`}>–</span>
  ) : (
    <span className={`${cls} share-badge--${shareLevel(value)}`}>{formatPercent(value, 0)}</span>
  );
}

function ExpectCard({
  label,
  value,
  what,
  extras = [],
  note,
  position,
  reading,
}: {
  label: string;
  value: number | null;
  what: string;
  extras?: { value: number | null; text: string }[];
  note?: string;
  position: ReturnType<typeof measurePosition>;
  reading?: Reading;
}) {
  return (
    <div className="expect-card">
      <h3 className="expect-card__label">{label}</h3>
      <div className="expect-card__main">
        <Badge value={value} size="lg" />
        <p>{what}</p>
      </div>
      {/* Always five parts, so the cards can share rows and line up. */}
      <div className="expect-card__details">
        {extras.length > 0 && (
          <ul className="expect-card__extras">
            {extras.map((x) => (
              <li key={x.text}>
                <Badge value={x.value} size="sm" />
                <span>{x.text}</span>
              </li>
            ))}
          </ul>
        )}
        {note && <p className="small muted">{note}</p>}
      </div>
      {position ? (
        <p className={`expect-card__position expect-card__position--${position}`}>
          <span aria-hidden="true">
            {position === "high" ? "↑" : position === "low" ? "↓" : "≈"}
          </span>{" "}
          {positionLabel(position)}
        </p>
      ) : (
        <div />
      )}
      {reading?.meaning ? (
        <p className="expect-card__reading">
          <strong>Our reading:</strong> {reading.meaning}
        </p>
      ) : (
        <div />
      )}
    </div>
  );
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
  const spreadSentence = describePosition(
    practice.appointmentsPer1000,
    area.practiceSpread,
    area.name,
    comparable,
  );
  const monthsPresent = history.filter((h) => h.practice).length;
  const readings = practiceReadings(practice, areaPractices, area.name);
  const readingFor = (m: ShareMeasure) => readings?.find((r) => r.measure === m);
  const position = (m: ShareMeasure) => measurePosition(practice, areaPractices, m);
  const nearby = nearbyPractices(practice, month.practices);
  const change = inLatestPeriod ? yearChange(history, data.latestPeriod) : null;
  const hasAppointments = practice.appointments > 0;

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
          GP practice in {area.name}
          {practice.registeredPatients !== null
            ? `, with ${formatInteger(practice.registeredPatients)} registered patients`
            : ""}
          .
        </p>
        <ul className="practice-meta">
          {practice.postcode && (
            <li>
              <a
                href={mapsUrl(name, practice.postcode)}
                target="_blank"
                rel="noopener noreferrer"
                className="practice-meta__map"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  <circle cx="12" cy="10" r="2.5" fill="currentColor" />
                </svg>
                <span className="num">{practice.postcode}</span>
                <span className="visually-hidden">: </span>
                <span className="small">View on Google Maps</span>
                <span className="visually-hidden"> (opens in a new tab)</span>
              </a>
            </li>
          )}
          <li className="num">ODS code {practice.odsCode}</li>
          {practice.pcnName && !/unallocated/i.test(practice.pcnName) && (
            <li>{practiceName(practice.pcnName)}</li>
          )}
        </ul>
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

      <nav aria-labelledby="questions" className="questions">
        <h2 id="questions">Questions this page answers</h2>
        <ol>
          {QUESTIONS.map((q) => (
            <li key={q.id}>
              <a href={`#${q.id}`}>{q.text}</a>
            </li>
          ))}
        </ol>
      </nav>

      <section aria-labelledby="expect" className="panel question">
        <div className="stack" style={{ gap: "0.4rem" }}>
          <h2 id="expect">How do I get an appointment here?</h2>
          <p className="muted">
            How appointments at {name} were booked and given in {period}
            {comparable ? `, compared with other ${area.name} practices` : ""}.
          </p>
        </div>
        {hasAppointments ? (
          <div className="expect-grid">
            <ExpectCard
              label="When"
              value={shareOf(practice, "sameDay")}
              what="of appointments were same-day, booked and held on the same day."
              extras={[
                { value: shareOf(practice, "bookedAhead"), text: "booked a week or more ahead" },
              ]}
              position={position("sameDay")}
              reading={readingFor("bookedAhead") ?? readingFor("sameDay")}
            />
            <ExpectCard
              label="Who you'll see"
              value={shareOf(practice, "gp")}
              what="of appointments were with a GP."
              note="The rest were with other practice staff, such as nurses and pharmacists, or the type wasn't recorded."
              position={position("gp")}
              reading={readingFor("gp")}
            />
            <ExpectCard
              label="How"
              value={shareOf(practice, "faceToFace")}
              what="of appointments were face to face."
              extras={[
                { value: modeShare(practice, "Telephone"), text: "by phone" },
                {
                  value: modeShare(practice, "Video Conference/Online"),
                  text: "by video or online",
                },
              ]}
              position={position("faceToFace")}
              reading={readingFor("faceToFace")}
            />
          </div>
        ) : (
          <p>There are no recorded appointments for this practice in {period}.</p>
        )}
        {readingFor("missed") && (
          <p className="reading">
            <strong>Missed appointments:</strong> {readingFor("missed")!.fact}{" "}
            {readingFor("missed")!.meaning}
          </p>
        )}
        <p className="small muted">
          {comparable
            ? "Our readings interpret the published figures. They're not NHS advice, and they describe how the practice seems to work, not how good it is."
            : "This practice isn't compared with others, because its patients differ from most practices'."}
        </p>
      </section>

      <section aria-labelledby="when-needed" className="panel question">
        <h2 id="when-needed">Can I get an appointment when I need one?</h2>
        <p>
          <strong>This data can&apos;t tell you.</strong> It counts appointments that happened. It
          doesn&apos;t count requests that weren&apos;t met, how long people waited on the phone, or
          how long they waited for a routine appointment.
        </p>
        <p>What you can do:</p>
        <ul className="bullets">
          <li>
            Ask the practice how to get help with a problem that can&apos;t wait, and how to book a
            routine appointment.
          </li>
          <li>For many minor illnesses, a pharmacy can help without a GP appointment.</li>
          <li>If you need help urgently and the practice is closed, use NHS 111.</li>
          <li>In a life-threatening emergency, call 999.</li>
        </ul>
        <p className="small muted">
          The NHS GP Patient Survey asks patients how easy it is to get an appointment, and
          publishes results for each practice. {SITE_NAME} doesn&apos;t include it yet.
        </p>
      </section>

      <section aria-labelledby="changed" className="panel question">
        <div className="stack" style={{ gap: "0.4rem" }}>
          <h2 id="changed">Has it changed in the last year?</h2>
          {change && (
            <p className="muted">
              {formatPeriod(change.to)} compared with {formatPeriod(change.from)}, the same month a
              year earlier, so the time of year doesn&apos;t distort it.
            </p>
          )}
        </div>
        {change ? (
          <>
            <p className="question__answer">{describeRateChange(change)}</p>
            <div className="table-wrap">
              <table className="data-table">
                <caption className="visually-hidden">
                  {name} in {formatPeriod(change.from)} and {formatPeriod(change.to)}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Measure</th>
                    <th scope="col" className="right">
                      {formatPeriod(change.from)}
                    </th>
                    <th scope="col" className="right">
                      {formatPeriod(change.to)}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">Registered patients</th>
                    <td className="right num">
                      {change.before.registeredPatients === null
                        ? "–"
                        : formatInteger(change.before.registeredPatients)}
                    </td>
                    <td className="right num">
                      {change.now.registeredPatients === null
                        ? "–"
                        : formatInteger(change.now.registeredPatients)}
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">Appointments per 1,000 patients</th>
                    <td className="right num">{formatRate(change.before.appointmentsPer1000)}</td>
                    <td className="right num">{formatRate(change.now.appointmentsPer1000)}</td>
                  </tr>
                  {MEASURES.slice(0, 4).map((m) => (
                    <tr key={m.key}>
                      <th scope="row">{m.label}</th>
                      <td className="right num">{pct(change.before, m.key)}</td>
                      <td className="right num">{pct(change.now, m.key)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {change.rateChange !== null && Math.abs(change.rateChange) >= STEADY && (
              <p className="small muted">
                A change can mean the practice offers more or fewer appointments. It can also mean
                it changed how it records them, so ask the practice if it matters to you.
              </p>
            )}
          </>
        ) : (
          <p>
            {inLatestPeriod
              ? "This practice isn't in the data for the same month a year earlier, so there's nothing to compare with."
              : "This practice isn't in the latest month, so there's no year to compare."}
          </p>
        )}
      </section>

      <section aria-labelledby="nearby" className="panel question">
        <div className="stack" style={{ gap: "0.4rem" }}>
          <h2 id="nearby">How does it compare with practices nearby?</h2>
          {nearby && (
            <p className="muted">
              {nearby.basis === "district"
                ? `Practices with a postcode in ${nearby.label}`
                : `Practices in the same primary care network, ${practiceName(nearby.label)}`}
              , in {period}. Listed by name, not ranked.
            </p>
          )}
        </div>
        {nearby ? (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <caption className="visually-hidden">
                  {name} and practices nearby, {period}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Practice</th>
                    <th scope="col" className="right">
                      Same-day
                    </th>
                    <th scope="col" className="right">
                      With a GP
                    </th>
                    <th scope="col" className="right">
                      Face to face
                    </th>
                    <th scope="col" className="right">
                      Per 1,000 patients
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {nearby.practices.map((p) => {
                    const current = p.odsCode === practice.odsCode;
                    return (
                      <tr key={p.odsCode} className={current ? "is-current" : undefined}>
                        <th scope="row">
                          {current ? (
                            <>
                              {name} <span className="small muted">(this practice)</span>
                            </>
                          ) : (
                            <Link href={`/practice/${p.odsCode}`}>{practiceName(p.name)}</Link>
                          )}
                          {p.notComparable.length > 0 && (
                            <span className="small muted"> · not comparable</span>
                          )}
                        </th>
                        <td className="right num">{pct(p, "sameDay")}</td>
                        <td className="right num">{pct(p, "gp")}</td>
                        <td className="right num">{pct(p, "faceToFace")}</td>
                        <td className="right num">{formatRate(p.appointmentsPer1000)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="small muted">
              Percentages are shares of each practice&apos;s appointments. Practices set their own
              registration areas, so check with a practice that it covers your address and is taking
              new patients.
            </p>
          </>
        ) : (
          <p>There aren&apos;t enough practices nearby in the data to compare with.</p>
        )}
      </section>

      <h2 className="detail-title">The detail</h2>

      <Callout tone="context" title="Read this first">
        <p>
          {CONTEXT_NOTE} A higher or lower figure doesn&apos;t mean a practice is better or worse,
          or that it&apos;s easier to get an appointment there.
        </p>
      </Callout>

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
          summary={spreadSentence}
          highlight={practice.odsCode}
        />
        <p style={{ borderTop: "1px solid var(--colour-border)", paddingTop: "1rem" }}>
          {spreadSentence}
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
