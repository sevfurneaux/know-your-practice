import type { Metadata } from "next";
import { Inter, Source_Serif_4 } from "next/font/google";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getPeriod } from "@/lib/data/load";
import "./globals.css";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

const sourceSerif = Source_Serif_4({
  variable: "--font-serif",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "Access Atlas", template: "%s · Access Atlas" },
  description:
    "An independent guide to NHS GP practice appointment activity in Leeds and Bradford, built from published NHS England data. Not an NHS service.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const data = getPeriod();
  return (
    <html lang="en-GB" className={`${inter.variable} ${sourceSerif.variable}`}>
      <body>
        <SiteHeader areas={data.areas.map(({ slug, name }) => ({ slug, name }))} />
        <main id="main" className="container page">
          {children}
        </main>
        <SiteFooter period={data.period} builtAt={data.manifest.builtAt} />
      </body>
    </html>
  );
}
