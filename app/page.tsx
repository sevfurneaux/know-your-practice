import Link from "next/link";
import { Logo } from "@/components/Logo";
import { PracticeSearch } from "@/components/PracticeSearch";
import { getPeriod, getSearchIndex } from "@/lib/data/load";

export default function Home() {
  const { areas: areaMetrics, practices } = getPeriod();
  const areas = areaMetrics.map((a) => ({
    slug: a.slug,
    name: a.name,
    practices: practices.filter((p) => p.area === a.slug).length,
  }));

  return (
    <main id="main" className="home-page">
      <div className="container home">
        <p className="home__brand">
          <Logo size={40} />
        </p>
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
        <p className="home__notice">
          An independent project using published NHS England data.{" "}
          <strong>Not an NHS service.</strong>
        </p>
      </div>
    </main>
  );
}
