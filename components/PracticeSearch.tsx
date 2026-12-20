"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { noResultsMessage, searchPractices, type SearchEntry } from "@/lib/data/search";

/**
 * Finds a practice by name, postcode, postcode district or ODS code. The
 * index is small and runs in the browser; results are plain links.
 */
export function PracticeSearch({ index }: { index: SearchEntry[] }) {
  const [query, setQuery] = useState("");
  const id = useId();
  const results = useMemo(() => searchPractices(index, query), [index, query]);
  const searching = query.trim().length >= 2;

  return (
    <div className="search" role="search">
      <label htmlFor={`${id}-q`} className="search__label">
        Find your GP practice
      </label>
      <p id={`${id}-hint`} className="small muted">
        Search by name, postcode, postcode district (like LS6 or BD5) or ODS code. Leeds and
        Bradford District and Craven only, for now.
      </p>
      <input
        id={`${id}-q`}
        type="search"
        className="search__input"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-describedby={`${id}-hint ${id}-status`}
        autoComplete="off"
        spellCheck={false}
      />
      <p id={`${id}-status`} className="small muted" aria-live="polite">
        {searching
          ? results.length === 0
            ? noResultsMessage(query)
            : `${results.length} ${results.length === 1 ? "practice" : "practices"} found.`
          : ""}
      </p>
      {results.length > 0 && (
        <ul className="search__results">
          {results.map(({ entry }) => (
            <li key={entry.odsCode}>
              <Link href={`/practice/${entry.odsCode}`} className="search__result">
                <span className="search__name">{entry.name}</span>
                <span className="small muted">
                  {entry.postcode ? `${entry.postcode} · ` : ""}
                  {entry.areaName} · {entry.odsCode}
                </span>
                {!entry.current && (
                  <span className="chip chip--warning">No longer in the latest data</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <noscript>
        <p className="small">
          Search needs JavaScript. You can browse every practice from the{" "}
          <Link href="/explore/leeds">Leeds</Link> and{" "}
          <Link href="/explore/bradford-district-and-craven">Bradford District and Craven</Link>{" "}
          pages.
        </p>
      </noscript>
    </div>
  );
}
