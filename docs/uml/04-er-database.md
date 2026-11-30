# 04 Database tables (ER)

> **Illustrates:** [A6](../architecture/database.md#a6-database-design) and the planned schema families in [A21](../architecture/expansion.md). The first diagram is the ten core tables; the second is planned work, not yet in the database.

**At a glance**

- **What it is:** ER diagrams for the ten core tables and the separate planned A21 tables.
- **In plain words:** The first diagram shows the crop, symptom, treatment, legal-list, residue and scan relationships and the `sources` registry that records point at. The second shows the farm, report, spatial, ingestion, knowledge and environment families to be added.
- **Related files:** [database.md (A6)](../architecture/database.md) · [expansion.md (A21)](../architecture/expansion.md) · [advice-rules.md (A7)](../architecture/advice-rules.md)
- **Diagram:** two diagrams below; only the first represents the current core schema.

## Core tables

`problems`, `treatments`, `substance_status` and `residue_samples` also hold `verification_status`, `verified_by` and `verified_at` (D-32).

```mermaid
erDiagram
  sources |o..o{ problems : "source of"
  sources |o..o{ treatments : "source of"
  sources |o..o{ substance_status : "source of"
  sources |o..o{ residue_samples : "source of"
  crops ||--o{ problems : has
  problems ||--o{ symptoms : "described by"
  problems ||--o{ treatments : "treated by"
  trade_names }o--|| substance_status : "ingredient may have"
  treatments }o--o{ substance_status : "checked against"
  residue_samples ||--o{ residue_detections : contains
  crops ||--o{ scans : "chosen in"
  problems |o..o{ scans : "confirmed in (not enforced)"

  sources {
    text source_id PK
    text title
    text publisher
    text document_type
    text source_document
    text version
    text verification_status
  }
  crops {
    text crop_id PK
    text name_en
    text name_fr
    int farei_page
  }
  problems {
    text problem_id PK
    text crop_id FK
    text kind
    char sprayable
    text non_chem_advice
    text source_id FK
    text verification_status
  }
  symptoms {
    int symptom_id PK
    text problem_id FK
    text description_en
    vector embedding
  }
  treatments {
    int treatment_id PK
    text problem_id FK
    text product_name
    text active_ingredient
    text active_ingredient_2
    text partner_active_ingredient
    text product_type
    number dose_value
    text dose_unit
    text application_method
    int phi_days
    int reentry_hours
    int source_page
    text source_id FK
    text verification_status
  }
  trade_names {
    text trade_name PK
    text active_ingredient PK
    text chemical_family
  }
  substance_status {
    text active_ingredient PK
    text status PK
    text list_name
    date list_date
    text source_id FK
    text verification_status
  }
  residue_samples {
    int sample_id PK
    date report_month
    text sample_source
    text crop
    text locality
    text source_url
    text source_id FK
    text verification_status
    text data_source
    char demo_flag
  }
  residue_detections {
    int sample_id PK, FK
    text pesticide PK
    number amount_mgkg
    number mrl_mgkg
    char above_limit
    char not_recommended
  }
  scans {
    int scan_id PK
    timestamp created_at
    text crop_id FK
    text chosen_problem_id
    text model_name
    number photo_confidence
    text water_nearby
    char demo_flag
    text data_source
  }
```

## Implemented farm and field schema (#61)

The following family is created by `db/07_farm.sql`; the farm API is owner-scoped through the signed farmer token.

```mermaid
erDiagram
  farms ||--o{ fields : contains
  fields ||--o{ crop_cycles : tracks
  fields ||--o{ activities : has
  fields ||--o{ treatment_records : records
  crop_cycles ||--o{ observations : has
  crop_cycles ||--o{ harvests : yields
  crops ||--o{ crop_cycles : grows
  crops ||--o{ crop_profiles : profile
  farms |o--o{ crop_profiles : groups
  crop_profiles ||--o{ crop_notes : notes
  crop_profiles |o--o{ crop_cycles : links
  treatments ||--o{ treatment_records : referenced
```

## Planned A21 schema families

These are target tables from the expansion roadmap. They must be implemented and tested by their child issues before being treated as part of the live schema.

```mermaid
erDiagram
  farms ||--o{ fields : contains
  fields ||--o{ crop_cycles : tracks
  crop_cycles ||--o{ observations : has
  fields ||--o{ activities : has
  fields ||--o{ treatment_records : has
  fields ||--o{ harvests : has
  districts ||--o{ localities : contains
  localities ||--o{ fields : locates
  farmer_reports ||--o{ report_reviews : reviewed_by
  sources ||--o{ knowledge_documents : sources
  knowledge_documents ||--o{ knowledge_chunks : contains
  ingest_batches ||--o{ ingest_issues : reports
  localities ||--o{ env_observations : context_for

  farms {
    int farm_id PK
    text owner_id
  }
  fields {
    int field_id PK
    int farm_id FK
    text locality
    text location_precision
  }
  crop_profiles {
    int profile_id PK
    text owner_id
    int farm_id FK
    text crop_id FK
  }
  crop_notes {
    int note_id PK
    int profile_id FK
    timestamp noted_at
  }
  crop_cycles {
    int cycle_id PK
    int field_id FK
    text crop_id FK
    int profile_id FK
  }
  observations {
    int observation_id PK
    int cycle_id FK
  }
  activities {
    int activity_id PK
    int field_id FK
    int cycle_id FK
  }
  treatment_records {
    int treatment_record_id PK
    int field_id FK
    int cycle_id FK
    int treatment_id FK
  }
  harvests {
    int harvest_id PK
    int cycle_id FK
  }
  crop_cycles {
    int cycle_id PK
    int field_id FK
    text crop_id
  }
  observations {
    int observation_id PK
    int cycle_id FK
  }
  activities {
    int activity_id PK
    int field_id FK
  }
  treatment_records {
    int treatment_record_id PK
    int field_id FK
  }
  harvests {
    int harvest_id PK
    int field_id FK
  }
  districts {
    int district_id PK
    geometry geom
  }
  localities {
    int locality_id PK
    int district_id FK
    geometry geom
  }
  farmer_reports {
    int report_id PK
    text farmer_id
    text status
    text location_precision
  }
  report_reviews {
    int review_id PK
    int report_id FK
    text reviewer_role
  }
  knowledge_documents {
    int document_id PK
    text source_id FK
    text version
  }
  knowledge_chunks {
    int chunk_id PK
    int document_id FK
    int page
    vector embedding
  }
  ingest_batches {
    int batch_id PK
    text source_id FK
    text status
  }
  ingest_issues {
    int issue_id PK
    int batch_id FK
    text issue_type
  }
  env_observations {
    int observation_id PK
    int locality_id FK
    text source_id FK
    text metric
  }
```
