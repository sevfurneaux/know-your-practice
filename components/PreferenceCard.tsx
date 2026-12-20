import Link from "next/link";
import type { PreferenceList } from "@/lib/data/preferences";
import { formatPercent, practiceName, shareLevel } from "@/lib/format";

/** One list of practices with the highest share for a preference, as on area pages. */
export function PreferenceCard({
  list,
  areaSlug,
  idPrefix,
}: {
  list: PreferenceList & { total: number };
  areaSlug: string;
  /** Keeps heading ids unique when a page shows lists for more than one area. */
  idPrefix: string;
}) {
  const id = `${idPrefix}-${list.measure}`;
  return (
    <section aria-labelledby={id} className="pref">
      <div className="pref__head">
        <h3 id={id}>{list.title}</h3>
        <p className="small muted">Share of appointments {list.what}</p>
      </div>
      <ol>
        {list.practices.map((p) => (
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
        href={`/explore/${areaSlug}/${list.slug}`}
        className="pref__more"
        aria-label={`See all ${list.total} practices: ${list.title}`}
      >
        See all {list.total} practices →
      </Link>
    </section>
  );
}
