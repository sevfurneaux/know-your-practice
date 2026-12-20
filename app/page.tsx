import Link from "next/link";
import { getPeriod } from "@/lib/data/load";
import { formatInteger, formatPeriod } from "@/lib/format";

export default function Home() {
  const data = getPeriod();
  return (
    <>
      <section className="stack" style={{ paddingTop: "1rem" }}>
        <p className="muted">Work in progress</p>
        <h1>Understanding NHS access, one area at a time.</h1>
        <p className="lede">
          Access Atlas explains published NHS England data on GP practice appointments, starting
          with Leeds and Bradford. It shows what the figures can and can&apos;t tell you, and never
          ranks practices or areas.
        </p>
      </section>

      <section aria-labelledby="areas" className="stack">
        <h2 id="areas">Explore an area</h2>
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
            <strong>Compare areas</strong>
            <span className="small muted">Available once three months of data are loaded</span>
          </Link>
        </div>
      </section>

      <p className="small muted">
        Latest data: {formatPeriod(data.period)}. England recorded{" "}
        {formatInteger(data.england.appointments)} GP practice appointments that month.
      </p>
    </>
  );
}
