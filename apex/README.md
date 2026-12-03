# APEX residue dashboard: data sources, app export and validation

**Status:** The APEX application is exported to [`f100/f100.sql`](f100/f100.sql): app **100** "Pesticide residue results", a single-file SQL export, parsing schema `ANALYTICS_RO`. It was built on the spare database copy `cropdbscratch` (D-46); `cropdb` stays restricted. Page 1 (Home) is **Page Is Public**. **Not yet run:** the private-window test (no sign-in, no `session` parameter, phone over mobile data) and the comparison of the in-app chart values with the SQL. Do not treat the dashboard as validated until both are done (see [Validation status](#validation-status)).

**Data:** the residue results cover October 2025, May 2026 and June 2026 (107 samples, 133 results). The months are not consecutive. A person has checked only the 8 results above the limit ([data/README.md](../data/README.md#residue-results)).

## Security boundary

Under **D-39** the one-page residue dashboard is public: no sign-in and no authorization scheme on page 1. It shows Ministry residue results only. Do not add the DEMO DATA region (`v_apex_demo_reports`) to the public page. It is the only dashboard (**D-41**); the seven-page officer app (#73) is dropped. **D-31** still applies to the officer-only API routes.

The APEX parsing schema is the read-only account `ANALYTICS_RO`, not `CROPAPP`. `CROPAPP` owns the prototype tables and has write privileges. Issue #67 owns the `analytics_ro` account, officer authorization and its explicit SELECT allow-list. The account and its three view grants were [set up on both databases on 1 December 2026](../db/README.md#run-on-both-databases-1-december-2026-67); officer authorization is not built and not needed for the public page (D-39).

The application still carries APEX's default authentication (Oracle APEX Accounts, `f100/f100.sql` near line 92) and a Login Page (page 9999). Page 1 is set to Page Is Public, so it does not use them. The private-window test is what proves that in practice.

## Data views

Run `00_dashboard_views.sql` as `CROPAPP` after the source tables and residue seed data exist. The views are projections only: they do not update or reinterpret source rows.

| View | Purpose | Important behaviour |
|---|---|---|
| `v_apex_residue_monthly` | Above-limit and not-recommended counts by report month | Counts samples, not detection rows. If a sample has several detections, it contributes once to each matching sample count. Samples with no detection remain in the total and the no-detection count. |
| `v_apex_pesticides_by_crop` | Pesticide/crop pairs by stored detection-row count | Counts stored detection rows and preserves the Ministry's flags. The chart shows only pairs with `detection_count > 1`; a one-row pair is omitted from this chart, not treated as safe or absent from the Ministry records. This is a display filter, not a risk threshold or pesticide-safety ranking. |
| `v_apex_locality_summary` | Sample counts and flags by source locality | Sorts alphabetically only. No rank, map, percentage comparison or claim that locality strings are verified village boundaries. |
| `v_apex_demo_reports` | Optional counts from app scans | Filters to `scans.demo_flag = 'Y'` and returns a `DEMO DATA` label. Not used on the public page. |

`queries/` holds the source versions of the region SQL. `f100/f100.sql` is the copy inside the APEX app and is the one that matters for the deployed page.

## Page 1 (Home) as exported in f100.sql

Regions in display order (sequence numbers from `f100.sql`):

1. **Intro text** (10), static HTML under the title "Pesticide residue test results": "Reports for October 2025, May 2026 and June 2026." "Results are for the samples tested only." "Built by a student team from Pesticides Regulatory Office reports. Not an official Ministry page."
2. **Monthly chart note** (20): "One sample can count in both. The number of samples differs each month."
3. **Samples flagged in each report** (30): horizontal bar chart over `v_apex_residue_monthly` (`queries/01`). Category label `MONTH_WITH_COUNT`; series "Above the legal limit" (`ABOVE_LIMIT_SAMPLES`) and "Pesticide not recommended for the crop" (`NOT_RECOMMENDED_SAMPLES`). Legend on, values shown, tooltips on.
4. **Pesticide and crop pairs** (40): horizontal bar chart over `v_apex_pesticides_by_crop` with `WHERE detection_count > 1` (`queries/02`). Label `CROP_PESTICIDE`, value `DETECTION_COUNT`, series "Detections", values shown. Note: "Found more than once. This does not show which pesticide is more dangerous."
5. **Locality (as written in the reports)** (50): classic report over `v_apex_locality_summary`, ordered by `locality_label` (`queries/03`). Header: "Listed A to Z. Do not compare localities." CSV and PRN download are off. No map.
6. **Footer note** (60): "The months are not consecutive. A person has checked only the 8 results above the limit."

Also in `f100.sql`: a region titled "Pesticide residue results" at the top position (`REGION_POSITION_01`) with no source of its own. It is not in the list above. Check it in App Builder and remove it if it is not wanted before the private-window test.

Not confirmed from `f100.sql`: whether the sign-in/out and user-name navigation entries and the side menu were removed, as the build note asked. Check this in App Builder.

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
- The SQL views and parity queries ran on `cropdbscratch` and `cropdb` on 1 December 2026 with no differences ([results](../db/README.md#run-on-both-databases-1-december-2026-67)).
- `ANALYTICS_RO` can read the three Ministry views and holds nothing else (1 December, as recorded in db/README.md).
- App 100 exists in the `ANALYTICS_RO` workspace on `cropdbscratch` and is exported to `f100/f100.sql`.

**Not run:**
- **Private-window test.** Open the public link with `?session=...` removed in a private window, on a phone over mobile data. It must load with no sign-in and show no DEMO DATA region. If it asks for sign-in or errors, stop; add no database grants.
- **In-app chart vs SQL comparison.** Compare the chart and table values in the running app with the SQL. Expected monthly values (samples / above limit / not recommended): Oct 2025 29 / 1 / 4; May 2026 34 / 1 / 14; Jun 2026 44 / 6 / 20. Pesticide chart: 9 bars, top "Coriander, Linuron" = 5. Locality table: 51 rows, A to Z.
- **Spare privacy check after the app build.** The 1 December note asks for `db/check_roles.sql` and the privacy check to be run again once the dashboard app exists, before its link is shared.
- Chart labels, legend and tooltip settings were not checked on screen.

The checked-in `db/check_residue.sql` remains the authoritative expected sample-level baseline.
