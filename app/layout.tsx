import type { Metadata } from "next";
import { Inter, Source_Serif_4 } from "next/font/google";
import { SiteFooter } from "@/components/SiteFooter";
import { getPeriod } from "@/lib/data/load";
import "./globals.css";
import { SITE_NAME } from "@/lib/site";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

const sourceSerif = Source_Serif_4({
  variable: "--font-serif",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
  description:
    "An independent guide to how GP practices in West Yorkshire book, staff and see patients, built from published NHS England data. Not an NHS service.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const data = getPeriod();
  return (
    <html lang="en-GB" className={`${inter.variable} ${sourceSerif.variable}`}>
      <body>
        {children}
        <SiteFooter period={data.period} builtAt={data.manifest.builtAt} />
      </body>
    </html>
  );
}
