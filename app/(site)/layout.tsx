import { SiteHeader } from "@/components/SiteHeader";
import { getPeriod } from "@/lib/data/load";

/** Every page except the homepage: the site header, then the page. */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  const data = getPeriod();
  return (
    <>
      <SiteHeader areas={data.areas.map(({ slug, name }) => ({ slug, name }))} />
      <main id="main" className="container page">
        {children}
      </main>
    </>
  );
}
