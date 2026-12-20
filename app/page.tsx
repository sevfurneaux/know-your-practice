import Link from "next/link";
import { Logo } from "@/components/Logo";
import { PracticeSearch } from "@/components/PracticeSearch";
import { REGION } from "@/lib/site";
import { getPeriod, getSearchIndex } from "@/lib/data/load";
import { POOLED_MONTHS, preferenceLists } from "@/lib/data/preferences";
import { getTimeline } from "@/lib/data/load";
import { PreferenceCard } from "@/components/PreferenceCard";
import { RegionMap } from "@/components/RegionMap";
import { periodRange } from "@/lib/format";

export default function Home() {
  const { areas: areaMetrics, practices } = getPeriod();
  const areas = areaMetrics.map((a) => ({
    slug: a.slug,
    name: a.name,
    practices: practices.filter((p) => p.area === a.slug).length,
  }));

  const months = getTimeline();
  const recent = months.slice(-POOLED_MONTHS);
  const sharePeriod = periodRange(recent[0].period, recent[recent.length - 1].period);
  const SHOWN = 3;

  return (
    <main id="main" className="home-page">
      <RegionMap className="region-map" />
      <div className="container home">
        <p className="home__brand">
          <Logo size={40} />
        </p>
        <h1>Same streets, very different GP practices.</h1>
        <p className="home__lede">
          Across {REGION}, practices a few streets apart book, staff and see patients in very
          different ways. Find yours to see how it works.
        </p>
        <PracticeSearch index={getSearchIndex()} />
        <nav aria-label="Browse by area" className="home__areas">
          <p>Or browse an area</p>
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
      </div>

      <section aria-labelledby="matters" className="home-band">
        <div className="container home-lists">
          <div className="home-lists__intro">
            <h2 id="matters">What matters to you?</h2>
            <p className="muted">
              Practices with the highest share of appointments for each, {sharePeriod}. Practices
              work in very different ways, so the one that suits you depends on what you need.
            </p>
          </div>
          <div className="area-switch">
            <fieldset className="area-switch__options">
              <legend className="visually-hidden">Show practices in</legend>
              {areas.map((a, i) => (
                <span key={a.slug}>
                  <input
                    type="radio"
                    name="home-area"
                    id={`home-area-${a.slug}`}
                    value={a.slug}
                    defaultChecked={i === 0}
                    className="visually-hidden"
                  />
                  <label htmlFor={`home-area-${a.slug}`}>{a.name}</label>
                </span>
              ))}
            </fieldset>
            {areas.map((a) => (
              <div key={a.slug} className="area-switch__panel">
                <div className="prefs">
                  {preferenceLists(months, a.slug, SHOWN).map((l) => (
                    <PreferenceCard
                      key={l.measure}
                      list={l}
                      areaSlug={a.slug}
                      idPrefix={`home-${a.slug}`}
                    />
                  ))}
                </div>
                <p>
                  <Link href={`/explore/${a.slug}`}>Every {a.name} practice →</Link>
                </p>
              </div>
            ))}
          </div>
          <p className="small muted">
            These show how practices work, not how good they are. Check that a practice covers your
            address and is taking new patients.
          </p>
          <p className="home__notice">
            An independent project using published NHS England data.{" "}
            <strong>Not an NHS service.</strong>
          </p>
        </div>
      </section>
    </main>
  );
}
