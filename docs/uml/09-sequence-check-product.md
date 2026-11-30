# 09 Sequence: Check my product

> **Illustrates:** [A7](../architecture/advice-rules.md) (`check_product`), [A7.1](../architecture/advice-rules.md#a71-rules-decided-on-28-nov), [A8](../architecture/endpoints.md) (`GET /api/check-product`), [A9](../architecture/screens.md) (Check my product screen). The specs win if they differ.

**At a glance**

- **What it is:** Sequence: Check my product.
- **In plain words:** A typed name is checked against brand names, ingredients and the legal lists; the worst status wins, and only a checked treatment row makes a product Recommended.
- **Related files:** [advice-rules.md (A7)](../architecture/advice-rules.md) · [screens.md (A9)](../architecture/screens.md) · [decisions: rules (D-17, D-38)](../decisions/rules.md)
- **Diagram:** this page is the diagram (below).

```mermaid
sequenceDiagram
  actor F as Farmer
  participant S as Screens
  participant B as Backend
  participant D as advice_pkg
  F->>S: opens Check my product, types a product or ingredient name
  alt empty or under 3 letters
    S-->>F: asks for at least 3 letters, sends nothing
  end
  S->>B: GET /api/check-product?q=name
  B->>D: check_product(:typed), bind variables, one pooled connection
  alt database not reachable (pool timeout, connection failed or lost)
    B-->>S: 503 "Database not reachable. Please try again."
    S-->>F: "We could not check this product. Do not assume it is safe."
  else
    D->>D: search trade names, product names, ingredients and the legal lists
    D->>D: the legal status wins (Banned, Phasing out, Restricted, Recommended, Unknown)
    D->>D: Recommended only if a VERIFIED treatment has the chemical, otherwise Unknown
    D-->>B: one row per match with status, source and verification, or one Unknown row if nothing matches
    B->>B: add source, verification and label to each match, Recommended without VERIFIED becomes Unknown
    B-->>S: matches
    S-->>F: every row, worst status first, with a plain explanation (Unknown never reads as safe)
    Note over S,F: mock: true adds the marker Demo data. Not real advice.
  end
```
