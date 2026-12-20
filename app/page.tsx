import Link from "next/link";
import { Callout, MetricCard } from "@/components/Callout";
import { PracticeSearch } from "@/components/PracticeSearch";
import { SourceNote } from "@/components/SourceNote";
import { practiceShareRange, shareOf, type ShareMeasure } from "@/lib/data/describe";
import { canCompare, getManifest, getPeriod, getSearchIndex, getTimeline } from "@/lib/data/load";
import { formatInteger, formatPercent, formatPeriod, formatRate } from "@/lib/format";

const STANDOUTS: { key: ShareMeasure; what: string }[] = [
  { key: "sameDay", what: "appointments on the day they were booked" },
  { key: "gp", what: "appointments with a GP" },
  { key: "faceToFace", what: "appointments face to face" },
];

function pct(value: number): string {
  return formatPercent(value, 0);
}

export default function Home() {
  const data = getPeriod();
  const manifest = getManifest();
  const period = formatPeriod(data.period);
  const { england } = data;
  const months = manifest.periods.length;
  const timeline = getTimeline();
  const missedLatest = data.areas.reduce((sum, a) => sum + a.statuses.DNA, 0);
  const missedAll = timeline.reduce(
    (sum, m) => sum + m.areas.reduce((s, a) => s + a.statuses.DNA, 0),
    0,
  );

  return (
    <>
      <section className="stack" style={{ paddingTop: "1rem" }}>
        <p className="muted">Understanding NHS access, one area at a time</p>
        <h1>Same city, very different GP practices.</h1>
        <p className="lede">
          <strong>Your practice matters more than your postcode.</strong> Practices in the same area
          book, staff and see patients in very different ways, and an area average hides that. Find
          yours to see how it works, using NHS England&apos;s published data.
        </p>
      </section>

      <PracticeSearch index={getSearchIndex()} />

      <Callout tone="context" title="Read this first">
        <p>
          These figures count appointments that practices recorded. They don&apos;t show how easy it
          is to get an appointment, and higher isn&apos;t better or worse. Need, who is on a
          practice&apos;s list and how it records appointments all affect them.
        </p>
      </Callout>

      <section aria-labelledby="standouts" className="stack">
        <h2 id="standouts">How much practices differ, {period}</h2>
        <div className="grid">
          {data.areas.map((area) => {
            const practices = data.practices.filter((p) => p.area === area.slug);
            return (
              <article key={area.slug} className="panel">
                <h3>{area.name}</h3>
                <ul className="standouts">
                  {STANDOUTS.map((s) => {
                    const r = practiceShareRange(practices, s.key);
                    if (!r) return null;
                    return (
                      <li key={s.key}>
                        <span className="standouts__range num">
                          {pct(r.min)} to {pct(r.max)}
                        </span>
                        <span>
                          of {s.what}, across {r.practices} practices. The middle half were between{" "}
                          {pct(r.lowerQuartile)} and {pct(r.upperQuartile)}.
                        </span>
                      </li>
                    );
                  })}
                </ul>
                <Link href={`/explore/${area.slug}`} style={{ fontWeight: 600 }}>
                  Explore {area.name}
                </Link>
              </article>
            );
          })}
        </div>
        <p className="small muted">
          Leaves out practices that aren&apos;t comparable, such as student practices.
        </p>
      </section>

      <section aria-labelledby="missed" className="panel missed">
        <h2 id="missed">If you can&apos;t make it, cancel</h2>
        <p>
          In {period}, <strong className="num">{formatInteger(missedLatest)}</strong> GP practice
          appointments in Leeds and Bradford District and Craven were missed. Over the last {months}{" "}
          months, that&apos;s <strong className="num">{formatInteger(missedAll)}</strong>.
        </p>
        <p className="muted">
          Each one could have gone to someone else. If you can&apos;t make an appointment, let your
          practice know, by phone, online or through the NHS App.
        </p>
      </section>

      <section aria-labelledby="explore" className="stack">
        <h2 id="explore">Explore</h2>
        <div className="grid">
          {data.areas.map((area) => (
            <Link key={area.slug} href={`/explore/${area.slug}`} className="card-link">
              <strong>{area.name}</strong>
              <span className="small muted">
                {area.coverage.practicesExpected} practices ·{" "}
                {formatInteger(area.coverage.patientsExpected)} registered patients
              </span>
            </Link>
          ))}
          <Link href="/compare" className="card-link">
            <strong>Compare the two areas</strong>
            <span className="small muted">
              {canCompare()
                ? `Month by month, over ${months} months`
                : "Available once three months of data are loaded"}
            </span>
          </Link>
        </div>
      </section>

      <section aria-labelledby="england" className="stack">
        <h2 id="england">England, {period}</h2>
        <div className="grid grid--cards">
          <MetricCard
            label="Recorded appointments"
            value={formatInteger(england.appointments)}
            note="GP practice appointments, all staff"
          />
          <MetricCard
            label="Practices"
            value={formatInteger(england.coverage.practicesIncluded)}
            note="With appointment and patient counts"
          />
          <MetricCard
            label="Median practice"
            value={formatRate(england.practiceSpread?.median ?? null)}
            note="Appointments per 1,000 registered patients"
          />
          <MetricCard
            label="With a GP"
            value={formatPercent(shareOf(england, "gp") ?? 0)}
            note="The rest are with nurses, pharmacists and other practice staff"
          />
        </div>
      </section>

      <section className="stack">
        <p className="small muted" style={{ maxWidth: "46rem" }}>
          {months} months of data, {formatPeriod(manifest.periods[0])} to {period}. Every month
          matches NHS England&apos;s published national total. Read the{" "}
          <Link href="/methodology">methodology</Link> or see the{" "}
          <Link href="/sources">data sources</Link>.
        </p>
        <SourceNote manifest={data.manifest} />
      </section>
    </>
  );
}
