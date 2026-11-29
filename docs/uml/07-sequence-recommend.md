# 07 Sequence: recommend

> **Illustrates:** [A3](../architecture/user-flow.md#a3-final-user-flow), [A7](../architecture/advice-rules.md), [A7.1](../architecture/advice-rules.md#a71-rules-decided-on-28-nov), [A8](../architecture/endpoints.md) (`POST /api/recommend`), [A13](../architecture/calculation.md). The specs win if they differ.

```mermaid
sequenceDiagram
  actor F as Farmer
  participant S as Screens
  participant B as Backend
  participant D as advice_pkg
  F->>S: three taps (tank, days to harvest, water within 16 m)
  S->>B: POST /api/recommend (problem_id, tank litres, days, water)
  B->>D: allowed_treatments(problem_id, days_to_harvest, water_nearby)
  D->>D: hide banned and phased-out, flag restricted
  D->>D: hide products whose wait before harvest is longer
  D->>D: biological first if water is yes or not sure
  D-->>B: allowed and hidden treatments with reasons
  loop each allowed treatment
    B->>D: dose_per_tank(treatment_id, tank_litres)
    D-->>B: amount and unit
  end
  alt nothing left
    B-->>S: no safe option
    S-->>F: "No safe option in our data. Contact FAREI."
  else
    B-->>S: treatments, amounts, waiting times, FAREI page, advice
    S-->>F: one product, the rest behind "More options"
  end
```
