# Requests between screens and backend

> **Part of:** [Architecture spec](README.md) · **Sections:** A8 · **Implements:** [D-07](../decisions/stack.md) · **Read with:** [screens.md](screens.md) (A9), [advice-rules.md](advice-rules.md) (A7), [uml/05 to 09](../uml/README.md)

**At a glance**

- **What it is:** The four requests between the screens and the backend (A8).
- **In plain words:** The screens call four routes; the backend runs the photo model or calls `advice_pkg` and turns the database rows into JSON.
- **Related files:** [screens.md (A9)](screens.md) · [advice-rules.md (A7)](advice-rules.md) · [security.md (A12)](security.md) · [UML 05 to 09](../uml/README.md)

```mermaid
flowchart LR
  S["Screens"] --> D["POST /api/diagnose"]
  S --> Y["POST /api/symptoms"]
  S --> R["POST /api/recommend"]
  S --> C["GET /api/check-product"]
  D --> M["diagnose()"]
  Y --> P["advice_pkg"]
  R --> P
  C --> P
```

## A8 Requests between screens and backend (proposal)

| Request | Sends | Gets back |
|---|---|---|
| `POST /api/diagnose` | photo, crop | up to 3 problems with confidence |
| `POST /api/symptoms` | crop, text | up to 3 problems |
| `POST /api/recommend` | problem_id, tank litres, days to harvest, water within 16 m | allowed and hidden treatments with reasons, amount per tank, waiting times, FAREI page, advice |
| `GET /api/check-product?q=` | product or ingredient name | status |

**Upload errors** on `POST /api/diagnose`: **413** if the photo is over 10 MB, **415** if it isn't an image ([A12](security.md)).
