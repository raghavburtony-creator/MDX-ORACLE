# Requests between screens and backend

> **Part of:** [Architecture spec](README.md) · **Sections:** A8 · **Implements:** [D-07](../decisions/stack.md) · **Read with:** [screens.md](screens.md) (A9), [advice-rules.md](advice-rules.md) (A7), [uml/05 to 10](../uml/README.md)

**At a glance**

- **What it is:** The five requests between the screens and the backend (A8).
- **In plain words:** The screens call five routes; the backend runs the photo model or calls `advice_pkg` through one connection pool and turns the database rows into JSON. After the farmer's choice, one more request saves a demo scan for the dashboard. Without database settings it answers with mock replies.
- **Related files:** [screens.md (A9)](screens.md) · [advice-rules.md (A7)](advice-rules.md) · [security.md (A12)](security.md) · [UML 05 to 10](../uml/README.md)

```mermaid
flowchart LR
  S["Screens"] --> D["POST /api/diagnose"]
  S --> Y["POST /api/symptoms"]
  S --> R["POST /api/recommend"]
  S --> C["GET /api/check-product"]
  S --> V["POST /api/scans"]
  D --> M["diagnose()"]
  Y --> P["advice_pkg"]
  R --> P
  C --> P
  V --> T["scans table"]
```

## A8 Requests between screens and backend (proposal)

| Request | Sends | Gets back |
|---|---|---|
| `POST /api/diagnose` | photo, crop | up to 3 problems with confidence |
| `POST /api/symptoms` | crop, text | up to 3 problems |
| `POST /api/recommend` | problem_id, tank litres, days to harvest, water within 16 m | allowed and hidden treatments with reasons, amount per tank, waiting times, FAREI page, advice |
| `GET /api/check-product?q=` | product or ingredient name | status |
| `POST /api/scans` | crop, the farmer's choice (problem or none), the photo's guess, water within 16 m | whether the demo scan was saved |

**Upload errors** on `POST /api/diagnose`: **413** if the photo is over 10 MB, **415** if it isn't an image ([A12](security.md)). Accepted formats: JPEG, PNG, WebP, GIF and BMP.

**Shapes** (`backend/app.py`). Field names inside the lists are the `advice_pkg` columns in the [call contract](../../db/README.md#call-contract-for-the-backend).

| Request | Request body | Reply |
|---|---|---|
| `POST /api/diagnose` | form fields `photo` (file), `crop` | `{"suggestions": [{"problem_id", "confidence"}]}`: best first, confidence 0 to 1; an empty list means ask for typed symptoms |
| `POST /api/symptoms` | JSON `{"crop", "text"}` (text 1 to 500 characters) | `{"matches": [match_symptoms rows]}`; on -20006 or -20007 also `"fallback": "tap_list"` ([Q-19](../decisions/rules.md#q-19-typed-symptoms-for-a-crop-with-no-data-yet)) |
| `POST /api/recommend` | JSON `{"problem_id", "tank_litres", "days_to_harvest", "water_nearby"}` | `{"treatments": [allowed_treatments rows], "advice": text or null}` |
| `GET /api/check-product?q=` | `q` (1 to 200 characters) | `{"matches": [check_product rows]}` |
| `POST /api/scans` | JSON `{"crop", "chosen_problem_id", "photo_guess", "photo_confidence", "water_nearby"}`; only `crop` is required; `chosen_problem_id` is empty for "None of these" and "Not sure" ([Q-08](../decisions/rules.md#q-08-when-a-scan-is-saved)) | `{"saved": true or false, "mock": ...}` |

- `crop` is `tomato`, `chilli` or `cabbage`. `tank_litres` is a whole number from 1 to 50, `days_to_harvest` is 0, 1, 3, 7 or 14, `water_nearby` is `yes`, `no` or `not_sure`. Anything else returns **422**.

**Database** (`backend/db.py`): python-oracledb in thin mode, TLS without a wallet. One connection pool is made at startup from `DB_USER`, `DB_PASSWORD` and `DB_DSN` (`.env`, template in [env.example](../../env.example)); each request borrows one connection and runs the [call contract](../../db/README.md#call-contract-for-the-backend) queries with bind variables only ([A12](security.md)). Live replies carry `"mock": false`. Rows are passed on unchanged: amounts are not rounded and an empty value (waiting time, dose, amount) stays `null`, never 0 ([D-11](../decisions/rules.md#d-11-doses-come-only-from-the-farei-pdf)).

| Request | Query | Database error |
|---|---|---|
| `POST /api/symptoms` | `match_symptoms(:crop_id, :typed)` | -20006 (crop not loaded; only tomato is) or -20007 (search not set up) → **200** `{"matches": [], "fallback": "tap_list", "mock": false}`: show the tap-the-problem list ([Q-19](../decisions/rules.md#q-19-typed-symptoms-for-a-crop-with-no-data-yet)) |
| `POST /api/recommend` | `allowed_treatments(:problem_id, :days, :water, :litres)`, then `problems.non_chem_advice` for `advice` ([Q-20](../decisions/rules.md#q-20-where-the-no-pesticide-advice-text-comes-from)) | -20001 to -20004 → **422**. No rows (virus, healthy, leaf mould, Septoria, target spot): `treatments` is empty and `advice` holds the no-pesticide advice |
| `GET /api/check-product?q=` | `check_product(:typed)` | none expected; every row is returned in the database order (worst first) |
| `POST /api/scans` | `INSERT INTO scans` with `model_name` (`crop_model.onnx`) and `demo_flag = 'Y'` set by the backend | any error is logged and the reply is **200** `{"saved": false}`: a failed save never breaks the farmer's answer. Until a crop is loaded in `crops` (only tomato is), its scans fail the foreign key and come back `saved: false`. The photo is never stored ([Q-01](../decisions/stack.md#q-01-skip-object-storage-and-select-ai-in-the-prototype)) |

Any other database error returns **500**. A request the screens validate (crop, days, water, tank, text length) is refused with 422 before the database is called.

**Mock replies** (no `DB_` settings in `.env`, e.g. in CI or on a laptop without database access): the app still runs. Replies carry `"mock": true` and fixed values from `data/`. Setting only some of the three `DB_` values stops the app at startup.

- symptoms: two tomato matches whatever is typed; none for other crops
- recommend: answers only `tomato_early_blight` with a 16 L tank and 3 days to harvest (any water answer), and no rows for `tomato_mosaic_virus`; **anything else returns 501**
- check-product: `lindane` is `BANNED`, any other name `UNKNOWN`; under 3 characters, no rows
- scans: nothing is written; the reply is `{"saved": false, "mock": true}`
