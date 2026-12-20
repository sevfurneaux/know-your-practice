import type { Metadata } from "next";
import Link from "next/link";
import { getPeriod } from "@/lib/data/load";
import { PREFERENCES } from "@/lib/data/preferences";
import { formatInteger, formatPeriod } from "@/lib/format";
import { REGION, REGION_NOTE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Areas",
  description: `GP practices in each area of ${REGION}.`,
};

export default function AreasPage() {
  const { areas, practices, period } = getPeriod();

  return (
    <>
      <section className="stack">
        <p className="breadcrumb">
          <Link href="/">Overview</Link> › Areas
        </p>
        <h1>Areas</h1>
        <p className="lede">
          Every GP practice in {REGION}, by area. Choose an area to see how its practices book,
          staff and see patients.
        </p>
        <p className="small muted">{REGION_NOTE}</p>
      </section>

      <ul className="area-cards">
        {areas.map((a) => {
          const count = practices.filter((p) => p.area === a.slug).length;
          return (
            <li key={a.slug} className="panel area-card">
              <h2 className="area-card__name">
                <Link href={`/explore/${a.slug}`}>{a.name}</Link>
              </h2>
              <p className="muted">
                {count} practices · {formatInteger(a.registeredPatientsIncluded)} registered
                patients in {formatPeriod(period)}
              </p>
              <ul className="area-card__lists" aria-label={`${a.name} practices ranked by`}>
                {PREFERENCES.map((pref) => (
                  <li key={pref.slug}>
                    <Link href={`/explore/${a.slug}/${pref.slug}`}>{pref.title}</Link>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    </>
  );
}
