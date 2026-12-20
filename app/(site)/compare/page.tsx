import type { Metadata } from "next";
import { CompareAreas, comparePairs } from "@/components/CompareAreas";
import { REGION } from "@/lib/site";

export const metadata: Metadata = {
  title: "Compare areas",
  description: `How GP practice appointment activity compares between areas of ${REGION}.`,
};

/** The first pair by default; the chooser on the page links to every other pair. */
export default function ComparePage() {
  const [a, b] = comparePairs()[0];
  return <CompareAreas aSlug={a} bSlug={b} />;
}
