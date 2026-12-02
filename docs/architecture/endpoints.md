# Requests between screens and backend

> **Part of:** [Architecture spec](README.md) · **Sections:** A8 · **Implements:** [D-07](../decisions/stack.md), [Q-08](../decisions/rules.md#q-08-when-a-scan-is-saved) · **Read with:** [screens.md](screens.md) (A9), [advice-rules.md](advice-rules.md) (A7), [uml/05 to 11](../uml/README.md)

**At a glance**

- **What it is:** The core farmer requests, farmer session, health check and two root PWA files (A8).
- **In plain words:** The screens call the diagnosis, symptom, recommendation, product-check and best-effort scan-save routes. The backend runs the photo model or calls `advice_pkg` through one connection pool and turns database rows into JSON. Development can use clearly labelled mock replies; production fails closed without the database and required photo model. A phone swaps its random key for a farmer token. Farmers can submit a confirmed report with a validated photo; officers can view the queue, retrieve a photo through an authenticated route and review status through `review_pkg` (#65). One more URL says whether the app and the database answer. The manifest and service worker are served from the site root.
- **Related files:** [screens.md (A9)](screens.md) · [advice-rules.md (A7)](advice-rules.md) · [security.md (A12)](security.md) · [UML 05 to 14](../uml/README.md)

```mermaid
flowchart LR
  S["Screens"] --> D["POST /api/diagnose"]
  S --> Y["POST /api/symptoms"]
  S --> R["POST /api/recommend"]
  S --> C["GET /api/check-product"]
  S --> A["POST /api/scans"]
  S --> N["GET /api/notices"]
  N --> FN["farmer_notices + sources"]
  S --> MC["GET /api/my-crops"]
  MC --> CPN["crop_profiles and crop_notes"]
  A --> SC["scans table"]
  D --> M["diagnose()"]
  Y --> P["advice_pkg"]
  R --> P
  C --> P
  K["Phone key in IndexedDB"] --> F["POST /api/farmer/session"]
  F --> TK["FARMER token"]
  TK --> RP["POST /api/farmer-reports"]
  OFF["Officer token"] --> OQ["GET /api/officer/farmer-reports"]
  OQ --> RV["review_pkg"]
  T["Check before the demo"] --> H["GET /api/health"]
  H --> DB["SELECT 1 FROM dual"]
```

## A8 Requests between screens and backend (proposal)

| Request | Sends | Gets back |
|---|---|---|
| `POST /api/diagnose` | photo, crop | D-34 state and up to 3 possible problems with confidence |
| `POST /api/symptoms` | crop, text | up to 3 problems |
| `POST /api/recommend` | problem_id, tank litres, days to harvest, water within 16 m | allowed and hidden treatments with reasons, amount per tank, waiting times, FAREI page, advice |
| `GET /api/check-product?q=` | product or ingredient name | status |
| `POST /api/scans` | crop, confirmed problem (nullable), model name, top guess and confidence | whether the demo row was saved |
| `GET /api/notices` | — | Current general farmer-service notices with optional crop/locality targeting and source provenance. Expired/superseded notices are excluded; an empty list is valid. Database outage returns 503; no mock content is generated. |
| `POST /api/farmer-reports` | multipart photo, crop, farmer-confirmed problem (validated against that crop in `problems`), description, optional AI candidate/confidence and locality precision; optional `Idempotency-Key` header | `report_id`, `ref`, `NEW`, `Awaiting verification` (201). A repeated key from the same farmer returns the first report: 200, same `ref`, no new row (FARMER). `ai_candidate`, when present, must be a photo-model label; the confirmed problem may also come from the manual list |
| `GET /api/farmer-reports/mine` | — | the caller's own reports, newest first: `ref`, crop, date, short description, status, last update (FARMER) |
| `GET /api/farmer-reports/{ref}` | — | the report, its status `timeline`, the officer's last note and the open NEEDS_INFO request; another farmer's `ref` is 404 (FARMER) |
| `POST /api/farmer-reports/{ref}/reply` | JSON `body`, 1 to 1000 characters | 201 and the updated detail; 409 unless the status is NEEDS_INFO and the officer is still waiting for the answer (FARMER) |
| `GET /api/my-crops` | — | current farmer's crop profiles with their dated notes (FARMER) |
| `POST /api/my-crops` | crop id, optional nickname, locality and owned farm id | new profile with Oracle date added (201, FARMER) |
| `POST /api/my-crops/{profile_id}/notes` | JSON `note_text`, 1 to 2,000 characters | saved note and Oracle timestamp (201, FARMER); another farmer's profile is 404 |
| `GET /api/officer/farmer-reports` | — | review queue without farmer owner hashes or object names (OFFICER / DATA_REVIEWER / ADMIN) |
| `GET /api/officer/farmer-reports/{report_id}/photo` | — | private photo stream (OFFICER / DATA_REVIEWER / ADMIN) |
| `POST /api/officer/farmer-reports/{report_id}/review` | form `decision`, optional `notes` | updated report and review history; illegal transition is 409 (OFFICER / DATA_REVIEWER / ADMIN) |

The non-API install files are `GET /manifest.webmanifest` (`application/manifest+json`) and
`GET /sw.js` (`text/javascript`, with `Cache-Control: no-cache`). The service worker caches only
the generated HTML, CSS, JavaScript and app icons. Requests at `/api` or below `/api/` always go
to the network and are never read from or written to a cache.
The frontend also sends every API fetch with `cache: "no-store"`, including the GET product
check, so the browser's own HTTP cache cannot supply an old legal or treatment answer.
Before `frontend/dist` has been built, the two PWA file routes return 404 rather than a
server error.

**Upload errors** on `POST /api/diagnose`: **413** if the photo is over 8 MB, **415** if it is unreadable or not JPEG, PNG or WebP ([A12](security.md)). The route accepts at most 30 requests per client IP in each 60-second window by default; the 31st receives **429** with `Retry-After: 60`. Before upload, the frontend sends files unchanged only when both dimensions are at most 1024 px and the file is at most 500 KB. Otherwise it resizes the whole image to a longest side of at most 1024 px, preserves aspect ratio, and encodes JPEG at quality 0.85 (reducing dimensions further if needed to stay under 500 KB). If the browser cannot decode or encode the image, it sends the original for normal server validation.

**Shapes** (`backend/app.py`). Field names inside the lists are the `advice_pkg` columns in the [call contract](../../db/README.md#call-contract-for-the-backend).

**Weather context (#82 Part 1):** `GET /api/weather` is the only frontend weather source; the browser never calls Open-Meteo directly. The same-origin farmer-app route is public and does not require a FARMER token: it returns only general environmental context, not farmer-owned records. The card shows current temperature (°C), rain (mm), humidity (%), wind (m/s), up to three short-forecast entries, locality label, last-updated time and provider attribution. The card treats these values as context only, never as a cause or treatment recommendation. It requests with `cache: "no-store"` and a 10-second timeout; HTTP errors, network failures, timeouts or malformed replies show “Weather unavailable”, never an old reading. The response contract expected by the card is:

```json
{
  "location_label": "string",
  "observed_at": "ISO-8601 string",
  "current": {
    "temperature_c": "number|null",
    "precipitation_mm": "number|null",
    "humidity_pct": "number|null",
    "wind_m_s": "number|null",
    "condition": "string|null"
  },
  "forecast": [{ "label": "string", "temperature_c": "number|null", "precipitation_mm": "number|null" }],
  "source": { "name": "string", "url": "string|null" }
}
```

The #70 route must return **503** when its provider is unavailable or its observation is older than the freshness limit agreed and documented by the #70 owner; it must not serve an old cached observation. The #70 owner must document that maximum age in the route contract. The frontend shows “Weather unavailable” for 503. This is the frontend contract for #70 to implement; it is not evidence that the backend route already exists.



| Request | Request body | Reply |
|---|---|---|
| `POST /api/diagnose` | form fields `photo` (file), `crop` | `{"state": "SUPPORTED|LOW_CONFIDENCE|AMBIGUOUS|UNSUPPORTED", "suggestions": [{"problem_id", "confidence"}], "model_name": string or null}`: best first, confidence 0 to 1; an unsupported / empty result asks for typed symptoms |
| `POST /api/symptoms` | JSON `{"crop", "text"}` (text 1 to 500 characters) | `{"matches": [match_symptoms rows]}`; on -20006 or -20007 also `"fallback": "tap_list"` ([Q-19](../decisions/rules.md#q-19-typed-symptoms-for-a-crop-with-no-data-yet)) |
| `POST /api/recommend` | JSON `{"problem_id", "tank_litres", "days_to_harvest", "water_nearby"}` | `{"treatments": [allowed_treatments rows], "advice": text or null}` |
| `GET /api/check-product?q=` | `q` (1 to 200 characters) | `{"matches": [check_product rows]}` |
| `POST /api/scans` | JSON `{"crop", "chosen_problem_id", "model_name", "photo_guess", "photo_confidence", "water_nearby"}`; choice metadata fields may be null | `{"saved": true|false, "mock": true|false}`. Called once after a photo choice (Q-08), never with photo bytes. `chosen_problem_id` and `photo_guess` must start with the crop id, else 422 |
| `GET /api/weather` (#70) | No request body; locality is resolved by the backend; no FARMER token | Current conditions, short forecast, `observed_at`, source attribution and normalised metric units (see Weather context below) |

- **Source and verification** ([#58](https://github.com/raghavburtony-creator/MDX-ORACLE/issues/58), D-32): `backend/db.py` adds three fields to every `treatments` row and every `check-product` match, in database and mock replies:
  - `source`: `{"title", "page"}`, or `null`. `page` is the printed FAREI page of a treatment; a product match has no page (`null`).
  - `verification`: the row's status; a missing or unexpected value is `UNKNOWN`, so a database without the new columns never reads as checked.
  - `verification_label`: `Checked` (only `VERIFIED`), `Not yet checked`, or `Status not confirmed` (verification `UNKNOWN`, and every product whose status is `UNKNOWN`). The checker's name is never sent. Check my product reads `source` and `verification` to choose its wording ([A9](screens.md)) but doesn't show `verification_label`. The farmer result screen shows the source and verification state on every treatment card (#72); `UNKNOWN` never appears as checked.
  - A product `status` of `RECOMMENDED` is passed on only when its verification is `VERIFIED`; otherwise the reply says `UNKNOWN` ([D-38](../decisions/rules.md#d-38-check-my-product-recommends-only-checked-rows)). `BANNED`, `PHASE_OUT` and `RESTRICTED` are never changed. So a database without the #58 scripts shows no product as Recommended.
- `crop` is `tomato`, `chilli` or `cabbage`. `tank_litres` is a whole number from 1 to 50, `days_to_harvest` is 0, 1, 3, 7 or 14, `water_nearby` is `yes`, `no` or `not_sure`. Anything else returns **422**.

**Scan persistence** ([Q-08](../decisions/rules.md#q-08-when-a-scan-is-saved), `backend/db.py`): the frontend calls `POST /api/scans` only after the farmer chooses "This one", "None of these" or "Not sure". The first stores the selected `chosen_problem_id`; the latter two send it as null. The model name, top photo guess and confidence describe the diagnosis. `demo_flag` is set to `Y` by the backend, and `photo_object_name` is omitted so no photo is retained. The request is best-effort: no database gives `{"saved": false, "mock": true}`; any insert or connection failure is safely logged and returns `{"saved": false, "mock": false}` with HTTP 200, so the farmer can continue. The save runs once per scan and does not delay or gate the advice flow.

**Farmer session and token** ([#77](https://github.com/raghavburtony-creator/MDX-ORACLE/issues/77) parts 1 and 3; `backend/auth.py`, `backend/routes/farmer.py`). No accounts: the phone holds a random key and swaps it for a token ([A12](security.md)).

| Request | Request body | Reply |
|---|---|---|
| `POST /api/farmer/session` | JSON `{"key"}`: the phone's 128-bit random key as 32 characters, `0`-`9` and `a`-`f` | `{"token", "expires_in"}`: a FARMER token and its lifetime in seconds (86400, 24 hours), sent with `Cache-Control: no-store` |

- Farmer routes take the token in the header `Authorization: Bearer <token>`. **401** (with `WWW-Authenticate: Bearer`): no bearer token, or one that is changed, expired or not signed by this server; send the key again for a new one. **403**: a signed token with another role.
- A badly formed key or body returns **422** with a fixed message that never repeats what was sent. A body that can't be decoded as text returns **400**, which doesn't repeat it either.
- **503** `{"detail": "Farmer sign-in is not set up on this server."}`: `TOKEN_SIGNING_KEY` is missing or shorter than 32 characters. The session route, and a farmer route that receives a bearer token, answer this; the other requests keep working.
- The session route needs no database and its reply has no `mock` flag.
- The phone makes the key on first open and `frontend/src/farmer-session.ts` sends the key and the token ([uml/13](../uml/13-sequence-farmer-session.md)).
- **Farmer report submission (#65):** `POST /api/farmer-reports` requires a FARMER token and a farmer-confirmed problem. The multipart photo is revalidated as JPEG, PNG or WebP up to 8 MB, then stored through the private storage interface; only its opaque object name and content type are kept in Oracle. The report starts as `NEW` and the reply says `Awaiting verification`. Location precision is `LOCALITY` or `UNKNOWN`; no GPS coordinates are accepted. The route stores the token's owner hash and never accepts an owner id from the client.

**Officer review (#65):** the queue and photo route require OFFICER, DATA_REVIEWER or ADMIN. The queue omits owner hashes and object names. Review decisions call `review_pkg`; invalid transitions return 409 and missing reports return 404. The package writes reviewer id, role, timestamp, previous status, decision and notes in `report_reviews`. Allowed transitions: NEW → UNDER_REVIEW / NEEDS_INFO / VERIFIED / REJECTED; UNDER_REVIEW → NEEDS_INFO / VERIFIED / REJECTED; NEEDS_INFO → UNDER_REVIEW / VERIFIED / REJECTED (NEEDS_INFO → NEEDS_INFO is refused: an officer sets UNDER_REVIEW before asking again); VERIFIED → RESOLVED. REJECTED and RESOLVED are terminal. `RESOLVED` cannot be applied directly to NEW.

**My Reports (#78):** the three farmer routes filter every query by the token's owner hash. A `ref` that is not the caller's, has the wrong year or is malformed is **404**, never 403, so existence is not leaked. The reference is `R-<year>-<report number, 6 digits>`, worked out from the report and not stored. `Idempotency-Key` is 8 to 64 letters, digits or hyphens (else 422) and is unique per farmer: a repeat returns the first report before the photo is read or stored, and two sends that race are settled by the unique index (ORA-00001). The `timeline` lists the submission, each officer decision (status, date, note) and each farmer reply in time order; it never shows the reviewer id, owner hash, object name or the AI candidate. A reply is written only while the status is NEEDS_INFO and only once per officer request (both checks are part of the INSERT; a second reply is 409 until the officer asks again, so one farmer cannot flood the officer's view), and it never changes the status: only `review_pkg` does, and the officer moves the report on. Without database settings the three routes still answer with one sample report flagged `"mock": true`; a reply then writes nothing. Like the other development fixtures (D-33) these replies carry both `mock: true` and `demo: true`. All dates on these routes are UTC and end in `Z`, so a phone in Mauritius shows them in local time. Failures log only the error type and Oracle number, never an answer, a description or a key.

**My Fields (#169):** the frontend uses the existing #61 owner-scoped `GET /api/farms`, `GET /api/farms/{farm_id}/fields`, `GET /api/fields/{field_id}` and `GET /api/fields/{field_id}/history` routes, plus `POST /api/farms` and `POST /api/farms/{farm_id}/fields` for registration. Every call uses the existing authenticated farmer fetch; the backend derives ownership from the signed FARMER token and returns 404 for foreign records. The history response also contains treatment records, but the My Fields client deliberately projects only crop cycles, general observations, activities and harvests; it never displays treatment records. No backend route or schema change is introduced by #169.

**My Crops (#167):** the three routes reuse `crop_profiles` and `crop_notes` from `db/07_farm.sql`; they do not add tables. `GET /api/my-crops` filters profiles by the signed FARMER token's owner hash and returns each profile with its notes newest first. `POST /api/my-crops` accepts only supported crop ids and optional nickname/locality; when `farm_id` is supplied, the backend first verifies that the farm belongs to the same owner. `POST /api/my-crops/{profile_id}/notes` checks profile ownership before inserting the trimmed note. Note text is 1–2,000 characters, and `noted_at` is Oracle's `SYSTIMESTAMP`, not a client timestamp. A foreign or missing profile/farm returns **404**; malformed input returns **422**. The frontend also reads the existing owner-scoped `GET /api/farms` route only to offer the optional farm link. These routes return **503** when the database is unavailable and never substitute sample crop records. They accept no GPS coordinates and expose neither owner hashes nor device keys.

**Advice-only screen routing (#90):** healthy and no-FAREI-treatment problems are handled locally and do not call `POST /api/recommend`. Virus problems skip the three taps but call `POST /api/recommend` with neutral required fields only to read `problems.non_chem_advice` (Q-20). An empty reply or a request failure still shows the local fallback "Contact FAREI for non-chemical steps." and a "Start again" action. Treatment-row counts are never shown because returned rows may be hidden by legal or harvest rules (D-15).

### Platform routes planned by A21

The following routes extend the five farmer-facing core requests. Routes marked planned are not evidence of a deployed implementation; each child issue owns its final request/response schema.

| Route | Access | Purpose |
|---|---|---|
| `GET /api/data-quality` | OFFICER / DATA_REVIEWER / ADMIN | Read `dq_summary` and drill-down records |
| `GET /api/knowledge/search` | OFFICER / DATA_REVIEWER / ADMIN | Search approved, page-aware knowledge chunks |
| `POST /api/knowledge/ask` | OFFICER / DATA_REVIEWER / ADMIN | Ask the retrieval-grounded knowledge assistant |
| `POST /api/analytics/ask` | OFFICER / DATA_REVIEWER / ADMIN | Run one controlled, read-only analytics query |
| `GET /api/weather` | Public same-origin farmer app; no FARMER token | Return general environmental context, never treatment advice |

Role checks are enforced in the backend, not by hiding UI controls. Analytics uses a restricted allow-list of views; the assistant cites retrieved chunks only. Detailed privacy, status and data contracts are in [A21](expansion.md).

**Database** (`backend/db.py`): python-oracledb in thin mode, TLS without a wallet. One connection pool is made at startup from `DB_USER`, `DB_PASSWORD` and `DB_DSN` (`.env`, template in [env.example](../../env.example)); each request borrows one connection and runs the [call contract](../../db/README.md#call-contract-for-the-backend) queries with bind variables only ([A12](security.md)). Live replies carry `"mock": false`. The database's values are passed on unchanged (the source and verification fields above are added): amounts are not rounded and an empty value (waiting time, dose, amount) stays `null`, never 0 ([D-11](../decisions/rules.md#d-11-doses-come-only-from-the-farei-pdf)).

| Request | Query | Database error |
|---|---|---|
| `POST /api/symptoms` | `match_symptoms(:crop_id, :typed)` | -20006 (crop not loaded; only tomato is) or -20007 (search not set up) → **200** `{"matches": [], "fallback": "tap_list", "mock": false}`: show the tap-the-problem list ([Q-19](../decisions/rules.md#q-19-typed-symptoms-for-a-crop-with-no-data-yet)) |
| `POST /api/recommend` | `allowed_treatments(:problem_id, :days, :water, :litres)`, then `problems.non_chem_advice` for `advice` ([Q-20](../decisions/rules.md#q-20-where-the-no-pesticide-advice-text-comes-from)) | -20001 to -20004 → **422**. No rows (virus, healthy, leaf mould, Septoria, target spot): `treatments` is empty and `advice` holds the no-pesticide advice |
| `GET /api/check-product?q=` | `check_product(:typed)` | none expected; every row is returned in the database order (worst first) |
| `POST /api/scans` | one fixed `INSERT INTO scans` with bind variables and `demo_flag = 'Y'` | best-effort only; failures return HTTP 200 with `saved: false` and do not affect the farmer's answer |

**Database not reachable** ([#42](https://github.com/raghavburtony-creator/MDX-ORACLE/issues/42), [#55](https://github.com/raghavburtony-creator/MDX-ORACLE/issues/55)): on `symptoms`, `recommend` and `check-product`, when the pool cannot give a connection in time, the connection fails or drops (`DPY-4005`, `DPY-4011`, `DPY-6xxx`, and the Oracle instance-down and network errors listed in `backend/db.py`) or the database host name cannot be looked up (`socket.gaierror`, which the driver does not wrap), the reply is **503** `{"detail": "Database not reachable. Please try again."}`. The text never holds a DSN, user or error detail ([A12](security.md)). It is never replaced by mock data: mock replies are only for "no `DB_` settings". The screens' own wording is the frontend's. Each such 503 writes one warning to the server log, `Database not reachable (<code>)`, where the code is the `DPY-` or `ORA-` number or `name lookup failed`; the line holds no DSN, host, user, password or driver message.

Any other database error returns **500**. A request the screens validate (crop, days, water, tank, text length) is refused with 422 before the database is called.

**Health check** (not used by the screens): `GET /api/health` sends nothing and always returns **200** `{"app": "ok", "database": "ok" | "down" | "mock"}`. `ok`: `SELECT 1 FROM dual` worked on a pooled connection. `down`: borrowing the connection or running the query failed, within the pool's own timeouts (5 s to connect, 5 s to wait for a free connection; no separate limit on the query). `mock`: no `DB_` settings. The reply never holds a DSN or error text ([A12](security.md)).

**Mock replies and environment:** `APP_ENV` defaults to `production`. Set it to `development` explicitly to enable fixed fixture replies; each such reply carries both `"mock": true` and `"demo": true`. In development, `POST /api/diagnose` still runs the committed local ONNX photo model; its reply carries `"demo": true` (not `"mock": true`) so the screen identifies it as an unverified prototype result. Typed symptoms, product lookup and the supported early-blight recommendation use fixed demo fixtures without a database. `GET /api/health` reports `database: "mock"`. In production, missing or partial database settings, or missing `ml/models/crop_model.onnx` / `labels.json`, stop startup. Production never falls back to mock, stale or fabricated agricultural responses.

**CORS:** `CORS_ORIGINS` is a comma-separated allow-list of exact `http://` or `https://` origins. An empty list permits same-origin use only; wildcard origins and paths are rejected. Preflight requests from an unlisted origin are refused.

**Rate limit:** `RATE_LIMIT_PER_MINUTE` defaults to `30` and applies to `POST /api/diagnose` and `POST /api/scans` (each route counted separately) per client IP over a 60-second rolling window. When the socket peer is listed in `TRUSTED_PROXY_IPS`, the backend reads `X-Forwarded-For` from that trusted proxy only and scans right to left, skipping trusted proxy hops. Untrusted peers cannot choose their own key with a forged header. For same-VM Caddy, configure `TRUSTED_PROXY_IPS=127.0.0.1,::1`; keep Uvicorn bound to loopback. The limiter is process-local; run one backend worker for the configured per-IP guarantee.

- symptoms: two tomato matches whatever is typed; none for other crops
- recommend: answers only `tomato_early_blight` with a 16 L tank and 3 days to harvest (any water answer), and no rows for `tomato_mosaic_virus`; **anything else returns 501**
- check-product: `lindane` is `BANNED`, any other name `UNKNOWN`; under 3 characters, no rows


## Farmer-owned farm and field API (Issue #61)

These routes require `Authorization: Bearer <FARMER token>`. The owner id is taken only from the signed token; clients cannot submit or override it. A farm or field belonging to another farmer returns **404**, avoiding disclosure that the record exists. When the database pool is absent, these routes return **503** rather than demo or mock records.

| Method and path | Request | Reply |
|---|---|---|
| `GET /api/farms` | — | `{"farms":[...]}`, current farmer's farms only |
| `POST /api/farms` | `{"name","locality?","notes?"}` | **201**, created farm |
| `GET /api/farms/{farm_id}` | — | owned farm or **404** |
| `PATCH /api/farms/{farm_id}` | same farm fields | updated farm or **404** |
| `DELETE /api/farms/{farm_id}` | — | **204** or **404**; FK constraints prevent deleting a farm with dependent records |
| `GET /api/fields` | — | all fields in the current farmer's farms |
| `POST /api/fields` | `{"farm_id","name","locality?","location_precision?","notes?"}` | **201**, only when the farmer owns the farm |
| `GET /api/farms/{farm_id}/fields` | — | fields in an owned farm |
| `POST /api/farms/{farm_id}/fields` | `{"name","locality?","location_precision?","notes?"}` | **201**, created field |
| `GET /api/fields/{field_id}` | — | owned field or **404** |
| `PATCH /api/fields/{field_id}` | same field fields | updated field or **404** |
| `DELETE /api/fields/{field_id}` | — | **204** or **404** |
| `GET /api/fields/{field_id}/history` | — | read-only crop cycles, observations, activities, treatment records and harvests |

Field location precision is currently `LOCALITY` or `UNKNOWN`; no coordinates are accepted. Sourced locality geometry (#62) is not built (D-42). The history route first verifies field ownership, then returns records joined through that field. Crop profiles and dated notes are represented in the schema for #82; this issue does not expose a second crop-note workflow.


### Environmental context (#70)

`GET /api/weather` fetches fresh Open-Meteo current conditions and a short forecast through the backend. It returns location label, ISO observation time, current temperature (°C), precipitation (mm), humidity (%) and wind (m/s), up to three forecast entries, and Open-Meteo attribution. Missing configuration, provider errors and observations older than three hours return 503; the frontend then displays “Weather unavailable” and never falls back to an old reading. `GET /api/weather/history?days=7` reads cached observations only (1–30 days). Both replies are labelled Context. Weather is not a cause, diagnosis or treatment input.

Set `WEATHER_LOCALITY`, `WEATHER_LATITUDE` and `WEATHER_LONGITUDE` on the server. Coordinates are explicit deployment configuration, not inferred from locality text. The server needs outbound HTTPS access to `api.open-meteo.com`. The Open-Meteo API is free for non-commercial use and attribution is required; see [NOTICE.md](../../NOTICE.md).


### Regional satellite rainfall context (Issue #171)

`GET /api/environment/context` is a public, read-only regional context endpoint. It reads only the deployment's existing `WEATHER_LOCALITY`, `WEATHER_LATITUDE` and `WEATHER_LONGITUDE`; no farmer ID, field ID, farmer GPS or client-supplied point is accepted. The NASA bearer token is read only from server-side `NASA_EARTHDATA_TOKEN`. The provider calls Giovanni's time-series service for `GPM_3IMERGDE_07_precipitation` and stores each daily observation in the existing `env_observations` cache with an idempotent MERGE, retrieval timestamp and grid resolution. No source registry, geometry, spatial key or coordinate column is added.

A configured, validated reply has `status` `AVAILABLE` or `DELAYED`; `UNAVAILABLE` is an explicit HTTP 200 state with no calendar values when the token, reference coordinates, provider, or source metadata is missing or invalid. Never substitute Open-Meteo, another provider or synthetic data. The response includes `location_label`, `context_label`, `period`, `latest_observation_at`, `retrieved_at`, `quality`, `source` (product, version, URL, unit, spatial resolution and latency target), `coverage`, `calendar` and `monthly_comparison`.

The daily series is the NASA satellite-derived daily mean precipitation rate in **mm/day**, not a gauge measurement. A valid zero is retained as zero; missing days are null with `MISSING` status and are not filled with zero. The calendar covers the latest 365 daily observations. Monthly totals are formed only from complete months with at least 90% daily coverage; historical Q1/median/Q3 and anomaly comparisons are emitted only when at least three prior years meet the same coverage test. No anomaly or summary is inferred from incomplete months. The display calls the point a regional grid estimate (~0.1° / 10 km), not a farm or field reading.

Run `db/15_env.sql` and then `db/check_env.sql` to add and verify the nullable `retrieved_at` and `spatial_resolution` metadata columns. Set `NASA_EARTHDATA_TOKEN` on the server alongside the existing weather reference settings; never expose it in the frontend or commit a real token. NASA's IMERG data are freely available with source acknowledgement; cite the Early Daily V07 product (DOI `10.5067/GPM/IMERGDE/DAY/07`) and see [NOTICE.md](../../NOTICE.md).
