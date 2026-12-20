# Access Atlas

An independent guide to NHS GP appointment activity, starting with Leeds and Bradford, built from published NHS England data.

> **Not an NHS service.** Access Atlas is an independent project and is not affiliated with or endorsed by the NHS.

**Status:** early work in progress. No figures are published yet. See [SPEC.md](SPEC.md) for the full specification and milestones.

## Principles

- Real public data only, never synthetic figures shown as statistics.
- Every figure traceable to its source file and reporting period.
- Separate, clearly defined measures. No overall "quality" score or ranking.
- Open about coverage, gaps and limitations.

## How it works

1. **Data pipeline** (`pipeline/`, run with `pnpm data:build`): downloads NHS England's published files, validates them, matches practices by ODS code, calculates the metrics, and writes versioned JSON to `data/processed/`.
2. **Website** (`app/`): a Next.js site that reads only the processed JSON. Pages never parse raw files or calculate figures.

## Getting started

Requires Node 22 or later and pnpm.

```bash
pnpm install
pnpm dev          # http://localhost:3000
```

| Command           | What it does                                       |
| ----------------- | -------------------------------------------------- |
| `pnpm dev`        | Run the site locally                               |
| `pnpm data:build` | Run the data pipeline (not built yet: Milestone 1) |
| `pnpm test`       | Run the tests (Vitest)                             |
| `pnpm typecheck`  | Type-check with TypeScript                         |
| `pnpm lint`       | Lint with ESLint                                   |
| `pnpm format`     | Format with Prettier                               |
| `pnpm check`      | Type-check, lint, format check and tests together  |

## Project structure

```
app/              Next.js pages
lib/              Shared code for the site (data access, formatting)
pipeline/         The data pipeline (runs on its own, outside Next.js)
data/raw/         Downloaded NHS files (not committed)
data/processed/   Processed JSON used by the site (committed)
data/fixtures/    Small test files, clearly marked as fixtures
tests/            Unit tests
evals/            AI evaluation cases (Milestone 4)
```

## Data sources

- [Appointments in General Practice](https://digital.nhs.uk/data-and-information/publications/statistical/appointments-in-general-practice), NHS England
- [Patients Registered at a GP Practice](https://digital.nhs.uk/data-and-information/publications/statistical/patients-registered-at-a-gp-practice), NHS England

Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).
