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

**Upload errors** on `POST /api/diagnose`: **413** if the photo is over 10 MB, **415** if it isn't an image ([A12](security.md)). Accepted formats: JPEG, PNG, WebP, GIF and BMP.

**Shapes** (`backend/app.py`). Field names inside the lists are the `advice_pkg` columns in the [call contract](../../db/README.md#call-contract-for-the-backend).

| Request | Request body | Reply |
|---|---|---|
| `POST /api/diagnose` | form fields `photo` (file), `crop` | `{"suggestions": [{"problem_id", "confidence"}]}`: best first, confidence 0 to 1; an empty list means ask for typed symptoms |
| `POST /api/symptoms` | JSON `{"crop", "text"}` (text 1 to 500 characters) | `{"matches": [match_symptoms rows]}` |
| `POST /api/recommend` | JSON `{"problem_id", "tank_litres", "days_to_harvest", "water_nearby"}` | `{"treatments": [allowed_treatments rows], "advice": text or null}` |
| `GET /api/check-product?q=` | `q` (1 to 200 characters) | `{"matches": [check_product rows]}` |

- `crop` is `tomato`, `chilli` or `cabbage`. `tank_litres` is a whole number from 1 to 50, `days_to_harvest` is 0, 1, 3, 7 or 14, `water_nearby` is `yes`, `no` or `not_sure`. Anything else returns **422**.

**Mock replies** (until #8 and #9): symptoms, recommend and check-product don't read the database yet. Their replies carry `"mock": true` and fixed values from `data/`:

- symptoms: two tomato matches whatever is typed; none for other crops
- recommend: answers only `tomato_early_blight` with a 16 L tank and 3 days to harvest (any water answer), and no rows for `tomato_mosaic_virus`; **anything else returns 501**
- check-product: `lindane` is `BANNED`, any other name `UNKNOWN`; under 3 characters, no rows

