# 01 Use case

> **Illustrates:** [A1](../architecture/overview.md#a1-what-we-are-building), [A3](../architecture/user-flow.md#a3-final-user-flow), [A10](../architecture/dashboard.md). The specs win if they differ.

**At a glance**

- **What it is:** Use case diagram: who uses the app and for what.
- **In plain words:** Farmers check a problem and a product; anyone can see the residue results; officers sign in to explore and review.
- **Related files:** [overview.md (A1)](../architecture/overview.md) · [user-flow.md (A3)](../architecture/user-flow.md)
- **Diagram:** this page is the diagram (below).

```mermaid
flowchart LR
  farmer([Farmer])
  officer([OFFICER])
  reviewer([DATA_REVIEWER])
  admin([ADMIN])
  anyone([Anyone with the link])
  subgraph publicpage["Public APEX page, no sign-in"]
    trends[See Ministry residue results]
  end
  subgraph app[Crop and pesticide app]
    crop[Choose a crop]
    photo[Photograph a leaf]
    type[Type what you see]
    confirm[Confirm the problem]
    taps[Answer three taps]
    result[See treatment, amount per tank, waiting times]
    check[Check my product]
    report[Send farmer report]
    history[See own report history]
  end
  subgraph apex[Authenticated APEX officer app]
    residue[Explore monitoring]
    map[Explore locality aggregates]
    review[Review farmer reports]
    sources[Check source registry]
    dq[Drill into data quality]
    knowledge[Search knowledge and ask cited questions]
  end
  farmer --> crop --> photo --> confirm
  crop --> type --> confirm
  confirm --> taps --> result
  farmer --> check
  farmer --> report --> history
  anyone --> trends
  officer --> residue
  officer --> review
  reviewer --> sources
  reviewer --> dq
  admin --> residue
  admin --> sources
  officer --> map
  officer --> knowledge
```
