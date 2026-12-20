import Link from "next/link";
import { formatDate, formatPeriod } from "@/lib/format";
import { SITE_NAME } from "@/lib/site";

export function SiteFooter({ period, builtAt }: { period: string; builtAt: string }) {
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <p>
          {SITE_NAME} is independent and not affiliated with the NHS. Contains public sector
          information licensed under the{" "}
          <a href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/">
            Open Government Licence v3.0
          </a>
          .
        </p>
        <p>
          Latest data: {formatPeriod(period)} · built {formatDate(builtAt)} ·{" "}
          <Link href="/sources">Data sources</Link> · <Link href="/methodology">Methodology</Link> ·{" "}
          <a href="https://github.com/sevfurneaux/access-atlas">Source code</a>
        </p>
      </div>
    </footer>
  );
}
