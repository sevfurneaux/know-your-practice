import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CompareAreas, comparePairs } from "@/components/CompareAreas";
import { getPeriod } from "@/lib/data/load";

export const instant = false;

export function generateStaticParams() {
  return comparePairs().map(([a, b]) => ({ a, b }));
}

function names(a: string, b: string) {
  const areas = getPeriod().areas;
  const x = areas.find((p) => p.slug === a);
  const y = areas.find((p) => p.slug === b);
  return x && y && a !== b ? [x.name, y.name] : null;
}

export async function generateMetadata({
  params,
}: PageProps<"/compare/[a]/[b]">): Promise<Metadata> {
  const { a, b } = await params;
  const n = names(a, b);
  return n
    ? {
        title: `${n[0]} and ${n[1]} compared`,
        description: `How GP practice appointment activity compares between ${n[0]} and ${n[1]}.`,
      }
    : {};
}

export default async function ComparePairPage({ params }: PageProps<"/compare/[a]/[b]">) {
  const { a, b } = await params;
  if (!names(a, b)) notFound();
  return <CompareAreas aSlug={a} bSlug={b} />;
}
