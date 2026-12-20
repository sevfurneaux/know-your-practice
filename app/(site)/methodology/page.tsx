import type { Metadata } from "next";
import Link from "next/link";
import { LIST_LENGTH, POOLED_MONTHS } from "@/lib/data/preferences";
import { STEADY } from "@/lib/data/questions";
import { getManifest, getPeriod } from "@/lib/data/load";
import { formatDate, formatInteger, formatPeriod, formatRate } from "@/lib/format";
import { SMALL_LIST_THRESHOLD, STUDENT_PRACTICES } from "@/pipeline/comparability";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: "Methodology",
  description: `How ${SITE_NAME} works out its figures, with worked examples, and what the figures can't tell you.`,
};

export default function MethodologyPage() {
  const manifest = getManifest();
  const data = getPeriod();
  const period = formatPeriod(data.period);
  const area = data.areas[0];
  const comparableRates = data.practices
    .filter(
      (p) => p.area === area.slug && p.notComparable.length === 0 && p.appointmentsPer1000 !== null,
    )
    .map((p) => p.appointmentsPer1000!)
    .sort((a, b) => a - b);
  const n = comparableRates.length;
  const lowerPosition = (n - 1) * 0.25;
  const unrounded = (area.appointmentsIncluded / area.registeredPatientsIncluded) * 1000;

  return (
    <article className="stack prose" style={{ gap: "2rem" }}>
      <section className="stack">
        <h1>Methodology</h1>
        <p className="lede">
          How the figures are worked out, with examples from {period}, and what they can and
          can&apos;t tell you. The code that does all of this is{" "}
          <a href="https://github.com/sevfurneaux/access-atlas">open on GitHub</a>.
        </p>
      </section>

      <section className="stack">
        <h2>What is counted</h2>
        <p>
          NHS England publishes the number of appointments recorded in each GP practice&apos;s
          systems every month. That includes appointments with GPs, nurses, pharmacists and other
          practice staff, so this site says &ldquo;GP practice appointments&rdquo;, not &ldquo;GP
          appointments&rdquo;. It shows recorded activity. It doesn&apos;t show how many people
          wanted an appointment and didn&apos;t get one.
        </p>
        <p>
          Each practice&apos;s registered patients come from a second NHS England publication, a
          snapshot taken on the first day of the month.
        </p>
      </section>

      <section className="stack">
        <h2>Appointments per 1,000 registered patients</h2>
        <p>
          Recorded appointments in the month, divided by registered patients, multiplied by 1,000.
        </p>
        <div className="panel worked">
          <strong>
            Worked example: {area.name}, {period}
          </strong>
          <p className="num">
            {formatInteger(area.appointmentsIncluded)} appointments ÷{" "}
            {formatInteger(area.registeredPatientsIncluded)} registered patients × 1,000 ={" "}
            {unrounded.toFixed(1)}, shown as <strong>{formatRate(area.appointmentsPer1000)}</strong>
            .
          </p>
        </div>
        <p>
          Rates are rounded only for display. If a practice has no registered-patient count, it has
          no rate, and the site says so rather than guessing.
        </p>
      </section>

      <section className="stack">
        <h2>The range of practices</h2>
        <p>
          An area&apos;s single figure hides how differently its practices work, so the site shows
          the range first: the lowest practice, the middle half (from the lower quartile to the
          upper quartile), the median, and the highest.
        </p>
        <p>
          Quartiles use the same method as Excel&apos;s QUARTILE.INC. Sort the practices&apos;
          rates, then for the lower quartile take position (number of practices − 1) × 0.25,
          counting from 0, and interpolate between neighbours if the position isn&apos;t whole.
        </p>
        {area.practiceSpread && (
          <div className="panel worked">
            <strong>
              Worked example: {area.name}, {period}
            </strong>
            <p className="num">
              {n} comparable practices. Lower quartile position: ({n} − 1) × 0.25 ={" "}
              {lowerPosition.toFixed(2)}. The rates at positions {Math.floor(lowerPosition)} and{" "}
              {Math.ceil(lowerPosition)} are {comparableRates[Math.floor(lowerPosition)].toFixed(1)}{" "}
              and {comparableRates[Math.ceil(lowerPosition)].toFixed(1)}, which gives{" "}
              {area.practiceSpread.lowerQuartile.toFixed(1)}, shown as{" "}
              <strong>{formatRate(area.practiceSpread.lowerQuartile)}</strong>.
            </p>
          </div>
        )}
      </section>

      <section className="stack">
        <h2>Practices that aren&apos;t comparable</h2>
        <p>
          Some practices have lists that make their rate mean something different. They&apos;re
          flagged because of the kind of list they have, never because their figure looks unusual.
          They stay visible and count towards area totals, so totals still match NHS England&apos;s,
          but they&apos;re left out of the range.
        </p>
        <ul>
          <li>
            <strong>Student lists.</strong> Many students register before they arrive or stay
            registered after they leave. The list is kept by hand:{" "}
            {STUDENT_PRACTICES.map((p, i) => (
              <span key={p.odsCode}>
                {i > 0 && (i === STUDENT_PRACTICES.length - 1 ? " and " : ", ")}
                <Link href={`/practice/${p.odsCode}`}>{p.name}</Link> ({p.odsCode})
              </span>
            ))}
            . Every data build checks the list for practices that have gone, and for new practices
            with &ldquo;student&rdquo; or &ldquo;university&rdquo; in their name.
          </li>
          <li>
            <strong>Small lists.</strong> Fewer than {formatInteger(SMALL_LIST_THRESHOLD)}{" "}
            registered patients, where a handful of appointments moves the rate a lot. This usually
            catches practices that are closing.
          </li>
        </ul>
        <p className="small muted">
          Not yet flagged: practices for specific groups, such as people experiencing homelessness,
          and practices that are closing but still have large lists.
        </p>
      </section>

      <section className="stack">
        <h2>Matching and areas</h2>
        <p>
          The two sources are joined by each practice&apos;s ODS code, the NHS&apos;s identifier for
          organisations. Areas are NHS Sub-ICB locations, the official groupings NHS England uses in
          both files. The site covers the five in NHS West Yorkshire: Leeds (15F), Bradford District
          and Craven (36J, which includes Craven in North Yorkshire), Calderdale (02T), Kirklees
          (X2C4Y) and Wakefield (03R). The files don&apos;t name them, so we confirmed each code
          from its practices&apos; postcodes. If the two files put a practice in different areas,
          the build stops. The <Link href="/sources#matching">matching report</Link> lists every
          practice that appears in only one source.
        </p>
        <p>
          Coverage is the share of an area&apos;s registered patients at practices with both an
          appointment count and a patient count. When it&apos;s below 95%, the page says so.
        </p>
      </section>

      <section className="stack">
        <h2>Month by month</h2>
        <p>
          The site has {manifest.periods.length} months loaded, from{" "}
          {formatPeriod(manifest.periods[0])} to {formatPeriod(manifest.latestPeriod)}. Each month
          comes from its own publication and patient snapshot. NHS England sometimes revises earlier
          months in later releases; those revisions aren&apos;t loaded.
        </p>
        <p>
          Comparisons between areas count how many months a pattern held, rather than relying on one
          month. Activity rises in autumn, when vaccination clinics run, and dips in holiday months,
          so one month can make a gap look bigger or smaller than usual.
        </p>
      </section>

      <section className="stack">
        <h2>Checks</h2>
        <p>
          Every month, the sum of all practices&apos; appointments must equal NHS England&apos;s
          published national total exactly, and every breakdown (by booking time, mode, attendance
          and staff type) must add up to the same total. If any check fails, nothing is published.
          The results are on the <Link href="/sources#checks">sources page</Link>. The latest build
          ran on {formatDate(data.manifest.builtAt)}.
        </p>
      </section>

      <section className="stack">
        <h2>Our readings</h2>
        <p>
          Practice pages open with &ldquo;How do I get an appointment here?&rdquo;. Each measure
          there says whether the practice is typical for its area, or above or below the middle half
          of comparable practices that month: same-day, booked a week or more ahead, with a GP, face
          to face, and missed. &ldquo;Same-day&rdquo; means booked and held on the same day.
          &ldquo;Higher than at 3 in 4 practices&rdquo; means above the upper quartile.
        </p>
        <p>
          Where it helps, we add a short reading of what that might mean for a patient, labelled
          &ldquo;Our reading&rdquo;. Readings describe how a practice seems to work, never how good
          it is, and they&apos;re interpretations of published figures, not NHS advice. Practices
          that aren&apos;t comparable get no readings.
        </p>
      </section>

      <section className="stack">
        <h2>Finding a practice that suits you</h2>
        <p>
          Area pages list the {LIST_LENGTH} practices with the highest share of appointments for
          each of four preferences: same-day, booked a week or more ahead, with a GP, and face to
          face. Shares are pooled over the last {POOLED_MONTHS} months, adding up each
          practice&apos;s appointments, so one unusual month doesn&apos;t put a practice on a list.
        </p>
        <p>
          Only practices that are comparable and have appointments in all {POOLED_MONTHS} months are
          listed. Ties are broken by name. The lists match practices to what a patient wants. They
          don&apos;t rank practices overall, and a practice that isn&apos;t listed isn&apos;t worse.
          Each list links to a page with every qualifying practice in order, which you can narrow to
          a postcode district. Positions there are always across the whole area, and the bars run
          from 0% to 100%.
        </p>
      </section>

      <section className="stack">
        <h2>Practices nearby, and changes over a year</h2>
        <p>
          &ldquo;Practices nearby&rdquo; are those with a postcode in the same postcode district,
          such as LS6. Where there are fewer than three, we use the practice&apos;s primary care
          network instead. They&apos;re listed by name, never ranked. Being nearby doesn&apos;t mean
          a practice covers your address or is taking new patients.
        </p>
        <p>
          &ldquo;Has it changed in the last year?&rdquo; compares the latest month with the same
          month a year earlier, so the time of year doesn&apos;t distort it. Changes in appointments
          per patient smaller than {Math.round(STEADY * 100)}% either way are described as about the
          same. A change can come from how a practice records appointments, not only how many it
          offers.
        </p>
      </section>

      <section className="stack">
        <h2>Why there&apos;s no score or ranking</h2>
        <p>
          More recorded appointments can mean more need, an older population, more long-term
          illness, different recording habits, more staff, or better availability. The data
          can&apos;t tell those apart. A score would hide that, so the site shows each measure
          separately, with its limits, and never says a practice or area is better or worse.
        </p>
        <p>Things these figures can&apos;t tell you:</p>
        <ul>
          <li>how easy it is to get an appointment, or how long people wait to book one;</li>
          <li>whether care was good;</li>
          <li>why one practice records more than another.</li>
        </ul>
      </section>
    </article>
  );
}
