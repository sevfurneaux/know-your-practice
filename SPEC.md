# Know Your Practice: implementation specification (v2, Next.js)

**Project:** Know Your Practice (originally Access Atlas)
**Type:** Next.js web application, mostly statically generated, with one server route for AI
**Status:** Ready to start Milestone 1
**Primary geography:** Leeds and Bradford
**Data focus:** NHS GP appointment activity and registered patients

> **What changed from v1:** Next.js with TypeScript instead of vanilla JS. The NHS files are downloaded and processed **on the server at build time**, not in the browser. That removes the CORS and manual-import problems. The scope is cut to a first release (Milestones 1–3). An optional AI "Ask the data" layer is added, with one rule: **the AI never produces a number.**

---

## 1. Product objective

Know Your Practice is an **independent** public-facing app that helps people understand NHS GP appointment activity in their area, starting with Leeds and Bradford.

Questions it answers:

- How many GP appointments are happening in my area?
- How does that compare with the number of registered patients?
- How soon after booking do appointments take place?
- How are appointments delivered (face to face, phone, online)?
- How does Leeds compare with Bradford?
- How complete and reliable is the data?

It must use **real public NHS data**. It must never show synthetic or illustrative data as NHS statistics.

### Product principles

1. Data accuracy before visual polish.
2. Be open about sources and their limitations.
3. Geographical comparisons must be methodologically defensible.
4. Every metric shown must be traceable to its source file and reporting period.
5. No overall "NHS quality" score or ranking.
6. The app must still work when a source is unavailable, and say so.
7. **The AI never invents, estimates or calculates numbers.** Every figure comes from the tested data pipeline.

### Independence and branding

- It is **not an NHS service**. Say so in the header or footer, and on the About and Methodology pages.
- **Don't use the NHS logo, the NHS blue header or the NHS.UK frontend styling.** The NHS identity guidelines don't allow it for non-NHS services.
- You may follow good practice from the NHS and GOV.UK design systems (plain language, accessible forms and tables, content patterns), but with Know Your Practice's own visual identity.

---

## 2. Technology and architecture

### Stack

- **Next.js** (App Router) with **TypeScript** (strict mode)
- **React** server components by default; client components only where interaction needs them (sorting, selectors, chat)
- **CSS:** CSS Modules or Tailwind. Pick one and keep it simple. Use design tokens as CSS custom properties.
- **Data pipeline:** TypeScript running in Node at build time (`scripts/`), with:
  - a CSV parser (Papa Parse or `csv-parse`);
  - ZIP decompression (`fflate` or `yauzl`);
  - **Zod** for schema validation of source rows and output JSON.
- **Charts:** hand-written SVG for simple bars, or a small library (e.g. Recharts or Visx) if it clearly saves time.
- **Maps (later milestone):** Leaflet or MapLibre.
- **Tests:** **Vitest** for the pipeline and metrics; Playwright for a few end-to-end checks; an AI evaluation suite (section 10).
- **AI:** Claude via the official Anthropic TypeScript SDK (`@anthropic-ai/sdk`), section 10.
- **Hosting:** Vercel (or any Next.js host). The AI route needs a server runtime; everything else is static.

### Excluded

- No database. Processed data is versioned JSON committed to the repo, or produced at build time.
- No user accounts or authentication.
- No uploading of user files to a server.
- No proxying of NHS APIs at request time. Data is fetched at build time.

### Architecture: four layers

1. **Acquire** (build time): download source files from official NHS publication pages, record URL, retrieval time, file hash and reporting period.
2. **Parse and normalise** (build time): read the CSV and ZIP files, map real column names to the canonical model, and keep references to the source rows.
3. **Validate, match and calculate** (build time): Zod validation, ODS code matching, matching report, metrics, coverage. Output: `data/processed/<period>/*.json` plus a `manifest.json`.
4. **Present** (request time): Next.js pages read the processed JSON. Pages never parse CSV or calculate metrics.

**Rule:** parsing, calculating and rendering stay in separate modules. The pipeline must run on its own (`pnpm data:build`) with no Next.js involved.

### Suggested structure

```
access-atlas/
├── app/
│   ├── layout.tsx
│   ├── page.tsx                      # Overview
│   ├── explore/[area]/page.tsx       # Explore an area
│   ├── compare/page.tsx              # Compare two areas
│   ├── practice/[odsCode]/page.tsx   # Practice detail
│   ├── sources/page.tsx
│   ├── methodology/page.tsx
│   └── api/ask/route.ts              # AI layer (Milestone 4)
├── components/                       # header, area selector, metric card, chart, data table, data status, empty state
├── lib/
│   ├── data/                         # read processed JSON, typed with the Zod schemas
│   ├── format.ts
│   └── ai/                           # tools, system prompt, number checks
├── pipeline/
│   ├── sources.ts                    # source registry (URLs, expected files, periods)
│   ├── acquire.ts
│   ├── parse/                        # csv.ts, zip.ts
│   ├── normalise.ts
│   ├── schemas.ts                    # Zod schemas for source rows and outputs
│   ├── match.ts
│   ├── metrics.ts
│   ├── geography.ts
│   └── build.ts                      # entry point: pnpm data:build
├── data/
│   ├── raw/                          # downloaded files (gitignored)
│   ├── processed/                    # output JSON (committed)
│   └── fixtures/                     # small test files, clearly marked as fixtures
├── evals/                            # AI evaluation cases and runner
└── tests/
```

Simplify this if fewer files work better. Don't create empty abstractions to match the tree.

---

## 3. Data sources

Implement in this order.

### Source A: GP appointments (main input)

- Publication: https://digital.nhs.uk/data-and-information/publications/statistical/appointments-in-general-practice
- First period: **September 2026**.
- Covers appointment counts, booking-to-appointment intervals, appointment mode, status, and healthcare professional type, at practice level.
- **Inspect the real CSV schema before writing any aggregation.** Don't assume every row is an additive total. Document the columns you use, and how, in `pipeline/sources.ts` and on the Methodology page.

### Source B: Registered patients (denominator)

- Publication: https://digital.nhs.uk/data-and-information/publications/statistical/patients-registered-at-a-gp-practice
- Snapshot: **1 September 2026**, to match Source A.
- Provides ODS practice codes, registered-patient counts and practice information, plus Sub-ICB and ICB codes where available.

### Source C: Organisation data (ODS)

- Documentation: https://digital.nhs.uk/developer/api-catalogue/organisation-data-service-fhir
- Used for practice status (active or closed), names, addresses and organisational relationships.
- It's called at build time, so CORS doesn't matter, but **check the real authentication requirements**. If it needs credentials you don't have, use the ODS CSV downloads instead and say so on the Sources page.

### Later (not in the first release)

Directory of Healthcare Services, ONS population, RTT and diagnostic waiting times, OHID Fingertips, pharmacy data.

### Data updates (scheduled job)

- A **weekly scheduled GitHub Action** runs the pipeline in "check for new data" mode.
- **No new period:** it stops quietly.
- **New period:** it builds the processed JSON and **opens a pull request**. The PR description summarises the matching report, coverage changes and any schema changes, so a person reviews it before it goes live. Merging triggers the deploy.
- **Validation fails or the schema changes:** the job fails loudly and opens an issue. It never publishes partial or guessed data.
- The heavy work (downloading and unzipping NHS files) happens only in this job. The hosting platform builds from the small committed JSON, so deploys stay fast and never depend on NHS servers.
- **Optional, Milestone 4:** a second weekly job runs the AI evaluation suite against the live model.

### Acquisition rules

- Check the HTTP status, validate the content type and the file hash, and record the retrieval time.
- A failed source never makes the build fail silently. The build either fails loudly, or produces output with that source marked unavailable and the reason. **Never substitute demo data.**
- Keep the raw files out of git. Commit the processed JSON and the manifest, so the deployed app doesn't depend on NHS servers being up.

---

## 4. Data model

Canonical TypeScript types, defined with Zod and used by both the pipeline and the app:

```ts
Practice        { odsCode, name, status, postcode?, subIcbCode?, icbCode? }
RegisteredList  { odsCode, reportingDate, registeredPatients }
AppointmentObs  { odsCode, reportingPeriod, measure, category, count, sourceRef }
AreaMetrics     { area, reportingPeriod, practicesIncluded, practicesExpected,
                  patientCoverage, appointmentsPer1000, intervals, modes, sources }
MatchingReport  { matched, unmatchedAppointments, unmatchedPatients, duplicates, missingDenominator }
```

These are internal shapes, not real NHS rows. Map from the real columns explicitly. `sourceRef` points back to the source file and row for auditing.

---

## 5. Matching and geography

### Practice matching

- Join by ODS code: trim it, upper-case it, and validate its format. Reject invalid codes rather than guessing.
- Produce a **matching report**, shown on the Sources page: matched, unmatched in each direction, duplicates, and missing denominators.
- Never drop unmatched practices silently. Handle closures and mergers where the data allows.

### Geography

- First areas: **Leeds** and **Bradford**.
- Assign practices to areas using **official organisational relationships** (Sub-ICB location), not postcodes. The NHS West Yorkshire ICB has Sub-ICB locations for Leeds and for Bradford District and Craven. **Check the exact codes and names in the source data**, and state on the Methodology page that "Bradford" here means the Sub-ICB area, which also includes Craven.
- Keep these separate and never treat them as interchangeable: practice location, registered population, Sub-ICB, ICB and local authority.

---

## 6. Metrics (separate measures, no composite score)

### A. Appointments per 1,000 registered patients

`appointments ÷ registered patients × 1,000`

- Use one clearly defined appointment measure, and avoid double-counting breakdown rows.
- Flag or exclude invalid denominators, and show how many practices are included and the coverage.
- **Label:** "Appointments per 1,000 registered patients".
- **Description:** "An indicator of recorded appointment activity relative to the registered patient population. It does not measure appointment availability or unmet demand."

### B. Time from booking to appointment

- Use NHS England's own interval categories, with counts and percentages.
- Don't combine categories with different denominators.
- Never call it "waiting time to get an appointment".

### C. Appointment mode

Use the exact categories from the source (face to face, telephone, video, online, home visit and others).

### D. Coverage

- Practices represented, practices expected, match rate, and missing data.
- Show **practice coverage** and **patient-population coverage** separately.

### E. Change over time (later)

Only once a second period is loaded with consistent definitions. Never infer a trend from one month.

### F. Comparability safeguards

Added after inspecting the real September 2026 data (`docs/data-notes.md`). The figures are accurate, but an area total on its own is easy to misread. In September 2026 Leeds recorded 518 appointments per 1,000 registered patients and Bradford District and Craven 747. That gap mostly reflects need, list make-up and recording practice, not how easy it is to get an appointment.

- **Lead with the spread, not a single number.** Wherever an area figure appears, show the range of practice rates (lowest, quartiles, median, highest) next to it or before it. In September 2026, leaving out the two student practices, the full ranges overlapped (Leeds 202 to 1,001, Bradford District and Craven 421 to 1,106) but the middle halves didn't (426 to 631 against 649 to 904): 12 of 83 Leeds practices were above Bradford's median. So typical Bradford practices did record more. Describe the overlap from the data, never assume it.
- **Flag practices that aren't comparable.** Mark them with a reason, and show them, but leave them out of the spread and say so:
  - **student or university practices**, from a hand-maintained, documented list (Leeds Student Medical Practice, B86110, had 196 per 1,000 in September because many registered students hadn't arrived or had left);
  - **very small lists**, under 1,000 registered patients;
  - **closed or merging practices**, once ODS status is loaded.
    The area total still includes them, so it stays consistent with NHS England's totals.
- **Context comes before comparison.** Every comparison carries the plain-English caveat above the figures, not below: "Areas with higher need usually record more appointments. These figures don't show which area is easier to get an appointment in."
- **Hold the Compare page until there are 3 or more months** with consistent definitions. Until then it shows a "not enough months yet" state, with a link to each area's own page.
- **No difference column for the per-1,000 rate.** Describe the difference in words, alongside the ranges.
- **"Same day" needs a note.** It mixes urgent care with routine appointments booked on the day, so never present it as "faster".
- **More than half of appointments aren't with a GP**, so say "GP practice appointments", not "GP appointments".
- **Later:** add deprivation (IMD) and age profile as background context only, never as an adjustment to the figures.

---

## 7. Pages

All pages are statically generated from the processed JSON. Each figure shows its source and reporting period.

| Route                 | Purpose                      | Key content                                                                                                                                                                                                                                                                  |
| --------------------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                   | Overview                     | Intro ("Understanding NHS access, one area at a time."), national figures for the period, entry points for Leeds and Bradford, a short note on limitations                                                                                                                   |
| `/explore/[area]`     | Explore an area              | Area summary and coverage, the spread of practice rates (before the area figure), booking intervals, mode breakdown, a sortable practice table with "not comparable" flags, linking to practice pages                                                                        |
| `/compare`            | Leeds compared with Bradford | Context first, then the two areas' practice ranges side by side, then supporting measures, and a warning when coverage differs materially. Held until 3 or more months are loaded (see 6F). **Never call an area better or worse just because it records more appointments** |
| `/practice/[odsCode]` | Practice detail              | Name, ODS code, patients, activity, per-1,000 rate shown within its area's range, intervals, modes, completeness, and a "not comparable" banner with the reason where it applies. No made-up history                                                                         |
| `/sources`            | Data sources                 | For each source: link, period, retrieval time, file hash, status, coverage, limitations; plus the matching report                                                                                                                                                            |
| `/methodology`        | Methodology                  | Matching, totals, denominators, geography, coverage, formulas with worked examples, why there's no quality score, how the AI works and what it can't do                                                                                                                      |
| `/ask` (Milestone 4)  | Ask the data                 | See section 10                                                                                                                                                                                                                                                               |

Keep the selected area when moving between pages (via the URL, not hidden state).

---

### Wireframes

Mid-fidelity wireframes for Overview, Explore, Compare, Practice detail, Data sources (with methodology) and Ask the data: https://claude.ai/artifact/DZsvZHc9NUJv7hjU1CVqiK

Every number in them is a `[placeholder]`. They show layout, content order and states (coverage warnings, missing values, empty history, a declined AI question), not real figures. Where the wireframes and this spec disagree, the spec wins.

## 8. Design

- A polished public-interest data product, **not an admin dashboard**: editorial type, a restrained palette, generous spacing and a clear hierarchy.
- Starting palette, as CSS custom properties:

```css
:root {
  --colour-background: #f7f8fa;
  --colour-surface: #ffffff;
  --colour-text: #18212f;
  --colour-muted: #687386;
  --colour-border: #e2e6ec;
  --colour-primary: #176b87;
  --colour-primary-soft: #e6f2f5;
  --colour-positive: #287a55;
  --colour-warning: #a36a18;
  --colour-negative: #ad4848;
}
```

- Use tabular numerals for statistics. Keep KPI figures prominent but always labelled and explained.
- Colour is never the only way information is shown.
- Mobile: a single column, compact navigation, and comparison tables that scroll sideways.

### Charts and tables

- Simple chart types: horizontal bars, stacked bars for modes, comparison tables.
- Charts need clear units, period labels, source attribution and a text summary for screen readers. **No truncated axes.**
- Tables need proper markup, sorting, number formatting and clear marking of missing values.

---

## 9. Accessibility and errors

- **Target WCAG 2.2 AA:** semantic HTML, keyboard navigation, visible focus, labelled controls, enough contrast, reduced motion, text summaries for charts, and accessible tables.
- **Useful states for:** source unavailable, invalid schema, period mismatch, no matching practices, and incomplete coverage. Show partial data with visible qualifications. Never show demo data in place of real data.

---

## 10. AI layer: "Ask the data" (Milestone 4)

### Purpose

People can ask questions in plain English, such as "How does Leeds compare with Bradford for same-day appointments?". The answer explains the relevant figures in plain language, with the source and period.

### The core rule: the AI never produces a number

- The model can only get figures by calling **tools** that read the processed, tested metrics JSON.
- Tools return figures together with their **metric ID, area, period, source and coverage**.
- The answer may quote only figures that tools returned, and must cite the metric and period for each.
- If the data can't answer a question (demand, quality, causes, individual medical advice), the model says so plainly and points to the Methodology page. **It never guesses.**
- No ratings or rankings, and no "better or worse" framing beyond what the metric definitions support.

### Tools (read-only, deterministic, all tested)

| Tool               | Input                         | Returns                                                                             |
| ------------------ | ----------------------------- | ----------------------------------------------------------------------------------- |
| `list_areas`       | none                          | Areas, with the Sub-ICB codes and the periods available                             |
| `get_area_metrics` | area, period, metric IDs      | Values, units, coverage and source for each metric                                  |
| `compare_areas`    | two areas, period, metric IDs | Values side by side, plus absolute and relative differences calculated **in code**  |
| `get_practice`     | ODS code or name search       | The practice record and its metrics                                                 |
| `explain_metric`   | metric ID                     | The definition, formula and limitations, from the same text as the Methodology page |

Tools must be strictly typed (Zod schemas, `strict: true`). They return errors (`is_error`) rather than empty or invented results.

### Implementation

- **SDK:** `@anthropic-ai/sdk`. **Model:** `claude-opus-5-5`, with `thinking: { type: "adaptive" }` and an explicit `output_config.effort` (start at `low` or `medium` for this Q&A and measure).
- **Where the loop runs.** Two options; decide before Milestone 4:
  - **Managed Agents (beta):** Anthropic hosts the agent loop, and the five tools are custom tools your route answers. Less code to own, but it's in beta, bills session runtime on top of tokens, and keeps session history until deleted.
  - **Messages API with the SDK Tool Runner:** `betaZodTool` plus `client.beta.messages.toolRunner(...)`, inside `app/api/ask/route.ts`. You own a small loop. It's simple to host on Vercel, and arguably the stronger showcase, because the whole agent is visible in your own code.
- **Streaming:** stream the answer to the browser so the response starts quickly.
- **Refusals:** check `stop_reason` before reading the content, and enable the server-side fallback (`fallbacks: "default"` with the `server-side-fallback-2026-07-01` beta).
- **Prompt caching:** keep the system prompt and tool definitions stable and byte-identical across requests (no dates or IDs in them), and cache that prefix. Put the user's question after it.
- **Credentials:** the API key lives only in the hosting platform's secret store (for example `ANTHROPIC_API_KEY` in Vercel). It never reaches the browser.
- **Abuse and cost controls:** rate limit per IP, cap the question length, cap the number of tool calls per question, and set a monthly spending limit in the Anthropic Console. If AI is unavailable, the rest of the app works normally.

### Number check (runs on every answer)

After generating an answer, extract every number from it and check each one against the values the tools returned in that conversation, allowing for formatting (rounding, percentages, thousands separators).

- **If any number doesn't match:** don't show the answer. Show a safe fallback ("I couldn't answer that reliably. Here are the figures…") with the tool results rendered directly, and log the case.
- **Show the evidence:** under each answer, list the metrics, area, period and source used, linking to the relevant page.

### Evaluations

- A set of real questions with expected behaviour in `evals/` (start with 30–50):
  - answerable questions with known figures;
  - comparisons;
  - questions the data can't answer (for example "Which practice is best?" or "Why are waits longer in Bradford?");
  - attempts to make it guess or rank.
- **Checks:**
  1. every number matches a tool result (automatic);
  2. the right tools were called;
  3. it declines out-of-scope questions;
  4. it doesn't rank areas or practices;
  5. it cites the period and source.
- Run the evaluations in CI for changes to the prompt, tools or model, and record the pass rate and cost per run. Write up the results on the Methodology page. This is a key part of the showcase.

---

## 11. Testing

Test the data layer first.

- **Parsing:** valid CSV, BOM, quoted fields, empty fields, invalid CSV, ZIP files with several CSVs.
- **Normalisation:** trimming and case of ODS codes, invalid codes, missing values.
- **Matching:** exact matches, unmatched in both directions, duplicates, closed practices.
- **Metrics:** per-1,000 rate, zero and missing denominators, invalid counts, correct aggregation of categories (no double counting).
- **Coverage:** practice and patient-population coverage, and excluded records.
- **Integration:** run the real September 2026 files through the pipeline, and snapshot the key totals against figures in NHS England's published summary tables.
- **End to end:** pages render from processed data, with empty and partial states.
- **AI:** the number checker's unit tests, plus the evaluation suite.

Mark fixtures clearly. They must never be displayed as real statistics.

---

## 12. Milestones

### Milestone 1: Data pipeline (the foundation)

The source registry, acquisition, CSV and ZIP parsing, Zod schemas, normalisation, matching report, metrics, coverage, processed JSON, a manifest, and tests.

Stream the CSVs rather than loading whole files into memory. Record each raw file's size and the pipeline's run time.

**Deliverable:** `pnpm data:build` loads the **real September 2026** files and produces processed JSON plus a validation and matching report. **Don't move on until the schema mapping and matching have been checked against NHS England's published totals.**

### Milestone 2: Leeds and Bradford explorer

The Explore and Compare pages, a sortable practice table, the four metrics, and coverage warnings.

**Deliverable:** a real Leeds compared with Bradford view using genuine NHS records.

### Milestone 3: First public release

The Overview, Practice, Sources and Methodology pages, a responsive design, an accessibility pass, the weekly data-update job, and deployment. A clear "independent, not an NHS service" statement.

**Deliverable:** a public URL and a public GitHub repo with a good README.

### Milestone 4: Ask the data (AI)

Tools, the API route, streaming, the number check, evaluations in CI, and the Methodology write-up.

### Later

ODS and DoS integration and a map; more areas; history and trends; more sources.

---

## 13. Definition of done (first release, Milestones 1–3)

1. Built with Next.js and TypeScript, and deployed to a public URL.
2. The data pipeline runs on its own and is covered by tests.
3. It uses the real September 2026 appointment and registered-patient data.
4. It validates both datasets and publishes the matching report.
5. It joins practices by ODS code and reports unmatched records and coverage.
6. It calculates appointments per 1,000 registered patients.
7. It shows booking-to-appointment intervals and appointment modes.
8. It provides a genuine comparison of Leeds and Bradford using official Sub-ICB relationships.
9. It explains the metrics' limitations, and links every figure to its source and period.
10. It contains no fabricated statistics, and is clearly labelled as independent of the NHS.

**Milestone 4 is done when:** every AI answer passes the number check or falls back safely, the evaluation suite passes in CI, and the Methodology page explains how the AI works and what it can't do.

---

## 14. Instructions for the builder

- Build the application, not another proposal.
- Work milestone by milestone, and keep the app runnable throughout.
- Prioritise a working data pipeline with real sources. Inspect the real files before writing mappings.
- Don't add a database, accounts or extra frameworks.
- Don't invent data to fill empty parts of the interface.
- **At the end of each milestone:**
  - run the tests;
  - show the working app;
  - say what real data is loaded and what's still unavailable;
  - list the assumptions that still need checking.

**The goal is a trustworthy, useful public data product, not a portfolio screenshot.**
