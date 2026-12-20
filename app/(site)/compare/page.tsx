import type { Metadata } from "next";
import Link from "next/link";
import { Callout } from "@/components/Callout";
import { CompareOverTime } from "@/components/CompareOverTime";
import { CompareView } from "@/components/CompareView";
import { SourceNote } from "@/components/SourceNote";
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

export const metadata: Metadata = {
  title: "Compare areas",
  description: "How GP practice appointment activity compares between Leeds and Bradford.",
};

export default function ComparePage() {
  const manifest = getManifest();
  const data = getPeriod();
  const [a, b] = data.areas;
  const comparison = data.comparisons.find((c) => c.areas[0] === a.slug && c.areas[1] === b.slug);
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
          habits, or better availability. These figures can&apos;t tell those apart, so Access Atlas
          shows the numbers and their limits rather than a verdict.
        </p>
      </section>

      <SourceNote manifest={data.manifest} />
    </>
  );
}
