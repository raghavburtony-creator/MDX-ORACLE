# APEX: public residue dashboard

> **Part of:** [Architecture spec](README.md) · **Sections:** A10 · **Implements:** [D-07](../decisions/stack.md), [D-31, D-39](../decisions/rules.md), [D-41](../decisions/scope.md#d-41-one-dashboard-the-public-residue-page) · **Read with:** [database.md](database.md) (A6), [expansion.md](expansion.md) (A21), [security.md](security.md) (A12)

**At a glance**

- **What it is:** The one APEX page (A10): the public residue dashboard. There is no second dashboard (D-41).
- **In plain words:** Anyone can see the Ministry's residue results on one page, with no sign-in. Headline figures and one period filter now sit at the top (#181). The seven-page officer app was dropped on 1 Dec 2026.
- **Related files:** [database.md (A6)](database.md) · [expansion.md (A21)](expansion.md) · [security.md (A12)](security.md) · [evidence.md (P4.1)](../research/evidence.md) · [APEX source pack](../../apex/README.md)

```mermaid
flowchart LR
  P["Three Ministry v_apex_* views"] --> RO["analytics_ro, SELECT only"]
  RO --> PUB["Public residue page, no sign-in"]
  PUB --> K["Key figures row, period filter"]
  PUB --> C1["Monthly grouped bars + table"]
  PUB --> C2["Pesticide/crop top 12 bars + table"]
  PUB --> T["Locality table, alphabetical"]
  PUB --> A["About this data panel"]
```

## A10 Officer dashboard (APEX)

There is one dashboard: the public one-page residue page of #21, refined in #181 ([D-39](../decisions/rules.md#d-39-the-one-page-residue-dashboard-is-public), [D-41](../decisions/scope.md#d-41-one-dashboard-the-public-residue-page)). The heading keeps its old name so existing links still work.

The seven-page APEX officer app (National Overview, Monitoring Explorer, Geographic Monitor, Farmer Reports and review, Knowledge Centre, Data Quality, Source Registry) is dropped by D-41; [issue #73](https://github.com/raghavburtony-creator/MDX-ORACLE/issues/73) is closed as not planned. Don't build or present it as a second dashboard.

**Scope (D-39, unchanged by #181).** One public page. No sign-in, no login flow, no demo or app-submitted farmer reports, and no map or locality comparison. #181 supersedes the #21 scope note that the public page had no headline numbers and no filters: it now has a headline figures row and one period filter. Nothing else in D-39 changes.

**Data and interaction rules**

- The page reads only the three Ministry `v_apex_*` views; APEX does not duplicate database business rules.
- Demo records are visibly labelled and never blended with official figures without their `data_source` / `demo_flag`.
- The locality table shows locality-level results only. It does not show farmer identity or exact locations, and it does not rank localities.
- The page is public under [D-39](../decisions/rules.md#d-39-the-one-page-residue-dashboard-is-public). [D-31](../decisions/rules.md#d-31-authenticated-officer-roles-replace-the-public-apex-page) roles still guard the officer-only API routes, which have no APEX screen (D-41).
- AI-generated content is source-grounded and clearly distinguished from verified records; an AI candidate is never presented as an officer-confirmed diagnosis.

**The final page design (#181, as exported in `apex/f100/f100.sql`)**

- **Headline row (Key figures):** four tiles, each with a label and a one-line definition: samples analysed, detection records, samples above the legal limit, reporting periods. Samples and detection records are separate tiles and no percentage is shown. Three tiles follow the period filter; detection records always cover all periods.
- **Period filter:** one select list, "Reporting period" (all periods by default, or one month). It changes only the headline row, the monthly chart and the monthly table. Everything else is for all periods.
- **Monthly chart:** vertical grouped bars, one group per reporting period. Two separate series, "Above the legal limit" and "Pesticide not recommended for the crop". They are not stacked and not added together. Each category label carries the period's sample count. Value labels are on. No line is drawn between the periods.
- **Pesticide and crop chart:** horizontal bars of the 12 most often recorded pesticide and crop pairs, measured as detection frequency. Labelled as detection frequency, not as a safety ranking. Above-limit and not-recommended counts are shown in the table as separate columns, not as a combined severity score.
- **Tables beside each chart:** the monthly table holds the exact values behind the monthly chart; the pesticide detail table holds the exact values behind the pesticide chart and longer pesticide names. Each chart has a table, so no value is only in a hover.
- **Locality table:** alphabetical, with columns for samples tested, no pesticide found, above the legal limit and not recommended. Header note: counts depend on sample coverage; do not compare localities; names are as written in the reports, not verified village boundaries.
- **About this data:** a bullet panel instead of a decorative gauge. It states the non-consecutive periods, the source and latest report, the sample and detection-record definitions, the manual-check coverage (8 above-limit results) and the caveats. There is no verification percentage.
- **Footer:** source line, student-team build, not an official Ministry page.

Visual theme, colours and navigation are APEX template settings, not part of the SQL in `f100.sql`. They were not reviewed in the export and are not claimed here.

**Limitations communicated to users**

1. **Periods are not consecutive.** Only October 2025, May 2026 and June 2026 are present. The monthly chart does not connect them, and the page makes no trend claim.
2. **Samples are not detection records.** A sample is one crop sample sent for testing; a detection record is one pesticide found in one sample. One sample can have several detection records, so the two counts are not interchangeable.
3. **Detection frequency is not a safety ranking.** The pesticide chart and table say so. The page does not say which pesticide is more dangerous.
4. **Only 8 above-limit results have been checked by a person.** This is shown as a review-coverage note. No row is labelled verified, and there is no percentage gauge.
5. **Locality strings are not verified boundaries.** Localities are listed as written in the reports, alphabetically. There is no ranking, map or percentage bar, and the counts depend on sample coverage.
6. **One sample may count in both flags.** A sample can be above the legal limit and have a pesticide not recommended for its crop. The two flags stay in separate series and columns and must not be summed.
7. **Detection records are not filterable by period.** `v_apex_pesticides_by_crop` has no report month, so the detection-record tile and the pesticide chart and table always cover all periods, whatever period is selected.

**The page (Issue #21, refined in #181):** it comprises the headline row, a monthly grouped-bar chart with its table, a pesticide/crop bar chart with its detail table, a locality table and the About panel. The #21 pesticide chart filtered to pairs with more than one stored detection row; the #181 export shows the top 12 without that filter in the APEX region. That difference is open and recorded in [apex/README.md](../../apex/README.md#known-mismatch-queries02-and-f100). Neither filter is a safety judgement: a single stored row is not evidence that a product/crop pair is safe or absent from the Ministry records. Its read-only projection views and APEX region SQL live in [`apex/`](../../apex/README.md). `v_apex_demo_reports` (app-scan rows with `demo_flag = 'Y'`, labelled DEMO DATA) exists for internal checks only and is not on the public page (D-39). It describes what the app suggested and the farmer selected, not what farmers sprayed. The locality table is alphabetically ordered only: it does not rank or compare localities and does not draw a map. The app is exported to [`apex/f100/f100.sql`](../../apex/f100/f100.sql) and runs on the spare copy `cropdbscratch` (D-46); the checked-in queries are its source versions.

**Data:** the residue results cover October 2025, May 2026 and June 2026 (107 samples, 133 results). The months are not consecutive. A person has checked only the 8 results above the limit ([data/README.md](../../data/README.md#residue-results)).

**Security:** the one-page residue dashboard of #21 is public and needs no sign-in ([D-39](../decisions/rules.md#d-39-the-one-page-residue-dashboard-is-public)). It shows Ministry residue results only; the DEMO DATA region is not on it. Use the read-only `analytics_ro` parsing schema only after #67 provisions it and adds the three Ministry `v_apex_*` views to its explicit SELECT allow-list; never use `CROPAPP` as the APEX parsing schema. The #67 security sign-off has not been given, so the public link must not be shared yet.

**Status:** the #181 design is in the export `apex/f100/f100.sql` only. It has **not been imported into APEX**. Not run: the parity checks of the #181 SQL against the running app, the private-window test, the keyboard, touch and responsive checks, and the #67 security sign-off ([apex/README.md](../../apex/README.md#validation-status)).
