# Data notes: September 2026 files

What the real NHS England files look like, recorded on 20 December 2026 before writing the pipeline (Milestone 1, step 1). Every figure below was counted from the files themselves; none are estimates.

The raw files live in `data/raw/2026-09/` (gitignored).

## Sources

### Appointments in General Practice, September 2026

- Page: https://digital.nhs.uk/data-and-information/publications/statistical/appointments-in-general-practice/september-2026
- Published 29 October 2026 (date taken from the pre-release access list file name).
- **File used:** `Practice_Level_Crosstab_Sep_26.zip`
  - URL: https://files.digital.nhs.uk/A7/0C6C4E/Practice_Level_Crosstab_Sep_26.zip
  - 20.4 MB zipped. SHA-256 `0fd518e6…5c8b`.
  - The file URLs contain a random-looking path (`/A7/0C6C4E/`), so the pipeline must find links on the publication page rather than build URLs from a pattern.

The zip contains:

| File                                                   |     Size |    Rows | Notes                                   |
| ------------------------------------------------------ | -------: | ------: | --------------------------------------- |
| `Practice_Level_Crosstab_Midlands_North_Sep_26.csv`    |  99.9 MB | 526,222 | September, part 1                       |
| `Practice_Level_Crosstab_London_East_South_Sep_26.csv` |  97.7 MB | 530,555 | September, part 2                       |
| `Practice_Level_Crosstab_Aug_26.csv`                   | 185.1 MB | 990,223 | Previous month, reissued                |
| `Practice_Level_Crosstab_Jul_26.csv`                   | 195.0 MB |       — | Two months back, reissued               |
| `Mapping.csv`                                          |   1.1 MB |   6,161 | Practice → PCN, Sub-ICB, ICB and region |

That's about 580 MB unzipped. **September is split by region across two files**, while earlier months come as one file each. The pipeline should select files by the month in their rows, not by file name.

**Also downloaded, for checks:**

- `National_Overview.csv` (6.2 MB): national totals for each month from April 2024.
- `PCN_GRANULAR.csv` (62.4 MB): not needed yet.

### Patients Registered at a GP Practice, 1 September 2026

- Page: https://digital.nhs.uk/data-and-information/publications/statistical/patients-registered-at-a-gp-practice/september-2026
- **Files used:**
  - `gp-reg-pat-prac-all.zip` (73 KB zipped, 461 KB unzipped): one row per practice with total patients.
  - `gp-reg-pat-prac-map.zip` (129 KB zipped, 1.5 MB unzipped): practice names, postcodes, PCN, Sub-ICB and ICB.
- The extract date is `2026-09-01` in one file and `01Sep2026` in the other, so dates need parsing in more than one format.

## Columns

**Appointments, practice level, one row per combination:**

```
APPOINTMENT_MONTH_START_DATE, GP_CODE, GP_NAME, SUPPLIER, PCN_CODE, PCN_NAME,
SUB_ICB_LOCATION_CODE, SUB_ICB_LOCATION_NAME, HCP_TYPE, APPT_MODE,
NATIONAL_CATEGORY, TIME_BETWEEN_BOOK_AND_APPT, COUNT_OF_APPOINTMENTS, APPT_STATUS
```

- The date format is `01SEP2026`.
- There are no blank cells, and every count is a whole number.
- Every row is one month, so the data is **monthly, not daily**, at practice level.

**Registered patients (`-all`):**

```
PUBLICATION, EXTRACT_DATE, TYPE, SUB_ICB_LOCATION_CODE, ONS_SUB_ICB_LOCATION_CODE,
CODE, POSTCODE, SEX, AGE, NUMBER_OF_PATIENTS
```

Every row is `TYPE=GP, SEX=ALL, AGE=ALL`. The pipeline should still check this and fail if it changes.

## Category values (September 2026, England)

Shares are of all 34,134,084 appointments.

**Appointment mode (`APPT_MODE`)**

| Mode                    | Share |
| ----------------------- | ----: |
| Face-to-Face            | 59.9% |
| Telephone               | 24.0% |
| Video Conference/Online | 12.4% |
| Unknown                 |  2.5% |
| Home Visit              |  1.2% |

**Time from booking to appointment (`TIME_BETWEEN_BOOK_AND_APPT`)**

| Interval             | Share |
| -------------------- | ----: |
| Same Day             | 45.0% |
| 1 Day                |  7.3% |
| 2 to 7 Days          | 16.4% |
| `8  to 14 Days`      | 12.0% |
| `15  to 21 Days`     |  7.5% |
| `22  to 28 Days`     |  5.4% |
| More than 28 Days    |  6.3% |
| Unknown / Data Issue |  0.1% |

Some labels contain **double spaces**, for example `"8  to 14 Days"`. Normalise the labels against a fixed list, and fail on any label not in that list.

**Appointment status (`APPT_STATUS`)**

| Status               | Share |
| -------------------- | ----: |
| Attended             | 89.4% |
| Unknown              |  6.4% |
| DNA (did not attend) |  4.2% |

**Other columns**

- **`HCP_TYPE`:** GP 45.2%, Other Practice staff 52.3%, Unknown 2.5%. More than half of appointments are not with a GP, which matters for how the site words things.
- **`NATIONAL_CATEGORY`:** 19 values. "Inconsistent Mapping" (11.8%) and "Unmapped" (1.5%) are recording artefacts, not services.
- **`SUPPLIER`:** 9 values (mainly EMIS and TPP).

## Validation results

- **Total check:** practice-level September adds up to **34,134,084**, exactly the September 2026 total in `National_Overview.csv`. This makes a good automated check for the pipeline.
- **Matching on ODS code (England):** 6,100 practices are in both files.
  - 0 practices are in the appointments file only.
  - 28 practices are in the registered-patients file only, for example `B81645` and `C84720`.
  - 0 practices have a different Sub-ICB in each file.
  - 0 practices have zero patients.
- **Volume:** 1,056,777 September rows. A plain streaming read takes about 3 seconds.

## Leeds and Bradford

The Sub-ICB names in both files are just `NHS West Yorkshire ICB - <code>`, with no place name. The codes were confirmed from practice postcodes:

| Code  | Area                         | Practices | Postcode areas    | Registered patients | Appointments |
| ----- | ---------------------------- | --------: | ----------------- | ------------------: | -----------: |
| `15F` | Leeds                        |        84 | LS 80, WF 3, BD 1 |             926,264 |      479,391 |
| `36J` | Bradford District and Craven |        55 | BD 51, LS 4       |             661,514 |      494,344 |

The other West Yorkshire Sub-ICBs are `02T`, `03R` and `X2C4Y`.

The site needs a hand-maintained lookup from Sub-ICB code to display name, because the files don't carry place names.

**Coverage:** in both areas, every registered practice has appointment data and every practice matches (100% of practices and of patients).

### First look at the figures (not for publication yet)

| Measure                                    | Leeds | Bradford D&C | England |
| ------------------------------------------ | ----: | -----------: | ------: |
| Appointments per 1,000 registered patients |   518 |          747 |     541 |
| Same day                                   | 44.4% |        49.2% |   45.0% |
| Face to face                               | 63.1% |        56.7% |   59.9% |
| Video or online                            | 14.7% |        22.5% |   12.4% |

England's per-1,000 figure is 34,134,084 ÷ 63,119,653 × 1,000.

**Leeds varies widely between practices.** The lowest rates are 196 and 202 per 1,000, at two large practices (38,133 and 22,083 patients). The highest is 1,001. In Bradford the range is 421 to 1,106.

The lowest, B86110, is **Leeds Student Medical Practice**. A student list in September includes many people who have registered but not yet arrived, or who have left. So a very low figure can come from the denominator (who is on the list) as well as from recording, and neither means poor access. The spec already says not to rank practices. These outliers suggest also showing the **spread** across practices, not just the area total, and adding a methodology note explaining what a very low figure can mean.

## Decisions for the pipeline

1. **What counts as an appointment:** include every `APPT_STATUS` (Attended, DNA and Unknown), the same as NHS England's headline total. Show attendance status as a breakdown, not as a filter.
2. **Which patient snapshot to use:** pair each appointment month with the registered-patient snapshot from the 1st of the same month (here, September appointments with the 1 September patient list).
3. **Finding files:** read the links from the publication page, with no hard-coded file paths. Choose files by name pattern, then check the month in the rows.
4. **Labels:** normalise the interval labels (collapse double spaces) and fail on any category not in the known list.
5. **Revisions:** each zip reissues the previous two months, so August and July may differ from earlier releases. For now, take each month from its own release and record which release it came from. Decide later whether to track revisions.
6. **Automated checks:**
   - the practice-level total equals `National_Overview.csv` for the month;
   - the patient file has only `GP/ALL/ALL` rows;
   - every Sub-ICB the site uses exists in the data.
7. **Size:** about 20 MB to download and about 200 MB of September CSV to stream. This is comfortable for GitHub Actions.

## Comparability flags (added after the first build)

The pipeline flags practices whose rate isn't comparable (`pipeline/comparability.ts`). Flagged practices stay in area totals, so totals still match NHS England's, but are left out of the spread of practice rates.

- **Student lists**, kept by hand because the files have no list-type field:
  - `B86110` Leeds Student Medical Practice (196 per 1,000)
  - `B83051` Bradford Student Health Service (726 per 1,000)

  Both are flagged because of the type of list, not their figures. Bradford's is close to its area median. Each build fails if a listed practice disappears, or if a practice whose name contains "student" or "university" isn't on the list.

- **Small lists**, under 1,000 patients: none in either area in September 2026. The smallest has 2,272.
- **Not yet decided:**
  - `Y02002` One Medicare LLP – The Light (LS1, 202 per 1,000) is a city-centre practice with a low rate, but nothing in the data says what kind of list it has, so it isn't flagged.
  - Practices serving specific groups (for example people experiencing homelessness) aren't flagged either. Each needs evidence before it's added.

**September 2026 with the flags applied:**

|                               |      Leeds | Bradford District and Craven |
| ----------------------------- | ---------: | ---------------------------: |
| Comparable practices          |         83 |                           54 |
| Lowest                        |        202 |                          421 |
| Middle half                   | 426 to 631 |                   649 to 904 |
| Median                        |        530 |                          745 |
| Highest                       |      1,001 |                        1,106 |
| Above the other area's median |   12 of 83 |                     49 of 54 |

## West Yorkshire (added December 2026)

The site now covers all five Sub-ICB locations in NHS West Yorkshire ICB. The source files name them only as "NHS West Yorkshire ICB - <code>", so each code was confirmed from its practices' postcodes in the October 2026 mapping file:

| Code  | Area                         | Practices | Postcode areas                |
| ----- | ---------------------------- | --------- | ----------------------------- |
| 15F   | Leeds                        | 84        | LS                            |
| 36J   | Bradford District and Craven | 55        | BD (and Craven)               |
| 02T   | Calderdale                   | 19        | HX 14, HD 4, OL 1 (Todmorden) |
| X2C4Y | Kirklees                     | 65        | HD 37, WF 25 (Dewsbury), BD 3 |
| 03R   | Wakefield                    | 34        | WF 33, LS 1                   |

All 13 months from October 2025 build with every check passing. Kirklees shows 64 of 65 practices with appointment data each month.

Decisions:

- **University Health Centre (B85062)** in Kirklees was added to the student-practice list. The build's check caught its name. Its postcode, HD1 3AL, is on the University of Huddersfield campus. This needs a human check, as with the other two.
- **Locala Kirklees SAS (Y00081)** is a Special Allocation Scheme service with 1 registered patient. It's already flagged as not comparable by the small-list rule.
- **Search** treats LS, BD, HX, HD and WF as covered postcode areas. OL is left out because most of it is Greater Manchester; the one Todmorden practice is still found by name or district.
- **Comparisons** are built for every pair of areas, so the Compare page can show any two.

## Background map (added December 2026)

The homepage has a faint map of the region: each area's outline and a dot for every practice. `pnpm data:map`, run after `pnpm data:build`, writes `data/processed/map.json` for the latest month.

- **Practice locations** come from Ordnance Survey's [Code-Point Open](https://www.ordnancesurvey.co.uk/products/code-point-open) (Open Government Licence). It gives one point per postcode, so a dot is the centre of the practice's postcode, not the building. The 14 MB download is checked against the MD5 that OS publishes and kept in `data/raw/map/`. All 257 practices in October 2026 were found. The step stops if a practice's postcode is missing.
- **Area outlines** are the ONS "Sub Integrated Care Board Locations (April 2026) Boundaries EN BSC" (super generalised, 200 m), fetched from the ONS ArcGIS service on the British National Grid. The five codes match the ones the site uses.
- Both sources use the British National Grid, so the map needs no projection: eastings and northings are scaled to kilometres.
- Every dot looks the same. The map shows where practices are, not how they compare.
