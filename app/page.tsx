import Link from "next/link";
import { PracticeSearch } from "@/components/PracticeSearch";
import { getManifest, getPeriod, getSearchIndex } from "@/lib/data/load";
import { formatPeriod } from "@/lib/format";

export default function Home() {
  const { periods } = getManifest();
  const first = formatPeriod(periods[0]);
  const last = formatPeriod(periods[periods.length - 1]);
  const { areas: areaMetrics, practices } = getPeriod();
  const areas = areaMetrics.map((a) => ({
    slug: a.slug,
    name: a.name,
    practices: practices.filter((p) => p.area === a.slug).length,
  }));

  return (
    <div className="home">
      <h1>Same city, very different GP practices.</h1>
      <p className="home__lede">
        Your practice matters more than your postcode. Find yours to see how it books, staffs and
        sees patients.
      </p>
      <PracticeSearch index={getSearchIndex()} />
      <nav aria-label="Browse by area" className="home__areas">
        <p>Or browse every practice in an area:</p>
        <ul>
          {areas.map((a) => (
            <li key={a.slug}>
              <Link href={`/explore/${a.slug}`} className="home__area">
                {a.name}
                <span className="small">{a.practices} practices</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <p className="home__note">
        Leeds and Bradford District and Craven, {first} to {last}. Built from NHS England&apos;s
        published data. Not an NHS service.
      </p>
    </div>
  );
}
