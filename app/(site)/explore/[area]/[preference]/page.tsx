import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RankedList } from "@/components/RankedList";
import { SourceNote } from "@/components/SourceNote";
import { getArea, getPeriod, getTimeline } from "@/lib/data/load";
import {
  getPreference,
  POOLED_MONTHS,
  PREFERENCES,
  preferenceRanking,
} from "@/lib/data/preferences";
import { formatPeriod, practiceName } from "@/lib/format";

/**
 * Every page is prerendered from generateStaticParams, so the HTML is complete
 * without JavaScript. The page reads params at the top, which blocks an
 * instant shared shell; that's the trade-off for full static HTML.
 */
export const instant = false;

export function generateStaticParams() {
  return getPeriod().areas.flatMap((a) =>
    PREFERENCES.map((p) => ({ area: a.slug, preference: p.slug })),
  );
}

export async function generateMetadata(
  props: PageProps<"/explore/[area]/[preference]">,
): Promise<Metadata> {
  const { area: slug, preference: prefSlug } = await props.params;
  const data = getArea(slug);
  const pref = getPreference(prefSlug);
  if (!data || !pref) return {};
  return {
    title: `${pref.title} · ${data.area.name}`,
    description: `${data.area.name} GP practices by share of appointments ${pref.what}, from published NHS England data.`,
  };
}

function periodRange(from: string, to: string): string {
  const a = formatPeriod(from);
  const b = formatPeriod(to);
  if (from === to) return b;
  return from.slice(0, 4) === to.slice(0, 4) ? `${a.split(" ")[0]} to ${b}` : `${a} to ${b}`;
}

export default async function Page({ params }: PageProps<"/explore/[area]/[preference]">) {
  const { area: slug, preference: prefSlug } = await params;
  const data = getArea(slug);
  const pref = getPreference(prefSlug);
  if (!data || !pref) notFound();
  const { area, practices, manifest } = data;

  const months = getTimeline();
  const recent = months.slice(-POOLED_MONTHS);
  const period = periodRange(recent[0].period, recent[recent.length - 1].period);
  const ranking = preferenceRanking(months, area.slug, pref);
  const left = practices.length - ranking.practices.length;

  return (
    <>
      <section className="stack">
        <p className="breadcrumb">
          <Link href="/">Overview</Link> › <Link href="/explore">Areas</Link> ›{" "}
          <Link href={`/explore/${area.slug}`}>{area.name}</Link> ›{pref.title}
        </p>
        <h1>{pref.title}</h1>
        <p className="lede">
          {area.name} practices by share of appointments {pref.what}, {period}.
        </p>
        <p style={{ maxWidth: "50rem" }}>{pref.explain}</p>
      </section>

      <section aria-label={`${area.name} practices`} className="panel">
        <RankedList
          entries={ranking.practices.map((p) => ({ ...p, name: practiceName(p.name) }))}
          middle={ranking.middle}
          were={pref.were}
          areaName={area.name}
        />
        <p className="small muted">
          These show how practices work, not how good they are. Check that a practice covers your
          address and is taking new patients.
          {left > 0 &&
            ` ${left} ${left === 1 ? "practice isn't" : "practices aren't"} listed because ${left === 1 ? "it isn't" : "they aren't"} comparable or ${left === 1 ? "doesn't" : "don't"} have appointments in all ${POOLED_MONTHS} months.`}
        </p>
      </section>

      <nav aria-labelledby="also" className="stack">
        <h2 id="also">Other ways to compare practices</h2>
        <ul className="pref-links">
          {PREFERENCES.filter((p) => p.slug !== pref.slug).map((p) => (
            <li key={p.slug}>
              <Link href={`/explore/${area.slug}/${p.slug}`}>{p.title}</Link>
            </li>
          ))}
          <li>
            <Link href={`/explore/${area.slug}#practices`}>Every practice in {area.name}</Link>
          </li>
        </ul>
      </nav>

      <p className="small muted">
        Shares are pooled over {period}. <Link href="/methodology">How these are worked out</Link>.
      </p>
      <SourceNote manifest={manifest} />
    </>
  );
}
