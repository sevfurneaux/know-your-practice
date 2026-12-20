# Access Atlas

An independent guide to NHS GP appointment activity, starting with Leeds and Bradford, built from published NHS England data.

> **Not an NHS service.** Access Atlas is an independent project and is not affiliated with or endorsed by the NHS.

## Status

Work in progress. The site runs locally but isn't deployed yet.

- **Done:** the data pipeline (Milestone 1). It loads NHS England's September 2026 files, validates every row, and matches NHS England's published national total exactly (34,134,084 appointments). See [docs/data-notes.md](docs/data-notes.md) for what the data looks like and the decisions it led to.
- **Done:** the Leeds and Bradford pages (Milestone 2), with 13 months of data from October 2025 to October 2026. The Compare page counts how many months each pattern held, rather than relying on one month.
- **Done:** the overview, practice, sources and methodology pages. Every practice has a page with its 13-month history, shown within its area's range.
- **Next:** deployment and the scheduled monthly data update.

See [SPEC.md](SPEC.md) for the full specification and milestones.

## Principles

- Real public data only, never synthetic figures shown as statistics.
- Every figure traceable to its source file and reporting period.
- Separate, clearly defined measures. No overall "quality" score or ranking.
- Practices whose figures aren't comparable, such as student practices, are flagged with a reason, not hidden.
- Open about coverage, gaps and limitations.

## How it works

1. **Data pipeline** (`pipeline/`, run with `pnpm data:build`): downloads NHS England's published files, validates them, matches practices by ODS code, calculates the metrics, and writes versioned JSON to `data/processed/`. It writes nothing unless every check passes, including a match with NHS England's national total.
2. **Website** (`app/`): a Next.js site that reads only the processed JSON. Pages never parse raw files or calculate figures.

## Getting started

Requires Node 22 or later and pnpm.

```bash
pnpm install
pnpm dev          # http://localhost:3000
```

| Command           | What it does                                                                           |
| ----------------- | -------------------------------------------------------------------------------------- |
| `pnpm dev`        | Run the site locally                                                                   |
| `pnpm data:build` | Download the NHS files and rebuild `data/processed/` (`--period 2026-09`, `--refresh`) |
| `pnpm test`       | Run the tests (Vitest)                                                                 |
| `pnpm typecheck`  | Type-check with TypeScript                                                             |
| `pnpm lint`       | Lint with ESLint                                                                       |
| `pnpm format`     | Format with Prettier                                                                   |
| `pnpm check`      | Type-check, lint, format check and tests together                                      |

## Project structure

```
app/              Next.js pages
lib/              Shared code for the site (data access, formatting)
pipeline/         The data pipeline (runs on its own, outside Next.js)
data/raw/         Downloaded NHS files (not committed)
data/processed/   Processed JSON used by the site (committed)
data/fixtures/    Small test files, clearly marked as fixtures
docs/             Notes on the real data files
tests/            Unit tests
evals/            AI evaluation cases (Milestone 4)
```

## Data sources

- [Appointments in General Practice](https://digital.nhs.uk/data-and-information/publications/statistical/appointments-in-general-practice), NHS England
- [Patients Registered at a GP Practice](https://digital.nhs.uk/data-and-information/publications/statistical/patients-registered-at-a-gp-practice), NHS England

Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).
