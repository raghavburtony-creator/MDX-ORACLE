# 01 Use case

> **Illustrates:** [A1](../architecture/overview.md#a1-what-we-are-building), [A3](../architecture/user-flow.md#a3-final-user-flow), [A10](../architecture/dashboard.md). The specs win if they differ.

**At a glance**

- **What it is:** Use case diagram: who uses the app and for what.
- **In plain words:** Farmers check a problem and a product; officers look at residue results.
- **Related files:** [overview.md (A1)](../architecture/overview.md) · [user-flow.md (A3)](../architecture/user-flow.md)
- **Diagram:** this page is the diagram (below).

```mermaid
flowchart LR
  farmer([Farmer])
  officer([Officer])
  subgraph app[Crop and pesticide app]
    crop[Choose a crop]
    photo[Photograph a leaf]
    type[Type what you see]
    confirm[Confirm the problem]
    taps[Answer three taps]
    result[See treatment, amount per tank, waiting times]
    check[Check my product]
  end
  subgraph apex[APEX dashboard]
    residue[See Ministry residue results]
  end
  farmer --> crop --> photo --> confirm
  crop --> type --> confirm
  confirm --> taps --> result
  farmer --> check
  officer --> residue
```
