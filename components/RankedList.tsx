"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { ShareBadge } from "@/components/ShareBadge";

export interface RankedEntry {
  odsCode: string;
  name: string;
  postcode: string | null;
  share: number;
  rank: number;
}

const percent = new Intl.NumberFormat("en-GB", { style: "percent", maximumFractionDigits: 0 });

function district(postcode: string | null): string {
  return postcode ? postcode.trim().split(/\s+/)[0].toUpperCase() : "";
}

/**
 * Every practice for one preference, highest share first, with a filter by
 * postcode district or name. Ranks stay the area-wide ones when filtered.
 * Without JavaScript the full list still shows.
 */
export function RankedList({
  entries,
  middle,
  were,
  areaName,
}: {
  entries: RankedEntry[];
  middle: { low: number; high: number } | null;
  /** Completes "…appointments at X were …", such as "same-day". */
  were: string;
  areaName: string;
}) {
  const [query, setQuery] = useState("");
  const id = useId();

  const visible = useMemo(() => {
    const q = query.trim().toUpperCase();
    if (!q) return entries;
    const outward = q.replace(/\s+/g, "");
    return entries.filter(
      (e) =>
        district(e.postcode) === outward ||
        (e.postcode ?? "").toUpperCase().replace(/\s+/g, "").startsWith(outward) ||
        e.name.toUpperCase().includes(q),
    );
  }, [entries, query]);

  // Shown on hover over a band. The bars are hidden from screen readers,
  // which get the same range from the key above the list.
  const bandTip = middle
    ? `Middle half of ${areaName} practices: ${percent.format(middle.low)} to ${percent.format(middle.high)}. A quarter of practices are higher and a quarter lower.`
    : "";

  // Bars run from 0% to 100%, so their lengths are the real shares.
  const scale = (v: number) => `${v * 100}%`;

  return (
    <div className="stack ranked-wrap">
      <div className="field ranked__filter">
        <h2>
          <label htmlFor={`${id}-q`}>Practices near you</label>
        </h2>
        <input
          id={`${id}-q`}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Like BD9, LS6 or a practice name"
          autoComplete="off"
          aria-describedby={`${id}-status`}
        />
      </div>
      <p id={`${id}-status`} className="small muted" aria-live="polite">
        {query.trim()
          ? visible.length === 0
            ? `No ${areaName} practices match “${query.trim()}”.`
            : `Showing ${visible.length} of ${entries.length} practices. Positions are across all of ${areaName}.`
          : `${entries.length} practices, highest share first.`}
      </p>
      {middle && (
        <p className="small muted ranked__key">
          <span className="ranked__key-band" aria-hidden="true" /> Middle half of {areaName}{" "}
          practices: {percent.format(middle.low)} to {percent.format(middle.high)}
        </p>
      )}
      <ol className="ranked">
        {visible.map((e) => (
          <li key={e.odsCode}>
            <span className="ranked__rank num" aria-label={`Position ${e.rank}`}>
              {e.rank}
            </span>
            <span className="ranked__name">
              <Link href={`/practice/${e.odsCode}`}>{e.name}</Link>
              {e.postcode && <span className="small muted num">{e.postcode}</span>}
            </span>
            <span className="ranked__bar" aria-hidden="true">
              <span className="ranked__fill" style={{ width: scale(e.share) }} />
              {middle && (
                <span
                  className="ranked__band"
                  style={{ left: scale(middle.low), width: scale(middle.high - middle.low) }}
                >
                  <span className="ranked__band-tip">{bandTip}</span>
                </span>
              )}
            </span>
            <ShareBadge share={e.share} were={were} practice={e.name} className="ranked__share" />
          </li>
        ))}
      </ol>
    </div>
  );
}
