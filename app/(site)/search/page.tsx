import type { Metadata } from "next";
import Link from "next/link";
import { PracticeSearch } from "@/components/PracticeSearch";
import { shareOf, type ShareMeasure } from "@/lib/data/describe";
import { getSearchIndex, getTimeline } from "@/lib/data/load";
import { POOLED_MONTHS, pooledBreakdown } from "@/lib/data/preferences";
import { noResultsMessage, searchPractices } from "@/lib/data/search";
import { formatPercent, formatPeriod, shareLevel } from "@/lib/format";

export const metadata: Metadata = {
  title: "Search",
  description: "Find a GP practice in Leeds or Bradford District and Craven.",
  robots: { index: false },
};

/**
 * Rendered on each request from the query, so results are in the HTML and
 * the search works without JavaScript. Opting out of instant navigation lets
 * the page wait for the query instead of showing a loading state.
 */
export const instant = false;

const FACTS: { measure: ShareMeasure; label: string }[] = [
  { measure: "sameDay", label: "on the day" },
  { measure: "gp", label: "with a GP" },
  { measure: "faceToFace", label: "face to face" },
];

function periodRange(from: string, to: string): string {
  const a = formatPeriod(from);
  const b = formatPeriod(to);
  if (from === to) return b;
  return from.slice(0, 4) === to.slice(0, 4) ? `${a.split(" ")[0]} to ${b}` : `${a} to ${b}`;
}

export default async function Page({ searchParams }: PageProps<"/search">) {
  const { q } = await searchParams;
  const query = (Array.isArray(q) ? q[0] : (q ?? "")).trim().slice(0, 100);
  const index = getSearchIndex();
  const results = query.length >= 2 ? searchPractices(index, query, Infinity) : [];
  const recent = getTimeline().slice(-POOLED_MONTHS);
  const period = periodRange(recent[0].period, recent[recent.length - 1].period);

  return (
    <>
      <section className="stack">
        <p className="breadcrumb">
          <Link href="/">Overview</Link> › Search
        </p>
        <h1>{query ? <>Results for &ldquo;{query}&rdquo;</> : "Search"}</h1>
      </section>

      <PracticeSearch
        key={query}
        index={index}
        initialQuery={query}
        suggest={false}
        heading="Search again"
      />

      <section aria-labelledby="results" className="stack">
        <h2 id="results" className="visually-hidden">
          Results
        </h2>
        {query.length < 2 ? (
          <p>Type at least two letters or numbers to search.</p>
        ) : results.length === 0 ? (
          <div className="panel">
            <p>{noResultsMessage(query)}</p>
            <p>
              Or browse every practice in <Link href="/explore/leeds">Leeds</Link> or{" "}
              <Link href="/explore/bradford-district-and-craven">Bradford District and Craven</Link>
              .
            </p>
          </div>
        ) : (
          <>
            <p className="muted" role="status">
              {results.length} {results.length === 1 ? "practice" : "practices"} found. Shares of
              appointments are for {period}.
            </p>
            <ol className="results">
              {results.map(({ entry }) => {
                const pooled = pooledBreakdown(recent, entry.odsCode)?.breakdown;
                return (
                  <li key={entry.odsCode} className="result">
                    <div className="result__main">
                      <Link href={`/practice/${entry.odsCode}`} className="result__name">
                        {entry.name}
                      </Link>
                      <p className="small muted">
                        {entry.postcode ? `${entry.postcode} · ` : ""}
                        {entry.areaName} · {entry.odsCode}
                      </p>
                      {!entry.current && (
                        <span className="chip chip--warning">No longer in the latest data</span>
                      )}
                    </div>
                    {pooled && (
                      <dl className="result__facts">
                        {FACTS.map((f) => {
                          const v = shareOf(pooled, f.measure);
                          return v === null ? null : (
                            <div key={f.measure}>
                              <dt className="visually-hidden">{f.label}</dt>
                              <dd>
                                <span className={`share-badge share-badge--${shareLevel(v)} num`}>
                                  {formatPercent(v, 0)}
                                </span>
                                <span className="small muted" aria-hidden="true">
                                  {f.label}
                                </span>
                              </dd>
                            </div>
                          );
                        })}
                      </dl>
                    )}
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </section>
    </>
  );
}
