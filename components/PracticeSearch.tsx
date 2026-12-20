"use client";

import Form from "next/form";
import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { noResultsMessage, searchPractices, type SearchEntry } from "@/lib/data/search";

/** How many suggestions show under the box before "See all results". */
const SUGGESTIONS = 5;

/**
 * Finds a practice by name, postcode, postcode district or ODS code. Three
 * ways to use it: pick a suggestion as you type, press Enter, or press the
 * search button. Enter and the button go to /search, which is rendered on
 * the server, so the form works without JavaScript too.
 */
export function PracticeSearch({
  index,
  initialQuery = "",
  suggest = true,
  heading = "Find your GP practice",
}: {
  index: SearchEntry[];
  initialQuery?: string;
  /** Show suggestions while typing. Off on the results page, which lists them all. */
  suggest?: boolean;
  heading?: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [edited, setEdited] = useState(false);
  const id = useId();
  const all = useMemo(() => searchPractices(index, query, Infinity), [index, query]);
  const showSuggestions = suggest && edited && query.trim().length >= 2;
  const suggestions = all.slice(0, SUGGESTIONS);
  const href = `/search?q=${encodeURIComponent(query.trim())}`;

  return (
    <Form action="/search" className="search" role="search">
      <label htmlFor={`${id}-q`} className="search__label">
        {heading}
      </label>
      <p id={`${id}-hint`} className="small muted">
        Name, postcode, postcode district (like LS6 or BD5) or ODS code.
      </p>
      <div className="search__box">
        <input
          id={`${id}-q`}
          name="q"
          type="search"
          className="search__input"
          placeholder="Like Newton Surgery or LS6"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setEdited(true);
          }}
          aria-describedby={`${id}-hint ${id}-status`}
          autoComplete="off"
          spellCheck={false}
          required
          minLength={2}
        />
        <button type="submit" className="search__button">
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M5 12h14M13 6l6 6-6 6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="visually-hidden">Search</span>
        </button>
      </div>
      <p id={`${id}-status`} className="small muted" aria-live="polite">
        {showSuggestions
          ? all.length === 0
            ? noResultsMessage(query)
            : `${all.length} ${all.length === 1 ? "practice" : "practices"} found.`
          : ""}
      </p>
      {showSuggestions && suggestions.length > 0 && (
        <ul className="search__results">
          {suggestions.map(({ entry }) => (
            <li key={entry.odsCode}>
              <Link href={`/practice/${entry.odsCode}`} className="search__result">
                <span className="search__name">{entry.name}</span>
                <span className="small muted">
                  {entry.postcode ? `${entry.postcode} · ` : ""}
                  {entry.areaName}
                </span>
                {!entry.current && (
                  <span className="chip chip--warning">No longer in the latest data</span>
                )}
              </Link>
            </li>
          ))}
          {all.length > SUGGESTIONS && (
            <li>
              <Link href={href} className="search__all">
                See all {all.length} results for &ldquo;{query.trim()}&rdquo; →
              </Link>
            </li>
          )}
        </ul>
      )}
    </Form>
  );
}
