# 07 Sequence: recommend

> **Illustrates:** [A3](../architecture/user-flow.md#a3-final-user-flow), [A7](../architecture/advice-rules.md), [A7.1](../architecture/advice-rules.md#a71-rules-decided-on-28-nov), [A8](../architecture/endpoints.md) (`POST /api/recommend`), [A13](../architecture/calculation.md). The specs win if they differ.

**At a glance**

- **What it is:** Sequence: getting the recommendation.
- **In plain words:** The three tap answers go to `advice_pkg`, which returns shown and hidden treatments with amounts, each with its source and verification status.
- **Related files:** [advice-rules.md (A7)](../architecture/advice-rules.md) · [calculation.md (A13)](../architecture/calculation.md)
- **Diagram:** this page is the diagram (below).

```mermaid
sequenceDiagram
  actor F as Farmer
  participant S as Screens
  participant B as Backend
  participant D as advice_pkg
  F->>S: confirms a problem
  alt healthy
    S-->>F: "No spray needed." (local; no API request)
  else no FAREI treatment
    S-->>F: "No FAREI treatment listed. Contact FAREI." (local; no API request)
  else virus
    S->>B: POST /api/recommend (neutral required fields; advice lookup only)
    B->>D: read problems.non_chem_advice
    D-->>B: authoritative non-chemical advice or empty
    alt advice available
      B-->>S: advice
      S-->>F: advice only; no spray
    else request fails or advice is empty
      B-->>S: error or empty advice
      S-->>F: "Contact FAREI for non-chemical steps." + "Start again"
    end
  else sprayable problem
    S-->>F: show three taps
    F->>S: tank, days to harvest, water within 16 m
    S->>B: POST /api/recommend (problem_id, tank litres, days, water)
    B->>D: allowed_treatments(:problem_id, :days, :water, :litres), bind variables, one pooled connection
    D->>D: hide banned and phased-out, flag restricted
    D->>D: hide products whose wait before harvest is longer
    D->>D: biological first if water is yes or not sure
    D-->>B: every treatment, hidden ones with the reason, shown ones with the amount per tank, source and verification status
    B->>B: add source, verification and label to each row
    B-->>S: allowed and hidden treatment rows
    S-->>F: show farmer-visible choices only; never count hidden rows
  end
```
