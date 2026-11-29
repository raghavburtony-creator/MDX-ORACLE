# 09 Sequence: Check my product

> **Illustrates:** [A7](../architecture/advice-rules.md) (`check_product`), [A7.1](../architecture/advice-rules.md#a71-rules-decided-on-28-nov), [A8](../architecture/endpoints.md) (`GET /api/check-product`). The specs win if they differ.

```mermaid
sequenceDiagram
  actor F as Farmer
  participant S as Screens
  participant B as Backend
  participant D as advice_pkg
  F->>S: types a product or ingredient name
  S->>B: GET /api/check-product?q=name
  B->>D: check_product(text)
  D->>D: search trade names and ingredients
  D->>D: the legal status wins (Banned, Phasing out, Restricted, Recommended, Unknown)
  D-->>B: every match with its status
  B-->>S: matches
  S-->>F: status for each match
```
