import Link from "next/link";
import { Logo } from "./Logo";
import { NavLink } from "./NavLink";

export function SiteHeader({ areas }: { areas: { slug: string; name: string }[] }) {
  return (
    <header className="site-header">
      <a href="#main" className="skip-link">
        Skip to main content
      </a>
      <div className="container site-header__bar">
        <Link href="/" className="brand">
          <Logo />
        </Link>
        <nav aria-label="Main">
          <ul className="nav-list">
            <li>
              <NavLink href="/">Overview</NavLink>
            </li>
            {areas.map((a) => (
              <li key={a.slug}>
                <NavLink href={`/explore/${a.slug}`}>{a.name}</NavLink>
              </li>
            ))}
            <li>
              <NavLink href="/compare">Compare</NavLink>
            </li>
            <li>
              <NavLink href="/sources">Sources</NavLink>
            </li>
          </ul>
        </nav>
      </div>
      <div className="notice-strip">
        <p className="container">
          An independent project using published NHS England data.{" "}
          <strong>Not an NHS service.</strong>
        </p>
      </div>
    </header>
  );
}
