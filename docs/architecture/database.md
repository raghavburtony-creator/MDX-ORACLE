# Database design

> **Part of:** [Architecture spec](README.md) · **Sections:** A6–A6.1 · **Implements:** [D-08](../decisions/stack.md), [D-11, D-32](../decisions/rules.md) · **Read with:** [expansion.md](expansion.md) (A21), [advice-rules.md](advice-rules.md) (A7), [uml/04](../uml/04-er-database.md)

**At a glance**

- **What it is:** The ten core tables, including the `sources` registry, and the schema families planned for A21 (A6).
- **In plain words:** Treatment data stays FAREI-derived; authoritative records gain source and verification metadata, while reports, farms, geography, knowledge, ingestion and quality views extend the same Oracle database.
- **Related files:** [uml/04 ER](../uml/04-er-database.md) · [advice-rules.md (A7)](advice-rules.md) · [recommendations.md (P5)](../research/recommendations.md) · [labels.json](../../ml/models/labels.json) · [decisions: rules (D-11)](../decisions/rules.md)

```mermaid
flowchart LR
  CR["crops"] --> PR["problems"]
  PR --> SY["symptoms + embedding"]
  PR --> TR["treatments"]
  TR -.-> TN["trade_names"]
  TR -.-> SS["substance_status"]
  RS["residue_samples"] --> RD["residue_detections"]
  SC["scans"] -->|chosen_problem_id / photo_guess| PR
  SO["sources"] -.-> PR
  SO -.-> TR
  SO -.-> SS
  SO -.-> RS
  SO ||--o{ FN : "backs notice"
```

## A6 Database design

Page numbers are stored only where the column list shows them: `crops.farei_page` and `treatments.source_page`. `problems` rows come from FAREI p.425-437 (tomato) and `trade_names` from p.446-450, with no page column. `problems.problem_id` is **text** and must match the photo AI's names.

| Table | Key columns | Filled from |
|---|---|---|
| `crops` | crop_id, name_en, name_fr, farei_page | FAREI PDF |
| `sources` | source_id (text), title, publisher, document_type, source_document (link), version, publication_date, effective_from, effective_to, superseded_date, verification_status, verified_by, verified_at, notes | One row per document in `data/sources.csv`: FAREI PDF, the two legal lists, one per PRO monthly report |
| `farmer_notices` | notice_id, source_id (FK), title, body, crop_target, locality_target, expires_at, superseded_by (self-FK) | General farmer-service notices; source metadata and verification come from `sources` (#168) |
| `problems` | problem_id, crop_id, name_en, name_fr, kind (insect, mite, mollusc, fungus, bacteria, virus, physiological, healthy), sprayable (Y/N), non_chem_advice, risk_start_week, risk_end_week, source_id, verification_status, verified_by, verified_at | FAREI crop chapters |
| `symptoms` | symptom_id, problem_id, description_en, description_fr, embedding VECTOR | Written in our own words from university, government and Pacific fact sheets (link per row in `data/symptoms.csv`; FAREI p.451-473 has only photo captions; [Q-18](../decisions/rules.md#q-18-where-the-symptom-sentences-come-from)); embedded after every load |
| `treatments` | treatment_id, problem_id, product_name, active_ingredient, active_ingredient_2, formulation, product_type (biological, chemical), organic_certified, dose_value, dose_unit (g/L or mL/L), application_method (SPRAY, DRENCH, BAIT), partner_name, partner_dose_value, partner_dose_unit, partner_active_ingredient, instruction_text, interval_min_days, interval_max_days, reentry_hours, phi_days, chemical_family, notes (e.g. "not above 28 °C"), source_page, source_id, verification_status, verified_by, verified_at | FAREI tables (tomato: 91 rows) |
| `trade_names` | trade_name, active_ingredient, chemical_family | FAREI p.446-450 |
| `substance_status` | active_ingredient, status (BANNED, PHASE_OUT, RESTRICTED), list_name, list_date, source_id, verification_status, verified_by, verified_at | Banned list (73), phase-out list (about 25), MCAF restricted |
| `residue_samples` | sample_id, report_month, sample_source (farm, auction, wholesale, supermarket, retailer, import), crop, locality, locality_id, location_precision, source_id, source_url, verification_status, verified_by, verified_at, data_source, demo_flag | PRO monthly reports, one row per sample, copied from the PDFs: one row per sample, including samples with nothing found |
| `residue_detections` | sample_id, pesticide, amount_mgkg, mrl_mgkg, above_limit (Y/N), not_recommended (Y/N) | Same reports: one row per pesticide found |
| `scans` | scan_id, created_at, crop_id, photo_object_name, chosen_problem_id (nullable FK to problems), model_name, photo_guess (nullable FK to problems), photo_confidence, water_nearby (`yes`, `no`, `not_sure`, or null), data_source, demo_flag | One app row after a farmer's photo choice (Q-08); demo-only, no photo stored |

**Rules for typing the data**
- **Chemical names in English**, spelled as on the legal lists (e.g. Acetamiprid, not Acétamipride), so the legal check can match them. The check ignores capitals, accents, spaces and punctuation, not spelling.
- **Two chemicals in one product** (e.g. cymoxanil + mancozeb, p.436): fill `active_ingredient` and `active_ingredient_2`.
- **Partner product** (mixed in by the farmer): fill `partner_active_ingredient` only if FAREI names it. Empty does not mean safe.
- **`product_name`:** needed when different products share an ingredient but have different doses (Dipel 2.0 g, Biocure 1.0 g, p.429).
- **Dose, re-entry hours and harvest wait** are required, except for baits, because FAREI gives none for slug and ant baits (p.169, p.369-370). Put the bait instruction in `instruction_text`. An empty waiting time never means zero.
- **Intervals** such as "7-14 days" (p.434) go in `interval_min_days` and `interval_max_days`. For "Alterner" (alternate two products), say so in `notes`.
- **Residue flags:** copy "above the limit" and "not recommended" from the report; don't work them out from the numbers.
- **Residue rows:** `sample_id` is typed by us as the report month plus a 3-digit number counting through that month's tables (`202606017` is the 17th sample of the June 2026 report), so ids stay the same on every reload. `report_month` is typed `YYYY-MM` and stored as the first day of that month. An empty `mrl_mgkg` stays empty. Loaded by `db/06_seed_residue.sql`, checked by `db/check_residue.sql`.
- **One brand name can belong to two products** ("Match", p.446 and p.447): `check_product` shows every match.
- **`model_name`:** which photo model actually produced the suggestions, because the model may be replaced. The value is the ONNX file name or the ready-made model identifier plus its fixed revision.
- **Saved scans (Q-08, Issue #35):** after a photo result, the app writes exactly one row when the farmer chooses "This one", "None of these" or "Not sure". The first records the chosen problem; the latter two leave `chosen_problem_id` null. Both `chosen_problem_id` and `photo_guess` are nullable foreign keys to `problems.problem_id`; an unknown value is refused with ORA-02291. `water_nearby` is nullable and, when set, accepts only `yes`, `no` or `not_sure` (ORA-02290 for other values). The backend sets `demo_flag = 'Y'`, leaves `photo_object_name` null and never sends photo bytes to the insert. Saving is best-effort; a database failure does not interrupt the farmer's flow.

**Source and verification** ([D-32](../decisions/rules.md#d-32-every-authoritative-record-has-provenance-and-verification)): `source_id` on `problems`, `treatments`, `substance_status` and `residue_samples` points at `sources`. `verification_status` is `VERIFIED`, `UNDER_REVIEW`, `SUPERSEDED`, `UNVERIFIED` (the default) or `UNKNOWN`; the database refuses `VERIFIED` without `verified_by` and `verified_at`. Who may mark a row, and which rows are verified: [data/README.md](../../data/README.md#source-and-verification-columns). `data_source` defaults to `OFFICIAL_REPORT` on residue samples and `APP` on scans. `locality_id` and sourced geometry are not built yet (#62); fields and reports currently carry locality text with `LOCALITY` or `UNKNOWN` precision. A new database gets all this from `db/01_tables.sql`; an older one from `db/07_provenance.sql`.

### Farm and field model (Issue #61, A21.2)

The additive migration `db/07_farm.sql` creates the farm-history family. `farms.owner_id` stores the SHA-256 farmer owner id from the signed FARMER token; every field belongs to a farm, and every history row is linked by a foreign key to its field, crop cycle, crop profile or treatment. The API filters farms by `owner_id` and reaches fields/history only through an owned farm. Crop profiles and dated notes power the farmer's My Crops screen (#167). No GPS coordinates are accepted; fields store a locality label and `LOCALITY` or `UNKNOWN` precision until the sourced spatial work in #62.

| Table | Key columns | Ownership / relationship |
|---|---|---|
| `farms` | farm_id, owner_id, name, locality | Owner-scoped root |
| `fields` | field_id, farm_id, name, locality, location_precision | FK to farms |
| `crop_profiles` | profile_id, owner_id, farm_id, crop_id, nickname, locality, date_added | Owner-scoped; optional farm and crop FK |
| `crop_notes` | note_id, profile_id, note_text, noted_at | FK to crop_profiles |
| `crop_cycles` | cycle_id, field_id, crop_id, profile_id, started_on, ended_on, status | FKs to fields, crops and optional profile |
| `observations` | observation_id, cycle_id, observed_at, observation_type, description | FK to crop_cycles |
| `activities` | activity_id, field_id, cycle_id, activity_type, activity_date | FKs to fields and optional cycle |
| `treatment_records` | treatment_record_id, field_id, cycle_id, treatment_id, recorded_at | FKs to fields, optional cycle and treatments |
| `harvests` | harvest_id, cycle_id, harvested_at, quantity, unit | FK to crop_cycles |

Run `db/07_farm.sql` as `CROPAPP` (safe to run again) after the core tables exist. It is additive and does not rerun `01_tables.sql` or drop existing data. The migration is separate from #62: it stores locality text and precision only, not geometry or invented coordinates.

### Farmer reports and review (Issue #65)

The additive `db/08_reports.sql` migration creates `farmer_reports` and `report_reviews`, plus the `review_pkg` transition guard. A report stores the SHA-256 farmer owner hash, crop, farmer-confirmed problem, optional AI candidate/confidence, description, opaque private photo object name/content type, locality and precision, submission timestamp, status, data source and demo flag. It does not store photo bytes, the device key, or exact coordinates. The report photo is stored by the backend's `PhotoStorage` interface: local disk in development and private OCI Object Storage in production.

| Table | Key columns | Relationship / privacy |
|---|---|---|
| `farmer_reports` | report_id, owner_hash, crop_id, problem_id, ai_candidate, ai_confidence, farmer_confirmed, description, photo_object_name, photo_content_type, locality, location_precision, submitted_at, status, data_source, demo_flag | crop/problem FKs; owner hash comes from signed FARMER token; photo object name is private |
| `report_reviews` | review_id, report_id, reviewer_id, reviewer_role, reviewed_at, previous_status, decision, notes | FK to report; immutable review history with actor, time, decision and notes |
| `report_replies` (#78) | reply_id, report_id, body, created_at | FK to report; the farmer's answer to a NEEDS_INFO request. Never changes the status |

`farmer_reports` also has `client_submission_id` (#78, added by `db/09_my_reports.sql`): the phone's submission id, unique together with `owner_hash` so a retry cannot create a second row and one farmer's key never matches another's.

Status values are `NEW`, `UNDER_REVIEW`, `NEEDS_INFO`, `VERIFIED`, `REJECTED` and `RESOLVED`. Only `review_pkg.review_report` may change a status. It locks the report row, checks the transition, inserts the review history row and updates the report in one transaction. The package rejects NEW → RESOLVED with ORA-20002. `db/check_reports.sql` tests the refused and allowed transition and rolls back its fixture. Run `08_reports.sql` after the #58 provenance and core schema migrations; see [db/README.md](../../db/README.md#farmer-reports-65).

### Platform expansion schema families (details in [A21](expansion.md))

The ten core tables remain the base. The expansion adds the following governed families; child issues define their DDL and API contracts:

| Family | Tables / views | Purpose |
|---|---|---|
| Farm and field | `farms`, `fields`, `crop_cycles`, `observations`, `activities`, `treatment_records`, `harvests` | Optional owner-scoped farm history |
| Reports | `farmer_reports`, `report_reviews` | Farmer-submitted evidence and controlled officer review |
| Spatial | `districts`, `localities`, `v_reports_by_locality` | Cited boundaries, precision and privacy-safe aggregation |
| Ingestion | `stg_residue_samples`, `stg_residue_detections`, `stg_substance_status`, `ingest_batches`, `ingest_issues` | Validate and promote external records |
| Knowledge | `knowledge_documents`, `knowledge_chunks` | Page-aware, source-linked vector corpus |
| Environment | `env_observations` | Locality weather/context with source and quality |
| Data quality | `dq_summary`, `dq_records` | Counts and record-level drill-down |

### A6.1 Pest problem names (add to `problems`; they use typed symptoms)

- Tomato (p.429-433): `tomato_cutworm`, `tomato_leaf_miner`, `tomato_aphid`, `tomato_whitefly`, `tomato_thrips`, `tomato_mealybug`, `tomato_fruit_caterpillar`, `tomato_spider_mites`
- Cabbage (p.168-170): `cabbage_cutworm`, `cabbage_stem_miner`, `cabbage_leaf_miner`, `cabbage_leaf_caterpillar`, `cabbage_slugs_snails`
- Chilli (p.367-370): `chilli_fire_ant`, `chilli_leaf_miner`, `chilli_mites`, `chilli_thrips`, `chilli_aphid`

The problem names are in `ml/README.md`; the photo model returns only the tomato disease and healthy-leaf names (D-40). `tomato_target_spot` is also in the data: only the ready-made model in `ml/diagnose.py` returns it, so it is not in `ml/models/labels.json`. Acetamiprid and lufénuron stay in the table so the app can show them as hidden.


### Environmental observation cache (#70)

The additive `db/15_env.sql` migration creates `env_observations` with locality text, observation timestamp, provider source, metric, numeric value, unit, quality and location precision. Locality remains plain text under D-42; no spatial ID, geometry or coordinate is added. The first adapter is Open-Meteo. Temperature is °C, precipitation mm, humidity %, and wind m/s. Satellite/NDVI is not implemented.


### Regional rainfall cache extension (#171)

The existing `env_observations` cache remains the only persistence layer. The additive migration `db/15_env.sql` adds nullable `retrieved_at` and `spatial_resolution` columns for provider provenance; it does not alter the primary key or add coordinates, geometry, locality IDs or a source registry. NASA GPM daily estimates are stored as `PRECIPITATION`, `mm/day`, quality `ESTIMATED`, and location precision `UNKNOWN` because a 0.1° cell is not an individual field. The MERGE key prevents duplicate rows for repeated observations.
