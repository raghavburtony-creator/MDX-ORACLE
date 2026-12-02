# APEX residue dashboard: data sources and build handover

**Status:** query/view assets for the first residue-monitoring page are committed. A live APEX application export is **not** present yet. The application must be created and exported from the APEX workspace in `cropdb`; no workspace credentials or APEX session were available in this repository task, so no export or private-window test is claimed.

**Data:** the residue results cover October 2025, May 2026 and June 2026 (107 samples, 133 results). The months are not consecutive. A person has checked only the 8 results above the limit ([data/README.md](../data/README.md#residue-results)).

## Security boundary

Under **D-39** the one-page residue dashboard is public: no sign-in and no authorization scheme. It shows Ministry residue results only. Do not add the DEMO DATA region (`v_apex_demo_reports`) to the public page. It is the only dashboard (**D-41**); the seven-page officer app (#73) is dropped. **D-31** still applies to the officer-only API routes.

The APEX parsing schema must be a read-only account, not `CROPAPP`. `CROPAPP` owns the prototype tables and has write privileges. Issue #67 owns the `analytics_ro` account, officer authorization and its explicit SELECT allow-list. Before importing/deploying this application, add the three Ministry `v_apex_*` views (monthly, pesticides by crop, locality) from this folder to #67's allow-list and use `analytics_ro` as the APEX parsing schema. The account and its three view grants were [set up on both databases on 1 December 2026](../db/README.md#run-on-both-databases-1-december-2026-67); officer authorization is not built and not needed for the public page (D-39). The app can be made public once it is built on `analytics_ro`.

## Data views

Run `00_dashboard_views.sql` as `CROPAPP` after the source tables and residue seed data exist. The views are projections only: they do not update or reinterpret source rows.

| View | Purpose | Important behaviour |
|---|---|---|
| `v_apex_residue_monthly` | Above-limit and not-recommended counts by report month | Counts samples, not detection rows. If a sample has several detections, it contributes once to each matching sample count. Samples with no detection remain in the total and the no-detection count. |
| `v_apex_pesticides_by_crop` | Pesticide/crop pairs by stored detection-row count | Counts stored detection rows and preserves the Ministry's flags. The chart shows only pairs with `detection_count > 1`; a one-row pair is omitted from this chart, not treated as safe or absent from the Ministry records. This is a display filter, not a risk threshold or pesticide-safety ranking. |
| `v_apex_locality_summary` | Sample counts and flags by source locality | Sorts alphabetically only. No rank, map, percentage comparison or claim that locality strings are verified village boundaries. |
| `v_apex_demo_reports` | Optional counts from app scans | Filters to `scans.demo_flag = 'Y'` and returns a `DEMO DATA` label. Keep this region separate from Ministry residue figures. |

The exact APEX region SQL is in `queries/`. Configure the first page with:
1. A chart region over `queries/01_monthly_residue_chart.sql` with `MONTH_WITH_COUNT` as the category label, one series for `ABOVE_LIMIT_SAMPLES` and one for `NOT_RECOMMENDED_SAMPLES`. Show `SAMPLE_COUNT` in the tooltip or a nearby note.
2. A bar chart over `queries/02_pesticides_by_crop_chart.sql`, using `CROP_PESTICIDE` as the category label and `DETECTION_COUNT` as the value. Add a visible note: “This chart shows pairs with more than one stored detection row. Single-row pairs are omitted from this chart; that does not mean they are safe or absent from the Ministry records.”
3. A report/table over `queries/03_locality_summary.sql`. Keep the alphabetical order; do not add a ranking, choropleth or village comparison.
4. The demo-reports region (`queries/04_demo_reports.sql`) is not part of the public page (D-39).

## Setup and export

**Hosting target:** create the live APEX application on the primary `cropdb` database, using `analytics_ro` after its view grants are in place. `cropdbscratch` is a scratch/spare validation database, not the live dashboard host; its test workspace is not a production deployment. It shares the same OCI account as `cropdb`, so it is not the separate backup account in D-20.

1. In Database Actions, run `00_dashboard_views.sql` as `CROPAPP`.
2. Run `check_dashboard_views.sql` as `CROPAPP`. Every parity query must return **no rows**. Separately run `db/check_residue.sql`; its expected sample-level counts are the source baseline.
3. Complete #67's `analytics_ro` user, role authorization and allow-list grants for the three Ministry views. Do not grant APEX or reporting users direct write access to `CROPAPP` tables. The account's scripts and their run order: [db/README.md](../db/README.md#read-only-dashboard-account-67).
4. In the APEX workspace mapped to `analytics_ro`, create the app with the page public (no authentication, no authorization scheme), per D-39. Make it public only once #67's grants are in place. To create the workspace, choose the existing database user `ANALYTICS_RO` and give the workspace administrator a different user name, as in the [test on the spare database](../db/README.md#run-on-both-databases-1-december-2026-67).
5. Create the first residue-monitoring page from the region SQL above. Confirm the APEX chart's monthly counts against `db/check_residue.sql`, and confirm the locality report contains no rank or map.
6. Export the created application from SQLcl. Oracle documents the command `apex export -applicationid <application-id> -split -skipExportDate -expOriginalIds`. Commit the generated export under this directory (for example, `apex/f<application-id>/`); the export is the deployable APEX artifact, not these query files alone.
7. In a private browser window, verify that the page loads with no sign-in and shows no DEMO DATA region.

## Validation not yet run

- The SQL views and parity queries ran on `cropdbscratch` and `cropdb` on 1 December 2026 with no differences ([results](../db/README.md#run-on-both-databases-1-december-2026-67)).
- A test workspace was created on `cropdbscratch` only. No application was built, and no application export was generated.
- No chart or private-window test was run.
- The checked-in data file `db/check_residue.sql` remains the authoritative expected sample-level baseline; do not state that this dashboard has been live-validated until the APEX regions are compared in the real workspace.
