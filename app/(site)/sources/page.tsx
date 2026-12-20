import type { Metadata } from "next";
import Link from "next/link";
import { getMap, getTimeline } from "@/lib/data/load";
import type { Check, SourceStatus } from "@/lib/data/schemas";
import { formatDate, formatInteger, formatPeriod, listWords } from "@/lib/format";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: "Data sources",
  description: `Where ${SITE_NAME}'s figures come from, when they were downloaded, and the checks every month passes.`,
};

function formatBytes(bytes: number): string {
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`;
  if (bytes >= 1_000) return `${(bytes / 1_000).toFixed(0)} KB`;
  return `${bytes} bytes`;
}

function formatTimestamp(iso: string): string {
  return `${formatDate(iso)}, ${iso.slice(11, 16)} UTC`;
}

const STATUS_TEXT: Record<SourceStatus["status"], string> = {
  loaded: "Loaded",
  unavailable: "Unavailable",
  "not-used": "Not used yet",
};

function CheckList({ checks }: { checks: Check[] }) {
  return (
    <ul className="check-list">
      {checks.map((c) => (
        <li key={c.name}>
          <span className={`chip ${c.passed ? "chip--ok" : "chip--warning"}`}>
            {c.passed ? "Passed" : "Failed"}
          </span>
          <span>
            {c.name}. <span className="muted">{c.detail}.</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

export default function SourcesPage() {
  const months = getTimeline();
  const latest = months[months.length - 1];
  const { manifest, matching } = latest;
  const period = formatPeriod(latest.period);

  return (
    <>
      <section className="stack">
        <h1>Data sources</h1>
        <p className="lede">
          Every figure on {SITE_NAME} comes from files NHS England publishes. This page lists each
          file, when it was downloaded and the checks it passed. See the{" "}
          <Link href="/methodology">methodology</Link> for how the figures are worked out.
        </p>
      </section>

      <section aria-labelledby="latest" className="stack">
        <h2 id="latest">Latest month: {period}</h2>
        {manifest.sources.map((source) => (
          <article key={source.id} className="panel">
            <div className="stack" style={{ gap: "0.35rem" }}>
              <h3>
                <a href={source.publicationUrl}>{source.title}</a>
              </h3>
              <p className="small muted">
                {source.publisher} ·{" "}
                <span
                  className={`chip ${source.status === "loaded" ? "chip--ok" : "chip--neutral"}`}
                >
                  {STATUS_TEXT[source.status]}
                </span>
              </p>
            </div>
            {source.reason && <p>{source.reason}</p>}
            {source.files.length > 0 && (
              <div className="table-wrap">
                <table className="data-table">
                  <caption className="visually-hidden">
                    Files downloaded from {source.title}
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">File</th>
                      <th scope="col">Downloaded</th>
                      <th scope="col" className="right">
                        Size
                      </th>
                      <th scope="col">Rows read</th>
                    </tr>
                  </thead>
                  <tbody>
                    {source.files.map((file) => (
                      <tr key={file.url}>
                        <th scope="row">
                          <a href={file.url}>{file.name}</a>
                          <div className="small muted hash" title={file.sha256}>
                            SHA-256 {file.sha256.slice(0, 16)}…
                          </div>
                        </th>
                        <td className="small">{formatTimestamp(file.retrievedAt)}</td>
                        <td className="right num">{formatBytes(file.bytes)}</td>
                        <td className="small">
                          {file.entriesUsed.map((e) => (
                            <div key={e.name}>
                              {e.name}: <span className="num">{formatInteger(e.rows)}</span> rows
                            </div>
                          ))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {source.limitations.length > 0 && (
              <div className="stack" style={{ gap: "0.35rem" }}>
                <strong className="small">Limitations</strong>
                <ul className="small" style={{ margin: 0, paddingLeft: "1.2rem" }}>
                  {source.limitations.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              </div>
            )}
          </article>
        ))}
      </section>

      <section aria-labelledby="checks" className="panel">
        <h2 id="checks">Checks for {period}</h2>
        <p className="muted">The data build stops and publishes nothing if any check fails.</p>
        <CheckList checks={manifest.checks} />
      </section>

      <section aria-labelledby="matching" className="panel">
        <h2 id="matching">Matching practices, {period}</h2>
        <p>
          Practices are joined across the two sources by their ODS code. Across England,{" "}
          <strong className="num">{formatInteger(matching.matched)}</strong> practices are in both.{" "}
          {matching.appointmentsOnly.length === 0
            ? "Every practice with appointments has a registered-patient count."
            : `${formatInteger(matching.appointmentsOnly.length)} have appointments but no registered-patient count.`}{" "}
          {formatInteger(matching.patientsOnly.length)} have registered patients but no recorded
          appointments, usually because they opened, closed or merged that month.
        </p>
        {matching.patientsOnly.length > 0 && (
          <details className="small">
            <summary className="details-summary">
              Practices with patients but no appointments
            </summary>
            <p className="num" style={{ marginTop: "0.5rem" }}>
              {listWords(matching.patientsOnly)}
            </p>
          </details>
        )}
        <p className="small muted">
          Duplicate registered-patient rows: {matching.duplicatePatientRows.length}. Practices in a
          different Sub-ICB in each source: {matching.subIcbDisagreements.length}.
        </p>
      </section>

      <section aria-labelledby="months" className="stack">
        <h2 id="months">Every month loaded</h2>
        <div className="table-wrap">
          <table className="data-table">
            <caption className="visually-hidden">Months loaded and their checks</caption>
            <thead>
              <tr>
                <th scope="col">Month</th>
                <th scope="col">Patients snapshot</th>
                <th scope="col" className="right">
                  Practices matched
                </th>
                <th scope="col">Checks</th>
                <th scope="col">Built</th>
              </tr>
            </thead>
            <tbody>
              {[...months].reverse().map((m) => {
                const failed = m.manifest.checks.filter((c) => !c.passed).length;
                return (
                  <tr key={m.period}>
                    <th scope="row">
                      {m.manifest.sources[0] ? (
                        <a href={m.manifest.sources[0].publicationUrl}>{formatPeriod(m.period)}</a>
                      ) : (
                        formatPeriod(m.period)
                      )}
                    </th>
                    <td>{formatDate(m.manifest.patientSnapshotDate)}</td>
                    <td className="right num">{formatInteger(m.matching.matched)}</td>
                    <td>
                      <span className={`chip ${failed === 0 ? "chip--ok" : "chip--warning"}`}>
                        {failed === 0
                          ? `All ${m.manifest.checks.length} passed`
                          : `${failed} failed`}
                      </span>
                    </td>
                    <td className="small">{formatDate(m.manifest.builtAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="small muted">
          Each month uses its own publication. NHS England sometimes revises earlier months in later
          releases; those revisions aren&apos;t loaded.
        </p>
      </section>

      <section aria-labelledby="map" className="stack">
        <h2 id="map">Background map</h2>
        <p>
          The map behind the homepage shows the outline of each area and a dot for every practice,
          placed at the centre of its postcode. Every dot looks the same: the map shows where
          practices are, not how they compare.
        </p>
        <ul>
          {getMap().sources.map((source) => (
            <li key={source.name}>
              <a href={source.url}>{source.name}</a>, {source.publisher}, {source.licence}.
              Downloaded {formatDate(source.retrievedAt)}. {source.attribution}
            </li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <h2>Licence</h2>
        <p>
          Contains public sector information licensed under the{" "}
          <a href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/">
            Open Government Licence v3.0
          </a>
          . {SITE_NAME} is independent and isn&apos;t affiliated with the NHS. The code is open on{" "}
          <a href="https://github.com/sevfurneaux/access-atlas">GitHub</a>.
        </p>
      </section>
    </>
  );
}
