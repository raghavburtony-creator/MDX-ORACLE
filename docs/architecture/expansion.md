# Platform expansion

> **Part of:** [Architecture spec](README.md) · **Sections:** A21–A21.13 · **Implements:** [D-27 to D-35](../decisions/README.md) · **Read with:** [overview.md](overview.md) (A1–A2), [user-flow.md](user-flow.md) (A3), [screens.md](screens.md) (A9), [database.md](database.md) (A6), [endpoints.md](endpoints.md) (A8), [dashboard.md](dashboard.md) (A10), [security.md](security.md) (A12)

**At a glance**

- **What it is:** The governed platform spec (A21), including the active farmer app and report-follow-up contract. D-42/D-45 keep the active build bounded; D-45 retires My Crops, My Fields and NASA rainfall from the farmer application.
- **In plain words:** Oracle governs information and protects reports; farmers use four tabs to report, follow their own reports and get help, while officers review evidence.
- **Related files:** [decisions](../decisions/README.md) · [user-flow.md (A3)](user-flow.md) · [screens.md (A9)](screens.md) · [database.md (A6)](database.md) · [endpoints.md (A8)](endpoints.md) · [dashboard.md (A10)](dashboard.md) · [security.md (A12)](security.md)

```mermaid
flowchart LR
  SRC["Sources + verification"] --> DB["Governed Oracle data"]
  FARMER["Farmer PWA: Home / Report / My Reports / Help"] --> FARM["Owner-scoped farmer reports"]
  FARM["Farms, fields, reports"] --> DB
  DB --> V["Read-only views"]
  V --> APEX["Public residue page (D-41)"]
  ENV["Weather context"] --> DB
```

## A21 Platform expansion

**Purpose:** extend the crop-diagnosis prototype into a provenance-aware agricultural decision-support and monitoring platform for Mauritius. AI identifies; Oracle verifies, stores, governs and explains. The farmer confirms a problem; database rules remain the only source of product choice, dose and waiting-time results.

**Status:** this is a specification, not a statement that the expansion is deployed. Under [D-42](../decisions/scope.md#d-42-the-4-december-build-is-the-whole-project) there is no roadmap after the pitch: the 4 December build in [A1.1](overview.md#a11-prototype-scope-what-we-actually-build-by-4-dec) is the whole project. Sections A21.3 to A21.9 are **not built** and stay only as a record; the remaining sections are tracked by their own issues.

**Architecture boundary:** keep the existing FastAPI application and Oracle database. Extend them with governed tables, service modules, protected object storage and APEX pages. Do not split the application into microservices or duplicate the existing `advice_pkg`, farmer API or symptom-search implementation.

### A21.1 Provenance and verification

Create a `sources` registry with a stable `source_id`, title, publisher, document type, source document, version, publication/effective dates, supersession details, verification status, verifier, verification time and notes. Link every authoritative row in `treatments`, `substance_status`, `problems` and `residue_samples` to its source and verification metadata. Residue records also retain their source URL. Scans and residue samples carry `data_source` and `demo_flag`, so demonstration data cannot be mistaken for official records.

Use `VERIFIED`, `UNDER_REVIEW`, `SUPERSEDED`, `UNVERIFIED` and `UNKNOWN`. Only a person who checked a row against its source may mark it VERIFIED. An UNVERIFIED or UNKNOWN record is not safe, approved or recommended; never imply otherwise. A source change or replacement remains traceable. Seed sources include the FAREI Guide Agricole 2019 PDF, the DCC Act banned list, the DCCB phase-out list and each Ministry Pesticides Regulatory Office residue report. Establish the first verified examples for tomato early blight and whitefly against their cited source pages; do not extend VERIFIED status to unreviewed rows.

### A21.2 Farm and field model

`crop_profiles` and `crop_notes` in the existing `db/07_farm.sql` migration support My Crops (#167): a farmer creates a crop profile and records general dated notes against that profile. This is a lightweight record, not activity tracking, a diagnosis or treatment history. Profiles and notes are always owner-scoped; an optional farm association must belong to that same farmer.

Add an optional farmOS-inspired hierarchy: `farms`, `fields`, `crop_cycles`, `observations`, `activities`, `treatment_records` and `harvests`. Link records with foreign keys and enforce ownership in the API: a farmer sees only their own farms, fields and related history. This is supporting context and read-only history, not a general farm-management product.

Do not add bookkeeping, finance, inventory, task scheduling or a calendar. The optional farmOS adapter in `backend/connectors/` maps farmOS JSON:API payloads into this model rather than becoming a second source of truth.

**Issue #71 connector boundary:** `FARMOS_URL` absent or blank means no connector is constructed. A valid HTTP(S) URL constructs the adapter, but does not start a client, make a request, sync data or write to Oracle. The adapter accepts an already-fetched JSON:API document. Root `asset--land` resources map to `farms`; child land assets map to `fields`; supported `asset--plant` resources map to `crop_cycles`; and `log--observation` resources linked to a mapped plant map to `observations`. Only explicit locality text produces `location_precision = LOCALITY`; otherwise it remains `UNKNOWN`. Coordinates and geometry are not inferred or imported.

The mapper keeps upstream identifiers as `source_id`, `farm_source_id`, `field_source_id` and `cycle_source_id` references. These are not Oracle identity keys: a future importer must resolve them to local foreign keys and supply the authenticated farmer's owner id. Crop-cycle status is derived from a valid end date; an end date earlier than the start date is cleared with a warning. Observations without a valid source timestamp are skipped with a warning so the database default cannot invent an import-time observation. Mapped free text is capped to the target Oracle column widths and truncation is reported in warnings. Unsupported crops, missing relationships and incomplete records are reported as mapping warnings rather than guessed. The checked-in JSON:API fixture is sanitized test data; it is not a live farm record.

### A21.3 Spatial data and location precision

**Not built ([D-42](../decisions/scope.md#d-42-the-4-december-build-is-the-whole-project); #62 closed as not planned).** Kept as a record only.

Use sourced district and locality boundaries in Oracle Spatial (`SDO_GEOMETRY`) with spatial indexes. Store `locality_id` and `location_precision` on relevant samples, reports and fields. Precision values are `EXACT`, `APPROXIMATE`, `LOCALITY` and `UNKNOWN`. EXACT requires measured coordinates; never infer or invent coordinates. Unmatched locality names stay UNKNOWN and are listed for review. Auction and supermarket samples have UNKNOWN farm location.

Officer-facing privacy views expose locality-level aggregates only and no farmer identity. GPS is not collected by default. The farmer's existing 16 m water question remains a separate answer; Spatial does not replace it or create a legal spraying buffer distance.

### A21.4 Knowledge corpus and Vector Search

**Not built ([D-42](../decisions/scope.md#d-42-the-4-december-build-is-the-whole-project); #64 closed as not planned).** Kept as a record only.

Keep the existing symptom Vector Search use case separate. Add a second corpus for approved agricultural documents, including the FAREI 2019 PDF and Ministry residue reports. Store document metadata in `knowledge_documents` and page-aware chunks in `knowledge_chunks`; each chunk carries its document, page, section, source, version and verification status, with an embedding and vector index.

Only VERIFIED or UNDER_REVIEW documents are searchable. Every search result returns the document, page, section, source, version and status. Do not ingest copyrighted or unapproved material into the repository; source files and licences remain governed by the data-handling rules.

### A21.5 Officer knowledge assistant

**Not built ([D-42](../decisions/scope.md#d-42-the-4-december-build-is-the-whole-project); #68 closed as not planned).** Kept as a record only.

Provide an officer-only retrieval assistant over the knowledge corpus. Answers may use only retrieved chunks. Each citation must identify a chunk actually retrieved for that request; reject an answer rather than return a fabricated or unresolvable citation. When no suitable chunk is found, answer: **“No approved source covers this.”**

The assistant does not answer farmers, invent facts or override the treatment engine. Any dose, re-entry or pre-harvest question is answered from `advice_pkg` and its FAREI page, never generated text.

### A21.6 Natural-language analytics

**Not built ([D-42](../decisions/scope.md#d-42-the-4-december-build-is-the-whole-project); #69 closed as not planned).** Kept as a record only.

Offer officer analytics through Oracle Select AI where available, using a profile restricted to approved `v_*` views. The controlled fallback has the same read-only contract and needs its own connecting account that can SELECT only from allow-listed views (decision pending: `analytics_ro` has no `CREATE SESSION`).

Before execution, reject anything except one SELECT statement against an allowed view. Reject DML, DDL, multiple statements and non-allow-listed objects. Apply a statement timeout and a maximum of 200 returned rows. Return the SQL, rows, a plain-language explanation and drill-down keys. Natural-language input never receives write permissions or direct access to production tables.

### A21.7 Staged data ingestion

**Not built ([D-42](../decisions/scope.md#d-42-the-4-december-build-is-the-whole-project); #63 closed as not planned).** Kept as a record only.

External residue reports, legal lists and future feeds enter staging tables first. Keep batch metadata and row-level issues, then use `ingest_pkg.validate` and `ingest_pkg.promote`; only promote may move accepted rows into production tables.

Validation flags missing sources, duplicates, invalid dates, unknown crops, unknown products or chemicals, missing locations, inconsistent units, invalid legal statuses and conflicting records. Each check needs a failing test fixture. Copy official `above_limit` and `not_recommended` flags from the published report; do not recalculate or reinterpret them during ingestion. Every promoted row keeps its provenance and review history.

### A21.8 Data quality and drill-down

**Not built ([D-42](../decisions/scope.md#d-42-the-4-december-build-is-the-whole-project); #66 closed as not planned).** Kept as a record only.

Expose a `dq_summary` view with per-table totals and counts for verified, unverified, under-review, missing-source, missing-location, unknown-product, duplicate-candidate and invalid-value records. `dq_records` identifies the underlying record and issue for each count. The officer-only `/api/data-quality` route and APEX page use these governed views.

Every summary count must equal the matching records available for drill-down. Make gaps visible; do not silently drop UNKNOWN or UNVERIFIED rows or present a quality score as evidence that a treatment is safe.

### A21.9 APEX officer application

**Dropped by [D-41](../decisions/scope.md#d-41-one-dashboard-the-public-residue-page), 1 Dec 2026.** The project has one dashboard: the public residue page (A10, D-39). The seven-page officer app (National Overview, Monitoring Explorer, Geographic Monitor, Farmer Reports and review, Knowledge Centre, Data Quality, Source Registry) is not built; issue #73 is closed as not planned.

The report workflow still uses NEW, UNDER_REVIEW, NEEDS_INFO, VERIFIED, REJECTED and RESOLVED. Only role-authorized transitions through `review_pkg` are permitted (D-31). Those officer routes have no APEX screen.

### A21.10 Environmental data as context only

Use an `EnvironmentalDataProvider` interface so weather and other environmental providers can be swapped without changing consumers. Open-Meteo remains the current-weather provider and its existing routes and card are unchanged. Under [D-44](../decisions/scope.md#d-44-nasa-gpm-rainfall-is-a-narrowly-approved-d-42-exception), #171 adds one NASA GPM IMERG Early daily precipitation time series to the My Fields overview. It uses the existing deployment-configured reference latitude, longitude and locality; no farmer GPS or inferred coordinates are permitted. The NASA request requires a server-side Earthdata token. Missing credentials, configuration, coverage, invalid metadata or provider errors produce an explicit unavailable state—never Open-Meteo substitution or fabricated values.

Cache observations in the existing `env_observations` table with locality text, observation time, source, metric, value, unit, quality and location precision. The additive metadata columns record retrieval time and product spatial resolution. Locality remains plain text: do not add `locality_id`, geometry or coordinate columns. GPM IMERG daily precipitation is displayed as a satellite-derived regional grid estimate at 0.1° (about 10 km), in mm/day. The single configured grid point is not a locality-wide average and does not represent a registered field. No regional map or raster is rendered from one point. Every view shows the product, observation period, retrieval time, resolution, data quality, missing coverage and a text alternative.

The approved #171 scope is rainfall only. SMAP soil-moisture, NDVI, spatial aggregation and all other closed A21 work remain out of scope unless separately decided. Baseline comparisons are suppressed unless enough complete historical observations exist; missing days are never treated as zero. Never label delayed observations as current.

Weather and satellite data are background context only. They never name a cause, choose a product, change a dose or produce spray advice. Do not claim that weather or rainfall caused a disease or residue finding.

### A21.11 Security, roles and production behaviour

Use the application roles `FARMER`, `OFFICER`, `DATA_REVIEWER` and `ADMIN`. Officer access is authenticated; an administrator issues officer accounts rather than exposing public self-registration. Backend routes enforce role checks. A FARMER token cannot call officer routes. Farmer ownership checks keep one farmer's records private from another.

Use signed HMAC tokens; the signing key and all credentials stay in `.env`, never in Git or logs. Keep the regular app database account separate from `analytics_ro`; the latter has SELECT on approved `v_*` views only and no INSERT, UPDATE, DELETE or DDL privileges. Store report photos through a storage interface in a private OCI Object Storage bucket, accessed by the server's instance principal; do not publish bucket objects.

Set `APP_ENV=development` or `production` (production fail-closed and development mock labels are implemented under #59). Restrict CORS to configured origins and apply an in-process per-IP rate limit returning 429 when exceeded (#59). The upload contract implemented under #59 is JPEG, PNG or WebP, at most 8 MB, decoded with Pillow before processing or storage. Reject invalid or oversized files before model inference or storage.

### A21.12 Photo AI states and evaluation

The implemented response for every photo diagnosis returns an explicit state (#60). `UNSUPPORTED` currently covers a crop outside the model or an empty model result; the separate CLIP leaf gate is integrated behind `LEAF_GATE_ENABLED` (#106, D-37), but remains off until the team dataset is evaluated and VM resource checks pass; it stays off for the 4 December prototype (D-37, amended 1 Dec 2026). Until then unrelated photos are not reliably rejected. `SUPPORTED` requires top-1 confidence at least 0.75 and a top-1/top-2 margin at least 0.15. A margin below 0.15 is `AMBIGUOUS` (including when the top-1 score is also below 0.75); otherwise a top-1 score below 0.75 is `LOW_CONFIDENCE`. These thresholds are assumptions and must be recorded and evaluated, not presented as proven universal cut-offs.

The farmer-screen contract is owned by #72: show “Possible issue” for candidate results, “Not sure” for LOW_CONFIDENCE and AMBIGUOUS, and “We can't recognise this photo” for UNSUPPORTED. The AI candidate is never labelled as an official diagnosis. Result screens show source and verification status; a farmer can send an evidence report through `/api/farmer-reports`. Evaluate on a held-out set whose image hashes do not occur in training; #60 reports top-1, top-3, unsupported rejection, calibration (ECE) and per-crop results, with the evaluation data source and method documented.

### A21.13 Farmer app shell and report follow-up

The farmer PWA has four tabs: **Home**, **Report**, **My Reports** and **Help**. The Report tab reuses the existing A3 flow; the other tabs add sourced context, report follow-up and help without adding a chemical workflow. The farmer remains the person who confirms a possible problem. Product selection, legal filtering, dose per tank and waiting times stay in the existing database-backed FAREI result. **Issue #65 implements** the report submission endpoint, private photo storage interface and officer review workflow; #72 still owns the submission screens, #73 the APEX pages and #78 farmer report list/detail/reply.

The prototype uses no farmer account, phone number or OTP. Under #77, the phone creates a 128-bit random key on first open and keeps it in IndexedDB. The backend exchanges the key for a signed FARMER token, stores only its hash for report ownership and filters farmer routes by that owner. A new phone or cleared browser data creates a new key; prior reports cannot be recovered in this prototype. Do not log the key or token. Built: the session route, token check and key storage on the phone (#77), the owner hash on report submission (#65), and the owner-filtered list, detail and reply (#78).

A farmer may submit a farmer-confirmed report (#72). My Reports lists only the authenticated farmer's reports, shows each status timeline and officer reply, and allows a reply only while the report is NEEDS_INFO (#78, #80). Use only #65's six status values; farmer-facing wording is specified in [A9](screens.md#a9-farmer-screens). The word “Sent” is reserved for a report confirmed by the server; a locally saved draft is not sent (#81).

The child tickets own the implementation: #77 device identity; #78 report list/detail/reply APIs; #79 the four-tab shell and EN/FR wording; #80 My Reports screens and update badge; #81 offline text drafts; #82 Home context and Help. Those features are planned work, not evidence of deployed functionality.

**Rules that apply to every A21 workstream**

- Doses, re-entry hours and pre-harvest days come only from the FAREI Guide Agricole 2019 PDF, never AI or the FAREI web version.
- AI only names a possible problem; the farmer confirms; the database chooses products and amounts.
- Banned and phased-out products stay hidden; restricted products keep their warning. Legal status wins over a recommendation.
- UNKNOWN and UNVERIFIED never mean safe, approved or recommended.
- Never invent a dose, waiting time, legal status, buffer distance or coordinate. An empty value never means zero.
- Never mix demo and official records without `data_source` and `demo_flag`.
- No secrets, credentials, database URLs, IPs, copyrighted source PDFs or private photos in Git.
