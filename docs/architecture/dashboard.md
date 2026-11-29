# Officer dashboard (APEX)

> **Part of:** [Architecture spec](README.md) · **Sections:** A10 · **Implements:** [D-07](../decisions/stack.md) · **Read with:** [database.md](database.md) (A6), [deployment.md](deployment.md) (A11)

**At a glance**

- **What it is:** The officer dashboard in APEX (A10).
- **In plain words:** A public APEX page on the same database shows the Ministry's residue results by month, pesticide and village, plus app reports marked as demo data.
- **Related files:** [database.md (A6)](database.md) · [deployment.md (A11)](deployment.md) · [evidence.md (P4.1)](../research/evidence.md) · [decisions: rules (Q-13)](../decisions/rules.md)

```mermaid
flowchart LR
  R["residue_samples + residue_detections"] --> A["APEX page, public"]
  S["scans, demo data"] --> A
  A --> C1["Chart: above limit by month"]
  A --> C2["Chart: most-found pesticides"]
  A --> T["Table: results by village"]
```

## A10 Officer dashboard (APEX)

- Samples above the legal limit, or with a pesticide not recommended for the crop, by month
- Most-found pesticides and their crops
- Results by village (a table, no map). Don't compare villages: the number tested may differ
- For [#21](https://github.com/raghavburtony-creator/MDX-ORACLE/issues/21): the loaded months are Oct 2025, May 2026 and June 2026 (not consecutive, so no continuous trend line), and imported samples have no locality
- **Public page, no login** ([Q-13](../decisions/rules.md#q-13-how-officers-log-in-to-apex)): the data are the Ministry's public reports and demo scans
- Optional: problems reported through the app, labelled demo data. This shows what users ask about, not what farmers spray
