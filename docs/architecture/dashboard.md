# APEX: public residue dashboard

> **Part of:** [Architecture spec](README.md) · **Sections:** A10 · **Implements:** [D-07](../decisions/stack.md), [D-31, D-39](../decisions/rules.md), [D-41](../decisions/scope.md#d-41-one-dashboard-the-public-residue-page) · **Read with:** [database.md](database.md) (A6), [expansion.md](expansion.md) (A21), [security.md](security.md) (A12)

**At a glance**

- **What it is:** The one APEX page (A10): the public residue dashboard. There is no second dashboard (D-41).
- **In plain words:** Anyone can see the Ministry's residue results on one page, with no sign-in. The seven-page officer app was dropped on 1 Dec 2026.
- **Related files:** [database.md (A6)](database.md) · [expansion.md (A21)](expansion.md) · [security.md (A12)](security.md) · [evidence.md (P4.1)](../research/evidence.md) · [APEX source pack](../../apex/README.md)

```mermaid
flowchart LR
  P["Three Ministry v_apex_* views"] --> RO["analytics_ro, SELECT only"]
  RO --> PUB["Public residue page, no sign-in"]
  PUB --> C1["Monthly chart"]
  PUB --> C2["Pesticide/crop chart"]
  PUB --> T["Locality table, alphabetical"]
```

## A10 Officer dashboard (APEX)

There is one dashboard: the public one-page residue page of #21 ([D-39](../decisions/rules.md#d-39-the-one-page-residue-dashboard-is-public), [D-41](../decisions/scope.md#d-41-one-dashboard-the-public-residue-page)). The heading keeps its old name so existing links still work.

The seven-page APEX officer app (National Overview, Monitoring Explorer, Geographic Monitor, Farmer Reports and review, Knowledge Centre, Data Quality, Source Registry) is dropped by D-41; [issue #73](https://github.com/raghavburtony-creator/MDX-ORACLE/issues/73) is closed as not planned. Don't build or present it as a second dashboard.

**Data and interaction rules**

- The page reads only the three Ministry `v_apex_*` views; APEX does not duplicate database business rules.
- Demo records are visibly labelled and never blended with official figures without their `data_source` / `demo_flag`.
- The locality table shows locality-level results only. It does not show farmer identity or exact locations, and it does not rank localities.
- The page is public under [D-39](../decisions/rules.md#d-39-the-one-page-residue-dashboard-is-public). [D-31](../decisions/rules.md#d-31-authenticated-officer-roles-replace-the-public-apex-page) roles still guard the officer-only API routes, which have no APEX screen (D-41).
- AI-generated content is source-grounded and clearly distinguished from verified records; an AI candidate is never presented as an officer-confirmed diagnosis.

**The page (Issue #21):** it comprises a monthly chart of samples with above-limit or not-recommended detections, a pesticide/crop chart filtered to pairs with more than one stored detection row, and a locality table. The pair filter is only a chart-display choice: a single stored row is not a safety judgement and is not evidence that a product/crop pair is safe or absent from the Ministry records. Its read-only projection views and APEX region SQL live in [`apex/`](../../apex/README.md). `v_apex_demo_reports` (app-scan rows with `demo_flag = 'Y'`, labelled DEMO DATA) exists for internal checks only and is not on the public page (D-39). It describes what the app suggested and the farmer selected, not what farmers sprayed. The locality table is alphabetically ordered only: it does not rank or compare localities and does not draw a map. The app is exported to [`apex/f100/f100.sql`](../../apex/f100/f100.sql) and runs on the spare copy `cropdbscratch` (D-46); the checked-in queries are its source versions.

**Data:** the residue results cover October 2025, May 2026 and June 2026 (107 samples, 133 results). The months are not consecutive. A person has checked only the 8 results above the limit ([data/README.md](../../data/README.md#residue-results)).

**Security:** the one-page residue dashboard of #21 is public and needs no sign-in ([D-39](../decisions/rules.md#d-39-the-one-page-residue-dashboard-is-public)). It shows Ministry residue results only; the DEMO DATA region is not on it. Use the read-only `analytics_ro` parsing schema only after #67 provisions it and adds the three Ministry `v_apex_*` views to its explicit SELECT allow-list; never use `CROPAPP` as the APEX parsing schema. Until then the app stays private.

The page runs on the spare copy `cropdbscratch` (D-46), not on `cropdb`. The export is committed; the private-window test and the in-app chart check are not yet run ([apex/README.md](../../apex/README.md#validation-status)).
