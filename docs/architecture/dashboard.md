# APEX: public residue dashboard and officer app

> **Part of:** [Architecture spec](README.md) · **Sections:** A10 · **Implements:** [D-07](../decisions/stack.md), [D-31, D-39](../decisions/rules.md) · **Read with:** [database.md](database.md) (A6), [expansion.md](expansion.md) (A21), [security.md](security.md) (A12)

**At a glance**

- **What it is:** The APEX pages (A10): a public one-page residue dashboard and a signed-in seven-page officer app.
- **In plain words:** Anyone can see the Ministry's residue results on one page. Officers sign in to explore findings, reports, geography, sources and data quality through governed views and controlled review actions.
- **Related files:** [database.md (A6)](database.md) · [expansion.md (A21)](expansion.md) · [security.md (A12)](security.md) · [evidence.md (P4.1)](../research/evidence.md) · [APEX source pack](../../apex/README.md)

```mermaid
flowchart LR
  P["Three Ministry v_apex_* views"] --> PUB["Public residue page, no sign-in"]
  V["Governed v_* and dq_* views"] --> N["National Overview"]
  V --> M["Monitoring Explorer"]
  V --> G["Geographic Monitor: locality only"]
  V --> Q["Data Quality"]
  V --> S["Source Registry"]
  R["Farmer reports"] --> F["Reports + review_pkg"]
  K["Knowledge corpus"] --> C["Knowledge Centre"]
```

## A10 Officer dashboard (APEX)

The expanded APEX application has seven pages:

1. **National Overview** — national-level indicators with links to the records behind every metric.
2. **Monitoring Explorer** — an Interactive Report and record detail with a plain explanation of why a finding was classified.
3. **Geographic Monitor** — locality-level map layers and filters that drive the surrounding charts.
4. **Farmer Reports and review** — the report queue and review actions, using `review_pkg` to enforce allowed status transitions.
5. **Knowledge Centre** — approved source documents and the retrieval-grounded officer assistant.
6. **Data Quality** — per-table verification and quality metrics with record-level drill-down.
7. **Source Registry** — source title, publisher, document/version, dates and verification status.

**Data and interaction rules**

- Pages read from governed `v_*` and `dq_*` views. Review actions call `review_pkg`; APEX does not duplicate database business rules.
- Every metric links to an Interactive Report filtered to the records it counts.
- Demo records are visibly labelled and never blended with official figures without their `data_source` / `demo_flag`.
- The Geographic Monitor shows locality-level aggregates only. It does not show farmer identity or exact farmer locations.
- The seven-page officer app is not a public page. It requires authenticated OFFICER, DATA_REVIEWER or ADMIN access under [D-31](../decisions/rules.md#d-31-authenticated-officer-roles-replace-the-public-apex-page). The one-page residue dashboard of #21 is public under [D-39](../decisions/rules.md#d-39-the-one-page-residue-dashboard-is-public).
- AI-generated content is source-grounded and clearly distinguished from verified records; an AI candidate is never presented as an officer-confirmed diagnosis.

**First residue-monitoring slice (Issue #21):** the initial page comprises a monthly chart of samples with above-limit or not-recommended detections, a chart of the most frequent pesticide/crop pairs, and a locality table. Its read-only projection views and APEX region SQL live in [`apex/`](../../apex/README.md). The optional app-scan region reads rows written by `POST /api/scans` after a farmer's photo choice; it is explicitly labelled DEMO DATA (`demo_flag = 'Y'`) and kept separate from Ministry results. It describes what the app suggested and the farmer selected, not what farmers sprayed. The locality table is alphabetically ordered only: it does not rank or compare localities and does not draw a map. The checked-in queries are data-source assets, not an APEX application export.

**Data:** the residue results cover October 2025, May 2026 and June 2026 (107 samples, 133 results). The months are not consecutive. A person has checked only the 8 results above the limit ([data/README.md](../../data/README.md#residue-results)).

**Security:** the one-page residue dashboard of #21 is public and needs no sign-in ([D-39](../decisions/rules.md#d-39-the-one-page-residue-dashboard-is-public)). It shows Ministry residue results only; the DEMO DATA region is not on it. Use the read-only `analytics_ro` parsing schema only after #67 provisions it and adds the three Ministry `v_apex_*` views to its explicit SELECT allow-list; never use `CROPAPP` as the APEX parsing schema. Until then the app stays private.

This section describes the approved target and the current query-source work, not a deployed APEX application. The live application export, private-window test remain pending in #21; the expanded seven-page build remains tracked in [issue #73](https://github.com/raghavburtony-creator/MDX-ORACLE/issues/73).
