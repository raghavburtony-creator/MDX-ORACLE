# Platform expansion

> **Part of:** [Architecture spec](README.md) · **Sections:** A21–A21.12 · **Implements:** [D-27 to D-33](../decisions/README.md) · **Read with:** [overview.md](overview.md) (A1–A2), [database.md](database.md) (A6), [endpoints.md](endpoints.md) (A8), [dashboard.md](dashboard.md) (A10), [security.md](security.md) (A12)

**At a glance**

- **What it is:** The governed platform roadmap beyond the 4 December farmer prototype (A21).
- **In plain words:** Oracle records where information came from, checks its status, protects farmer reports, and gives officers controlled tools to explore evidence.
- **Related files:** [decisions](../decisions/README.md) · [database.md (A6)](database.md) · [endpoints.md (A8)](endpoints.md) · [dashboard.md (A10)](dashboard.md) · [security.md (A12)](security.md)

```mermaid
flowchart LR
  SRC["Sources + verification"] --> DB["Governed Oracle data"]
  FARM["Farms, fields, reports"] --> DB
  GEO["Locality geography"] --> DB
  ING["Staging + validation"] --> DB
  DB --> V["Read-only views"]
  V --> APEX["Officer APEX app"]
  V --> AI["Cited assistant + safe analytics"]
  ENV["Weather context"] --> DB
```

## A21 Platform expansion

**Purpose:** extend the crop-diagnosis prototype into a provenance-aware agricultural decision-support and monitoring platform for Mauritius. AI identifies; Oracle verifies, stores, governs and explains. The farmer confirms a problem; database rules remain the only source of product choice, dose and waiting-time results.

**Status:** this is a specification and roadmap, not a statement that the expansion is deployed. The 4 December prototype scope remains in [A1.1](overview.md#a11-prototype-scope-what-we-actually-build-by-4-dec); implementation is tracked under [platform expansion epic #56](https://github.com/raghavburtony-creator/MDX-ORACLE/issues/56) and its child issues.

**Architecture boundary:** keep the existing FastAPI application and Oracle database. Extend them with governed tables, service modules, protected object storage and APEX pages. Do not split the application into microservices or duplicate the existing `advice_pkg`, farmer API or symptom-search implementation.

### A21.1 Provenance and verification

Create a `sources` registry with a stable `source_id`, title, publisher, document type, source document, version, publication/effective dates, supersession details, verification status, verifier, verification time and notes. Link every authoritative row in `treatments`, `substance_status`, `problems` and `residue_samples` to its source and verification metadata. Residue records also retain their source URL. Scans and residue samples carry `data_source` and `demo_flag`, so demonstration data cannot be mistaken for official records.

Use `VERIFIED`, `UNDER_REVIEW`, `SUPERSEDED`, `UNVERIFIED` and `UNKNOWN`. Only a person who checked a row against its source may mark it VERIFIED. An UNVERIFIED or UNKNOWN record is not safe, approved or recommended; never imply otherwise. A source change or replacement remains traceable. Seed sources include the FAREI Guide Agricole 2019 PDF, the DCC Act banned list, the DCCB phase-out list and each Ministry Pesticides Regulatory Office residue report. Establish the first verified examples for tomato early blight and whitefly against their cited source pages; do not extend VERIFIED status to unreviewed rows.

### A21.2 Farm and field model

Add an optional farmOS-inspired hierarchy: `farms`, `fields`, `crop_cycles`, `observations`, `activities`, `treatment_records` and `harvests`. Link records with foreign keys and enforce ownership in the API: a farmer sees only their own farms, fields and related history. This is supporting context and read-only history, not a general farm-management product.

Do not add bookkeeping, finance, inventory, task scheduling or a calendar. A future farmOS adapter is optional and off by default; it maps to this model rather than becoming a second source of truth.

### A21.3 Spatial data and location precision

Use sourced district and locality boundaries in Oracle Spatial (`SDO_GEOMETRY`) with spatial indexes. Store `locality_id` and `location_precision` on relevant samples, reports and fields. Precision values are `EXACT`, `APPROXIMATE`, `LOCALITY` and `UNKNOWN`. EXACT requires measured coordinates; never infer or invent coordinates. Unmatched locality names stay UNKNOWN and are listed for review. Auction and supermarket samples have UNKNOWN farm location.

Officer-facing privacy views expose locality-level aggregates only and no farmer identity. GPS is not collected by default. The farmer's existing 16 m water question remains a separate answer; Spatial does not replace it or create a legal spraying buffer distance.

### A21.4 Knowledge corpus and Vector Search

Keep the existing symptom Vector Search use case separate. Add a second corpus for approved agricultural documents, including the FAREI 2019 PDF and Ministry residue reports. Store document metadata in `knowledge_documents` and page-aware chunks in `knowledge_chunks`; each chunk carries its document, page, section, source, version and verification status, with an embedding and vector index.

Only VERIFIED or UNDER_REVIEW documents are searchable. Every search result returns the document, page, section, source, version and status. Do not ingest copyrighted or unapproved material into the repository; source files and licences remain governed by the data-handling rules.

### A21.5 Officer knowledge assistant

Provide an officer-only retrieval assistant over the knowledge corpus. Answers may use only retrieved chunks. Each citation must identify a chunk actually retrieved for that request; reject an answer rather than return a fabricated or unresolvable citation. When no suitable chunk is found, answer: **“No approved source covers this.”**

The assistant does not answer farmers, invent facts or override the treatment engine. Any dose, re-entry or pre-harvest question is answered from `advice_pkg` and its FAREI page, never generated text.

### A21.6 Natural-language analytics

Offer officer analytics through Oracle Select AI where available, using a profile restricted to approved `v_*` views. The controlled fallback has the same read-only contract and runs as `analytics_ro`, which can SELECT only from allow-listed views.

Before execution, reject anything except one SELECT statement against an allowed view. Reject DML, DDL, multiple statements and non-allow-listed objects. Apply a statement timeout and a maximum of 200 returned rows. Return the SQL, rows, a plain-language explanation and drill-down keys. Natural-language input never receives write permissions or direct access to production tables.

### A21.7 Staged data ingestion

External residue reports, legal lists and future feeds enter staging tables first. Keep batch metadata and row-level issues, then use `ingest_pkg.validate` and `ingest_pkg.promote`; only promote may move accepted rows into production tables.

Validation flags missing sources, duplicates, invalid dates, unknown crops, unknown products or chemicals, missing locations, inconsistent units, invalid legal statuses and conflicting records. Each check needs a failing test fixture. Copy official `above_limit` and `not_recommended` flags from the published report; do not recalculate or reinterpret them during ingestion. Every promoted row keeps its provenance and review history.

### A21.8 Data quality and drill-down

Expose a `dq_summary` view with per-table totals and counts for verified, unverified, under-review, missing-source, missing-location, unknown-product, duplicate-candidate and invalid-value records. `dq_records` identifies the underlying record and issue for each count. The officer-only `/api/data-quality` route and APEX page use these governed views.

Every summary count must equal the matching records available for drill-down. Make gaps visible; do not silently drop UNKNOWN or UNVERIFIED rows or present a quality score as evidence that a treatment is safe.

### A21.9 APEX officer application

The expanded APEX application has seven pages:

1. **National Overview** — national indicators and links to the records behind every metric.
2. **Monitoring Explorer** — Interactive Report and record detail, including why a finding was classified.
3. **Geographic Monitor** — locality-level map layers and filters that drive surrounding charts.
4. **Farmer Reports and review** — report queue and controlled review actions through `review_pkg`.

The report workflow uses NEW, UNDER_REVIEW, NEEDS_INFO, VERIFIED, REJECTED and RESOLVED. Only role-authorized transitions through `review_pkg` are permitted.
5. **Knowledge Centre** — approved source documents and the retrieval-grounded officer assistant.
6. **Data Quality** — governed metrics with record-level drill-down.
7. **Source Registry** — source title, publisher, document/version, dates and verification status.

Every metric links to an Interactive Report filtered to the records it counts. Label demo rows visibly. Map locality aggregates only; never expose a farmer's exact location or identity on the map. Pages read from governed `v_*` and `dq_*` views and use `review_pkg` for permitted review transitions; do not reproduce database logic in APEX.

### A21.10 Environmental data as context only

Use an `EnvironmentalDataProvider` interface so weather, satellite and future providers can be swapped without changing consumers. The first implementation is Open-Meteo. Cache observations in `env_observations` with locality, observation time, source, metric, value, unit, quality and location precision. Normalise temperature to °C, precipitation to mm, humidity to %, and wind to m/s. Expose current conditions, forecast and history with a clear **Context** label.

Weather is background information only. It never names a cause, chooses a product, changes a dose or produces spray advice. Do not claim that weather caused a disease or residue finding. Satellite/NDVI processing is future work, not part of the first provider.

### A21.11 Security, roles and production behaviour

Use the application roles `FARMER`, `OFFICER`, `DATA_REVIEWER` and `ADMIN`. Officer access is authenticated; an administrator issues officer accounts rather than exposing public self-registration. Backend routes enforce role checks. A FARMER token cannot call officer routes. Farmer ownership checks keep one farmer's records private from another.

Use signed HMAC tokens; the signing key and all credentials stay in `.env`, never in Git or logs. Keep the regular app database account separate from `analytics_ro`; the latter has SELECT on approved `v_*` views only and no INSERT, UPDATE, DELETE or DDL privileges. Store report photos through a storage interface in a private OCI Object Storage bucket, accessed by the server's instance principal; do not publish bucket objects.

Set `APP_ENV=development` or `production`. Development mocks must be marked `mock: true` and `demo: true`. Production must fail at startup when database settings or the required model are missing; it must never silently fall back to mocks. Restrict CORS to configured origins, apply an in-process per-IP rate limit and return 429 when the limit is exceeded. Accept only JPEG, PNG or WebP uploads, at most 8 MB, and decode/validate the image before processing. Reject oversized and invalid files before model inference or storage.

### A21.12 Photo AI states and evaluation

Every photo diagnosis returns an explicit state. `UNSUPPORTED` means the image is not a supported leaf photo or its crop is outside the model. For supported inputs, `SUPPORTED` requires top-1 confidence at least 0.75 and top-1/top-2 margin at least 0.15. A margin below 0.15 is `AMBIGUOUS`; otherwise a top-1 score below 0.75 is `LOW_CONFIDENCE`. These thresholds are assumptions and must be recorded and evaluated, not presented as proven universal cut-offs.

Use farmer-facing wording such as “Possible issue”. LOW_CONFIDENCE and AMBIGUOUS lead to “Not sure”; UNSUPPORTED says the photo cannot be recognised. The AI candidate is never labelled as an official diagnosis. Farmer-facing result screens show the state and confidence clearly, display the source and verification status of advice, and let the farmer send an evidence report through `/api/farmer-reports`; generated labels are never presented as verified. Evaluate on a held-out set whose image hashes do not occur in training; report top-1, top-3, unsupported rejection, calibration (ECE) and per-crop results, with the evaluation data source and method documented.

**Rules that apply to every A21 workstream**

- Doses, re-entry hours and pre-harvest days come only from the FAREI Guide Agricole 2019 PDF, never AI or the FAREI web version.
- AI only names a possible problem; the farmer confirms; the database chooses products and amounts.
- Banned and phased-out products stay hidden; restricted products keep their warning. Legal status wins over a recommendation.
- UNKNOWN and UNVERIFIED never mean safe, approved or recommended.
- Never invent a dose, waiting time, legal status, buffer distance or coordinate. An empty value never means zero.
- Never mix demo and official records without `data_source` and `demo_flag`.
- No secrets, credentials, database URLs, IPs, copyrighted source PDFs or private photos in Git.
