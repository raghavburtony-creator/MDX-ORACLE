# 09 Sequence: Check my product

> **Illustrates:** [A7](../architecture/advice-rules.md) (`check_product`), [A7.1](../architecture/advice-rules.md#a71-rules-decided-on-28-nov), [A8](../architecture/endpoints.md) (`GET /api/check-product`). The specs win if they differ.

**At a glance**

- **What it is:** Sequence: Check my product.
- **In plain words:** A typed name is checked against brand names, ingredients and the legal lists; the worst status wins.
- **Related files:** [advice-rules.md (A7)](../architecture/advice-rules.md) · [decisions: rules (D-17)](../decisions/rules.md)
- **Diagram:** this page is the diagram (below).

```mermaid
sequenceDiagram
  actor F as Farmer
  participant S as Screens
  participant B as Backend
  participant D as advice_pkg
  F->>S: types a product or ingredient name
  S->>B: GET /api/check-product?q=name
  B->>D: check_product(:typed), bind variables, one pooled connection
  alt database not reachable (pool timeout, connection failed or lost)
    B-->>S: 503 "Database not reachable. Please try again."
  else
    D->>D: search trade names, product names, ingredients and the legal lists
    D->>D: the legal status wins (Banned, Phasing out, Restricted, Recommended, Unknown)
    D-->>B: one row per match with its status, or one Unknown row if nothing matches
    B-->>S: matches
    S-->>F: status for each match
  end
```
