import { PracticeSearch } from "@/components/PracticeSearch";
import { getManifest, getSearchIndex } from "@/lib/data/load";
import { formatPeriod } from "@/lib/format";

export default function Home() {
  const { periods } = getManifest();
  const first = formatPeriod(periods[0]);
  const last = formatPeriod(periods[periods.length - 1]);

  return (
    <div className="home">
      <h1>Same city, very different GP practices.</h1>
      <p className="home__lede">
        Your practice matters more than your postcode. Find yours to see how it books, staffs and
        sees patients.
      </p>
      <PracticeSearch index={getSearchIndex()} />
      <div className="home__questions">
        <p>For each practice, we answer:</p>
        <ul>
          <li>How do I get an appointment here?</li>
          <li>Can I get an appointment when I need one?</li>
          <li>Has it changed in the last year?</li>
          <li>How does it compare with practices nearby?</li>
        </ul>
      </div>
      <p className="home__note">
        Leeds and Bradford District and Craven, {first} to {last}. Built from NHS England&apos;s
        published data. Not an NHS service.
      </p>
    </div>
  );
}
