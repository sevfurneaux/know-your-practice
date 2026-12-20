import { formatDate, formatPeriod } from "@/lib/format";

export function SiteFooter({ period, builtAt }: { period: string; builtAt: string }) {
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <p>
          Access Atlas is independent and not affiliated with the NHS. Contains public sector
          information licensed under the{" "}
          <a href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/">
            Open Government Licence v3.0
          </a>
          .
        </p>
        <p>
          Latest data: {formatPeriod(period)} · built {formatDate(builtAt)} ·{" "}
          <a href="https://github.com/sevfurneaux/access-atlas">Source code</a>
        </p>
      </div>
    </footer>
  );
}
