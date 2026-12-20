import { SiteHeader } from "@/components/SiteHeader";

/** Every page except the homepage: the site header, then the page. */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SiteHeader />
      <main id="main" className="container page">
        {children}
      </main>
    </>
  );
}
