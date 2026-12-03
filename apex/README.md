# APEX residue dashboard: data sources, app export and validation

**Status:** The APEX application is exported to [`f100/f100.sql`](f100/f100.sql): app **100** "Pesticide residue results", a single-file SQL export, parsing schema `ANALYTICS_RO`. It was built on the spare database copy `cropdbscratch` (D-46); `cropdb` stays restricted. Page 1 (Home) is **Page Is Public**.

**Issue #181 (visual refinement):** `f100/f100.sql` has been **edited in the export** to the #181 design described below. It has **NOT yet been imported into APEX**, so the app in the workspace still shows the #21 build until it is imported and checked (see [Import the #181 export](#import-the-181-export)). **Not run:** the parity checks of the #181 SQL against the running app, the private-window test (no sign-in, no `session` parameter, phone over mobile data), the keyboard, touch and responsive checks, and the #67 security sign-off. Do not treat the dashboard as validated until these are done (see [Validation status](#validation-status)).

**Data:** the residue results cover October 2025, May 2026 and June 2026 (107 samples, 133 results). The months are not consecutive. A person has checked only the 8 results above the limit ([data/README.md](../data/README.md#residue-results)).

## Security boundary

Under **D-39** the one-page residue dashboard is public: no sign-in and no authorization scheme on page 1. It shows Ministry residue results only. Do not add the DEMO DATA region (`v_apex_demo_reports`) to the public page. It is the only dashboard (**D-41**); the seven-page officer app (#73) is dropped. **D-31** still applies to the officer-only API routes. Issue #181 keeps this scope: still one public page, no demo data, no login.

The APEX parsing schema is the read-only account `ANALYTICS_RO`, not `CROPAPP`. `CROPAPP` owns the prototype tables and has write privileges. Issue #67 owns the `analytics_ro` account, officer authorization and its explicit SELECT allow-list. The account and its three view grants were [set up on both databases on 1 December 2026](../db/README.md#run-on-both-databases-1-december-2026-67); officer authorization is not built and not needed for the public page (D-39). The #67 security sign-off has **not** been given.

The application still carries APEX's default authentication (Oracle APEX Accounts, `f100/f100.sql` near line 92) and a Login Page (page 9999). Page 1 is set to Page Is Public, so it does not use them. The private-window test is what proves that in practice.

## Data views

Run `00_dashboard_views.sql` as `CROPAPP` after the source tables and residue seed data exist. The views are projections only: they do not update or reinterpret source rows. #181 does not change the views.

| View | Purpose | Important behaviour |
|---|---|---|
| `v_apex_residue_monthly` | Above-limit and not-recommended counts by report month | Counts samples, not detection rows. If a sample has several detections, it contributes once to each matching sample count. Samples with no detection remain in the total and the no-detection count. It has a report month, so the period filter applies to it. |
| `v_apex_pesticides_by_crop` | Pesticide/crop pairs by stored detection-row count | Counts stored detection rows and preserves the Ministry's flags. It has **no report month**, so its figures always cover all periods. Used for the pesticide chart, its detail table and the Detection records figure. This is detection frequency, not a risk threshold or a pesticide-safety ranking. |
| `v_apex_locality_summary` | Sample counts and flags by source locality | Sorts alphabetically only. No rank, map, percentage comparison or claim that locality strings are verified village boundaries. |
| `v_apex_demo_reports` | Optional counts from app scans | Filters to `scans.demo_flag = 'Y'` and returns a `DEMO DATA` label. Not used on the public page. |

`queries/` holds the source versions of the region SQL. `f100/f100.sql` is the copy inside the APEX app and is the one that matters for the deployed page.

## Page 1 (Home) as exported in f100.sql

Layout is a grid of 12 columns. Regions in display order (sequence numbers from `f100.sql`):

| Seq | Region | Width | Purpose and configuration |
|---|---|---|---|
| 10 | **Pesticide residue test results** (intro, static HTML) | full | Says the results are for the samples tested only, that a student team built the page from the Pesticides Regulatory Office reports, and that it is not an official Ministry page. |
| 20 | **Key figures** (KPI row, report of 4 tiles) | full | The **Reporting period** select list (`P1_PERIOD`) sits above this row. Header: samples and detection records are different counts, and detection records always cover all periods. See [KPI row](#kpi-row). |
| 30 | **Samples flagged in each report** (grouped bar chart) | 7 | Vertical grouped bars over `v_apex_residue_monthly` (`queries/01`). Two separate series, not stacked: "Above the legal limit" (`ABOVE_LIMIT_SAMPLES`) and "Pesticide not recommended for the crop" (`NOT_RECOMMENDED_SAMPLES`). Category label `MONTH_WITH_COUNT` shows the month and its sample count, e.g. "Oct 2025 (29 tested)". Stack off. Value labels on, legend on, tooltips on. Axis titles "Reporting period (samples tested)" and "Samples". No line series: the periods are not consecutive and are not shown as a trend. Header: each bar counts samples, one sample can be in both, the periods are not consecutive, and the exact values are in the table below. Respects `P1_PERIOD`. |
| 40 | **Pesticide and crop pairs** (horizontal bar chart) | 5 | Horizontal bars over `v_apex_pesticides_by_crop`, the **12 most often recorded** crop and pesticide pairs by detection count (`FETCH FIRST 12`). One series "Detection records" (`DETECTION_COUNT`); label `CROP_PESTICIDE`. Value labels on. Header: detection frequency, not a safety ranking. Not filtered by period. See the [known mismatch](#known-mismatch-queries02-and-f100) for the single-row filter. |
| 50 | **Samples in each report** (table) | 7 | Accessible table behind the monthly chart. Columns: Reporting period, Samples tested, Above the legal limit, Pesticide not recommended for the crop, No pesticide found. Right-aligned numbers. Header: one sample can be counted in both flag columns, so they do not add up. Respects `P1_PERIOD`. |
| 60 | **Pesticide and crop detail** (table) | 5 | Accessible table behind the pesticide chart, top 12 pairs, all periods. Columns: Crop, Pesticide, Detection records, Samples, Above the legal limit, Not recommended for the crop. Header: detection frequency, not a safety ranking. |
| 70 | **Locality (as written in the reports)** (table) | 7 | Over `v_apex_locality_summary`, ordered by `locality_label` (`queries/03`). Columns: Locality, Samples tested, No pesticide found, Above the legal limit, Pesticide not recommended for the crop. Header: counts depend on how many samples were available; listed A to Z; do not compare localities; names are as written in the reports, not verified village boundaries. CSV and PRN download are off. No map. |
| 80 | **About this data** (static panel) | 5 | Data notes, not a gauge. Reporting periods and that they are not consecutive; source and the latest included report (June 2026); definitions of a sample and a detection record; the manual check (only the 8 above-limit results have been checked, which is review coverage, not a confidence score); caveats (samples only, sample counts differ by period, the two flags are separate and can overlap, locality names as written). |
| 90 | **Footer note** (static) | full | Source line: Pesticides Regulatory Office residue test reports, built by a student team, not an official Ministry page. |

Rows: 10 and 20 full width; 30 (7) beside 40 (5); 50 (7) beside 60 (5); 70 (7) beside 80 (5); then 90. The two lower rows are the monthly table with the pesticide detail, and the locality table with the transparency panel.

### KPI row

Four tiles from the `Key figures` region. Each tile has a label and a one-line definition.

| Tile | Follows `P1_PERIOD`? | Definition shown |
|---|---|---|
| Samples analysed | Yes | Crop samples tested in the selected period. |
| Detection records | **No, always all periods** | Pesticides found, all periods. One sample can have several. |
| Samples above the legal limit | Yes | Samples with at least one result above the legal limit. |
| Reporting periods | Yes | Report months included. They are not consecutive. With one period selected it shows 1. |

Samples and detection records are shown as separate tiles. No percentage is shown.

### Filter behaviour

`P1_PERIOD` ("Reporting period", default `ALL`, values from `queries/07`) changes only:

- the three filtered KPI tiles (samples analysed, samples above the legal limit, reporting periods),
- the monthly chart (30),
- the monthly table (50).

The detection-record tile, the pesticide chart (40), its table (60), the locality table (70) and the About panel (80) always show all periods. The detection-record figure cannot be filtered by period because `v_apex_pesticides_by_crop` has no report month.


### Other notes from the export

- `queries/05_kpi_summary.sql` also returns `not_recommended_samples`. The Key figures region in `f100.sql` does not show that tile, so its SQL is a subset of `queries/05`.
- The intro region (10) carries its own text; the older note that an empty top region exists no longer applies.
- The P1_PERIOD select list is an item inside the Key figures region, so it is shown above that row.

Not confirmed from `f100.sql`: whether the sign-in/out and user-name navigation entries and the side menu were removed, as the build note asked. Check this in App Builder. Theme, colours and navigation are APEX template settings, not in the SQL, and were not reviewed for #181.

## Import the #181 export

1. Take a fresh export of the current app 100 first (see [Re-export](#re-export)), so the #21 build can be restored.
2. In the APEX workspace for `ANALYTICS_RO`, import `apex/f100/f100.sql` over app 100 (App Builder > Import; the menu varies by APEX version). Confirm the app ID is 100 and the parsing schema is `ANALYTICS_RO` before overwriting.
3. Resolve the [known mismatch](#known-mismatch-queries02-and-f100) and the Login Page and navigation checks above.
4. Run the checks in [Validation status](#validation-status), then re-export.

## Re-export

Re-export after any change in App Builder or the SQL, then commit the result to `apex/f100/`.

- **App Builder:** open app 100 > Export/Import > Export. Choose SQL, with Original IDs on and the export date skipped. Save it as `apex/f100/f100.sql`. Menu labels vary by APEX version.
- **SQLcl** (signed in as `ADMIN` on `cropdbscratch`): `apex export -applicationid 100 -split -skipExportDate -expOriginalIds`. Note: `-split` writes several files into a folder, while the committed copy is one file. Do not commit both forms side by side. To keep one file, drop `-split` and name the output file (check `help apex export` in your SQLcl version; not tried in this repo).
- **Before committing**, search `apex/f100/` for user names, e-mail addresses, passwords, host names and IP addresses. The APEX Login Page (page 9999) has password item definitions; that is standard APEX code, not a credential.

## Build steps (as done on the spare copy)

1. On `cropdbscratch`, run `00_dashboard_views.sql` as `CROPAPP`, then `check_dashboard_views.sql` as `CROPAPP`. Every parity query must return **no rows**. Separately run `db/check_residue.sql`; its expected sample-level counts are the source baseline.
2. In the APEX workspace mapped to `ANALYTICS_RO` (workspace administrator under a different user name), create the app, the public home page and the regions above.
3. Export as in [Re-export](#re-export).

## Validation status

**Done (not about the app):**
- The SQL views and parity queries ran on `cropdbscratch` and `cropdb` on 1 December 2026 with no differences ([results](../db/README.md#run-on-both-databases-1-december-2026-67)). #181 did not change the views, and the parity check was not re-run for the #181 queries.
- `ANALYTICS_RO` can read the three Ministry views and holds nothing else (1 December, as recorded in db/README.md).
- App 100 exists in the `ANALYTICS_RO` workspace on `cropdbscratch` and is exported to `f100/f100.sql`. The #181 edits are in that export only.

**Not run (for #181 and earlier):**
- **Import of the #181 export into APEX.** Not done. The running app is still the #21 build.
- **Private-window test.** Open the public link with `?session=...` removed in a private window, on a phone over mobile data. It must load with no sign-in and show no DEMO DATA region. If it asks for sign-in or errors, stop; add no database grants.
- **In-app chart vs SQL comparison.** Compare the chart and table values in the running app with the SQL. Values recorded for #21 (samples / above limit / not recommended): Oct 2025 29 / 1 / 4; May 2026 34 / 1 / 14; Jun 2026 44 / 6 / 20. Pesticide chart, #21 check: top pair "Coriander, Linuron" = 5 (the #181 chart shows the top 12, so that check must be redone). Locality table, #21 check: 51 rows, A to Z. Recheck all of these after import.
- **Keyboard, touch and responsive checks.** Keyboard-only use of the period select and tables, touch use of the charts without hover, and layout at phone, tablet and desktop widths. Not run.
- **#67 security sign-off.** Not given. The public link must not be shared until it is.
- **Spare privacy check after the app build.** The 1 December note asks for `db/check_roles.sql` and the privacy check to be run again once the dashboard app exists, before its link is shared.
- Chart labels, legend, tooltip settings and the KPI tiles were not checked on screen.

The checked-in `db/check_residue.sql` remains the authoritative expected sample-level baseline.
