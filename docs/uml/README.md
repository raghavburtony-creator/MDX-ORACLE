# UML diagrams

**At a glance**

- **What it is:** Index of the UML diagrams and the spec sections they illustrate.
- **In plain words:** Thirteen diagrams: use case, components, deployment, tables, eight sequences and the farmer flow. Update a diagram in the same PR as its spec.
- **Related files:** [docs/overview.md](../overview.md) · [Architecture](../architecture/README.md)
- **Diagram:** this page is the diagram (below).

Mermaid diagrams of the app. They **illustrate** the specs; the specs win if they differ. When a spec section changes, update its diagram in the same change (see the [related files map](../README.md#related-files)).

| Diagram | Shows | From |
|---|---|---|
| [01-use-case.md](01-use-case.md) | what farmers and officers do | A1, A3, A10 |
| [02-components.md](02-components.md) | the parts and how they connect | A2, A2.1 |
| [03-deployment.md](03-deployment.md) | what runs where on Oracle Cloud | A11, A11.1, A12 |
| [04-er-database.md](04-er-database.md) | the tables and their key columns | A6 |
| [05-sequence-photo.md](05-sequence-photo.md) | photo diagnosis | A3, A4, A8 |
| [06-sequence-symptoms.md](06-sequence-symptoms.md) | symptom search | A5, A7, A8 |
| [07-sequence-recommend.md](07-sequence-recommend.md) | three taps to result | A3, A7, A8, A13 |
| [08-activity-farmer-flow.md](08-activity-farmer-flow.md) | four-tab shell, farmer flow and report follow-up | A3, D-35 |
| [09-sequence-check-product.md](09-sequence-check-product.md) | Check my product | A7, A8 |
| [10-sequence-save-scan.md](10-sequence-save-scan.md) | best-effort scan persistence after the farmer's choice | Q-08, A8 |
| [11-sequence-report-review.md](11-sequence-report-review.md) | farmer report submission and officer review | #65, A8, A12 |
| [12-sequence-my-reports.md](12-sequence-my-reports.md) | the farmer's list, detail with timeline and reply | #78, A8, A12 |
| [13-sequence-farmer-session.md](13-sequence-farmer-session.md) | the farmer key and token | A8, A12 |
| [14-sequence-my-crops.md](14-sequence-my-crops.md) | owner-scoped crop profiles, dated notes and the existing report flow entry | #167, A8, A9, A12 |

**Mermaid rules:** no `;` inside a sequence message, note or `alt` label; quote labels that contain `(`, `)`, `:` or `%`.
