import Link from "next/link";
import { Callout } from "@/components/Callout";
import { CompareOverTime } from "@/components/CompareOverTime";
import { CompareView } from "@/components/CompareView";
import { SourceNote } from "@/components/SourceNote";
import { findComparison } from "@/lib/data/describe";
import { CONTEXT_NOTE } from "@/lib/data/labels";
import {
  MIN_PERIODS_TO_COMPARE,
  canCompare,
  getManifest,
  getPeriod,
  getTimeline,
} from "@/lib/data/load";
import { areaSeries, englandSeries } from "@/lib/data/timeline";
import { formatPeriod } from "@/lib/format";
import { SITE_NAME } from "@/lib/site";

/** Every ordered pair of different areas, for the static Compare pages. */
export function comparePairs(): [string, string][] {
  const slugs = getPeriod().areas.map((a) => a.slug);
  return slugs.flatMap((a) => slugs.filter((b) => b !== a).map((b): [string, string] => [a, b]));
}

export function comparePath(a: string, b: string): string {
  return `/compare/${a}/${b}`;
}

/** Two areas side by side: chooser, charts and practice spread. */
export function CompareAreas({ aSlug, bSlug }: { aSlug: string; bSlug: string }) {
  const manifest = getManifest();
  const data = getPeriod();
  const a = data.areas.find((x) => x.slug === aSlug)!;
  const b = data.areas.find((x) => x.slug === bSlug)!;
  const comparison = findComparison(data.comparisons, a.slug, b.slug);
  const months = getTimeline();
  const seriesA = areaSeries(months, a.slug);
  const seriesB = areaSeries(months, b.slug);
  const ready = canCompare() && comparison && seriesA && seriesB;

  return (
    <>
      <section className="stack">
        <h1>Compare areas</h1>
        <p className="lede">
          {a.name} and {b.name}, using the same definitions and reporting period.
        </p>
        <nav aria-label="Choose areas to compare" className="compare-chooser">
          {[
            { label: "Compare", current: a, other: b, which: "first" },
            { label: "with", current: b, other: a, which: "second" },
          ].map(({ label, current, other, which }) => (
            <div key={which} className="compare-chooser__row">
              <span className="compare-chooser__label">{label}</span>
              <ul>
                {data.areas
                  .filter((x) => x.slug !== other.slug)
                  .map((x) => (
                    <li key={x.slug}>
                      <Link
                        href={comparePath(
                          which === "first" ? x.slug : other.slug,
                          which === "first" ? other.slug : x.slug,
                        )}
                        aria-current={x.slug === current.slug ? "page" : undefined}
                        aria-label={
                          which === "first"
                            ? `Compare ${x.name} with ${other.name}`
                            : `Compare ${other.name} with ${x.name}`
                        }
                      >
                        {x.name}
                      </Link>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </nav>
      </section>

      <Callout tone="context" title="Read this first">
        <p>
          {CONTEXT_NOTE}{" "}
          <strong>
            These figures don&apos;t show which area is easier to get an appointment in.
          </strong>
        </p>
      </Callout>

      {ready ? (
        <>
          <CompareOverTime
            a={seriesA}
            b={seriesB}
            england={englandSeries(months)}
            months={months}
          />
          <CompareView a={a} b={b} comparison={comparison} practices={data.practices} />
        </>
      ) : (
        <section
          aria-labelledby="not-yet"
          className="panel"
          style={{ borderStyle: "dashed", maxWidth: "48rem" }}
        >
          <h2 id="not-yet">Not enough months yet to compare fairly</h2>
          <p>
            One month can be unusual. September, for example, is when students register and
            vaccination clinics run. Comparisons appear here once {MIN_PERIODS_TO_COMPARE} months of
            data are loaded. So far: {manifest.periods.map(formatPeriod).join(", ")}.
          </p>
          <p style={{ display: "flex", flexWrap: "wrap", gap: "1.25rem" }}>
            {data.areas.map((area) => (
              <Link key={area.slug} href={`/explore/${area.slug}`} style={{ fontWeight: 600 }}>
                Explore {area.name}
              </Link>
            ))}
          </p>
        </section>
      )}

      <section className="panel">
        <h2>Why we don&apos;t say which area is better</h2>
        <p style={{ maxWidth: "46rem" }}>
          More recorded appointments can mean more need, an older population, different recording
          habits, or better availability. These figures can&apos;t tell those apart, so {SITE_NAME}
          shows the numbers and their limits rather than a verdict.
        </p>
      </section>

      <SourceNote manifest={data.manifest} />
    </>
  );
}
