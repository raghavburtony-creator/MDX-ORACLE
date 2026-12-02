# 04 Database tables (ER)

> **Illustrates:** [A6](../architecture/database.md#a6-database-design) and schema families in [A21](../architecture/expansion.md). The first three diagrams are the core, implemented farm/field (#61), and implemented report (#65) families; the remaining diagram shows still-planned work. The environmental cache (#70) is shown separately below.

**At a glance**

- **What it is:** ER diagrams for the ten core tables, implemented farm/field and report families, and remaining planned A21 tables; the environmental cache is shown separately.
- **In plain words:** The diagrams distinguish the original crop/treatment schema, the owner-scoped farm and field model, report records, and remaining planned expansion tables.
- **Related files:** [database.md (A6)](../architecture/database.md) · [expansion.md (A21)](../architecture/expansion.md) · [advice-rules.md (A7)](../architecture/advice-rules.md)
- **Diagram:** four diagrams below; the first three represent implemented schema, while the fourth is planned. The environmental cache is a separate implemented diagram below.

## Core tables

`problems`, `treatments`, `substance_status` and `residue_samples` also hold `verification_status`, `verified_by` and `verified_at` (D-32).

```mermaid
erDiagram
  sources |o..o{ problems : "source of"
  sources |o..o{ treatments : "source of"
  sources |o..o{ substance_status : "source of"
  sources |o..o{ residue_samples : "source of"
  sources ||--o{ farmer_notices : "backs"
  crops ||--o{ problems : has
  problems ||--o{ symptoms : "described by"
  problems ||--o{ treatments : "treated by"
  trade_names }o--|| substance_status : "ingredient may have"
  treatments }o--o{ substance_status : "checked against"
  residue_samples ||--o{ residue_detections : contains
  crops ||--o{ scans : "chosen in"
  problems |o--o{ scans : "chosen problem (nullable FK)"
  problems |o--o{ scans : "photo guess (nullable FK)"

  farmer_notices {
    int notice_id PK
    text source_id FK
    text title
    text body
    text crop_target
    text locality_target
    date expires_at
    int superseded_by FK
  }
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
    text chosen_problem_id FK
    text model_name
    text photo_guess FK
    number photo_confidence
    text water_nearby (yes, no, not_sure)
    char demo_flag
    text data_source
  }
```

## Implemented farm, field and My Crops schema (#61, #167)

The following family is created by `db/07_farm.sql`; the farm API and My Crops profiles are owner-scoped through the signed farmer token. The `crop_profiles` and `crop_notes` nodes below are the profile and dated-note records used by #167.

```mermaid
erDiagram
  farms ||--o{ fields : contains
  fields ||--o{ crop_cycles : tracks
  crop_cycles ||--o{ observations : has
  fields ||--o{ activities : has
  fields ||--o{ treatment_records : records
  crop_cycles ||--o{ harvests : yields
  crops ||--o{ crop_cycles : grows
  crops ||--o{ crop_profiles : profile
  farms |o--o{ crop_profiles : groups
  crop_profiles ||--o{ crop_notes : notes
  crop_profiles |o--o{ crop_cycles : links
  treatments ||--o{ treatment_records : referenced

  crop_profiles {
    int profile_id PK
    text owner_id
    int farm_id FK
    text crop_id FK
    text nickname
    text locality
    timestamp date_added
  }
  crop_notes {
    int note_id PK
    int profile_id FK
    text note_text
    timestamp noted_at
  }
```

## Implemented farmer report schema (#65)

```mermaid
erDiagram
  crops ||--o{ farmer_reports : concerns
  problems ||--o{ farmer_reports : farmer_confirms
  farmer_reports ||--o{ report_reviews : reviewed_by
  farmer_reports ||--o{ report_replies : answered_by

  farmer_reports {
    int report_id PK
    text owner_hash
    text crop_id FK
    text problem_id FK
    text ai_candidate
    number ai_confidence
    char farmer_confirmed
    text description
    text photo_object_name
    text photo_content_type
    text locality
    text location_precision
    timestamp submitted_at
    text status
    text data_source
    char demo_flag
    text client_submission_id
  }
  report_reviews {
    int review_id PK
    int report_id FK
    text reviewer_id
    text reviewer_role
    timestamp reviewed_at
    text previous_status
    text decision
    text notes
  }
  report_replies {
    int reply_id PK
    int report_id FK
    text body
    timestamp created_at
  }
```

The backend returns no owner hash or object name to officers. Photo bytes remain in private storage, not Oracle. Status updates and review-history inserts are performed together by `review_pkg`.

## Planned A21 schema families (excluding the implemented report tables)

These are target tables from the expansion roadmap. They must be implemented and tested by their child issues before being treated as part of the live schema.

```mermaid
erDiagram
  districts ||--o{ localities : contains
  localities ||--o{ fields : locates
  sources ||--o{ knowledge_documents : sources
  knowledge_documents ||--o{ knowledge_chunks : contains
  ingest_batches ||--o{ ingest_issues : reports

  districts {
    int district_id PK
    geometry geom
  }
  localities {
    int locality_id PK
    int district_id FK
    geometry geom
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
```


## Environmental observation cache (#70, implemented)

```mermaid
erDiagram
  env_observations {
    text locality PK
    timestamp observed_at PK
    text source_id PK
    text metric PK
    number value
    text unit
    text quality
    text location_precision
  }
```

Locality is a text label, not a spatial key (D-42). Provider coordinates are configuration only and are not stored in this table.
