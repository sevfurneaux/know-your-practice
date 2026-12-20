# Test fixtures

**These are made-up test files, not real NHS data.** Every practice is called
"FIXTURE PRACTICE …" and uses invented ODS codes. They exist only to test the
pipeline and must never be displayed as statistics.

- `appointments/FIXTURE_Practice_Level_Crosstab_Sep_26.zip`: two September
  files (one with a UTF-8 byte order mark, a quoted field with a comma, a
  lower-case ODS code and a double-spaced interval label), a reissued August
  file that must be skipped, and a `Mapping.csv` that must be ignored.
- `appointments/FIXTURE_National_Overview.csv`: national totals, September = 205.
- `patients/`: registered-patient totals (one practice with zero patients, one
  with no appointment data) and the practice mapping file.
