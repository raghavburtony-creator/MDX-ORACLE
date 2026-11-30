# APEX officer dashboard: data sources and build handover

**Status:** query/view assets for the first residue-monitoring page are committed. A live APEX application export is **not** present yet. The application must be created and exported from the APEX workspace in `cropdb`; no workspace credentials or APEX session were available in this repository task, so no export or private-window test is claimed.

## Security boundary

The original #21 request said "public page, no login". That is superseded by **D-31**: APEX and officer-only API routes require an authenticated OFFICER, DATA_REVIEWER or ADMIN. Do not set the application to "No Authentication" and do not publish a public page containing residue data. The sign-in page must lead to an application-level authorization scheme that accepts the approved officer roles only.

The APEX parsing schema must be a read-only account, not `CROPAPP`. `CROPAPP` owns the prototype tables and has write privileges. Issue #67 owns the `analytics_ro` account, officer authorization and its explicit SELECT allow-list. Before importing/deploying this application, add the four `v_apex_*` views from this folder to #67's allow-list and use `analytics_ro` as the APEX parsing schema. Until #67 provides that configuration, keep the app private and do not deploy it as a public dashboard.

## Data views

Run `00_dashboard_views.sql` as `CROPAPP` after the source tables and residue seed data exist. The views are projections only: they do not update or reinterpret source rows.

| View | Purpose | Important behaviour |
|---|---|---|
| `v_apex_residue_monthly` | Above-limit and not-recommended counts by report month | Counts samples, not detection rows. If a sample has several detections, it contributes once to each matching sample count. Samples with no detection remain in the total and the no-detection count. |
| `v_apex_pesticides_by_crop` | Most-found pesticide/crop pairs | Counts stored detection rows and preserves the Ministry's flags. The chart query displays the 12 most frequent pairs; it is not a pesticide-safety ranking. |
| `v_apex_locality_summary` | Sample counts and flags by source locality | Sorts alphabetically only. No rank, map, percentage comparison or claim that locality strings are verified village boundaries. |
| `v_apex_demo_reports` | Optional counts from app scans | Filters to `scans.demo_flag = 'Y'` and returns a `DEMO DATA` label. Keep this region separate from Ministry residue figures. |

The exact APEX region SQL is in `queries/`. Configure the first page with:
1. A chart region over `queries/01_monthly_residue_chart.sql` with one series for `ABOVE_LIMIT_SAMPLES` and one for `NOT_RECOMMENDED_SAMPLES`. Show `SAMPLE_COUNT` in the tooltip or a nearby note.
2. A bar chart over `queries/02_pesticides_by_crop_chart.sql`, with pesticide/crop labels and the detection count.
3. A report/table over `queries/03_locality_summary.sql`. Keep the alphabetical order; do not add a ranking, choropleth or village comparison.
4. Optionally, a separate region over `queries/04_demo_reports.sql`, with a persistent "DEMO DATA — not Ministry results" label. Hide the region when it has no rows.

## Setup and export

1. In Database Actions, run `00_dashboard_views.sql` as `CROPAPP`.
2. Run `check_dashboard_views.sql` as `CROPAPP`. Every parity query must return **no rows**. Separately run `db/check_residue.sql`; its expected sample-level counts are the source baseline.
3. Complete #67's `analytics_ro` user, role authorization and allow-list grants for these four views. Do not grant APEX or reporting users direct write access to `CROPAPP` tables.
4. In the APEX workspace mapped to `analytics_ro`, create the app with authentication enabled. Attach the D-31 officer-role authorization scheme at application level; do not mark the dashboard page public. The actual identity provider/workspace role mapping must be verified in the APEX instance before deployment.
5. Create the first residue-monitoring page from the region SQL above. Confirm the APEX chart's monthly counts against `db/check_residue.sql`, and confirm the locality report contains no rank or map.
6. Export the created application from SQLcl. Oracle documents the command `apex export -applicationid <application-id> -split -skipExportDate -expOriginalIds`. Commit the generated export under this directory (for example, `apex/f<application-id>/`); the export is the deployable APEX artifact, not these query files alone.
7. In a private browser window, verify that a signed-out visitor is sent to the sign-in page and that an authorized officer can load the report. Verify that an unauthorised role is denied.

## Validation not yet run

- The SQL views and parity queries have **not** been executed on `cropdb` or a scratch database in this task.
- No APEX workspace was accessed; no application export was generated.
- No login, role-gating, chart or private-window test was run.
- The checked-in data file `db/check_residue.sql` remains the authoritative expected sample-level baseline; do not state that this dashboard has been live-validated until the APEX regions are compared in the real workspace.
