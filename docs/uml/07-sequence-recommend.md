# 07 Sequence: recommend

> **Illustrates:** [A3](../architecture/user-flow.md#a3-final-user-flow), [A7](../architecture/advice-rules.md), [A7.1](../architecture/advice-rules.md#a71-rules-decided-on-28-nov), [A8](../architecture/endpoints.md) (`POST /api/recommend`), [A13](../architecture/calculation.md). The specs win if they differ.

**At a glance**

- **What it is:** Sequence: getting the recommendation.
- **In plain words:** The three tap answers go to `advice_pkg`, which returns shown and hidden treatments with amounts.
- **Related files:** [advice-rules.md (A7)](../architecture/advice-rules.md) · [calculation.md (A13)](../architecture/calculation.md)
- **Diagram:** this page is the diagram (below).

```mermaid
sequenceDiagram
  actor F as Farmer
  participant S as Screens
  participant B as Backend
  participant D as advice_pkg
  F->>S: three taps (tank, days to harvest, water within 16 m)
  S->>B: POST /api/recommend (problem_id, tank litres, days, water)
  B->>D: allowed_treatments(:problem_id, :days, :water, :litres), bind variables, one pooled connection
  D->>D: hide banned and phased-out, flag restricted
  D->>D: hide products whose wait before harvest is longer
  D->>D: biological first if water is yes or not sure
  D-->>B: every treatment, hidden ones with the reason, shown ones with the amount per tank
  B->>D: problems.non_chem_advice for the problem
  D-->>B: advice text or empty
  alt database not reachable (pool timeout, connection failed or lost)
    B-->>S: 503 "Database not reachable. Please try again."
  else error -20001 to -20004
    B-->>S: 422
  else no rows (virus, healthy, leaf mould, Septoria, target spot)
    B-->>S: no treatments, advice
    S-->>F: no-pesticide advice
  else nothing left
    B-->>S: no safe option
    S-->>F: "No safe option in our data. Contact FAREI."
  else
    B-->>S: treatments, amounts, waiting times, FAREI page, advice
    S-->>F: one product, the rest behind "More options"
  end
```
