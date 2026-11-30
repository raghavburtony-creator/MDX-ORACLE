# 04 Database tables (ER)

> **Illustrates:** [A6](../architecture/database.md#a6-database-design). The spec wins if they differ. Columns are the key ones listed there.

**At a glance**

- **What it is:** Entity-relationship overview of the core and platform schema families.
- **In plain words:** How source provenance, crop advice, farms, reports, spatial data, ingestion and knowledge records relate.
- **Related files:** [database.md (A6)](../architecture/database.md) · [advice-rules.md (A7)](../architecture/advice-rules.md)
- **Diagram:** this page is the diagram (below).

```mermaid
erDiagram
  sources ||--o{ treatments : verifies
  sources ||--o{ problems : verifies
  sources ||--o{ substance_status : verifies
  sources ||--o{ residue_samples : verifies
  crops ||--o{ problems : has
  problems ||--o{ symptoms : described_by
  problems ||--o{ treatments : treated_by
  residue_samples ||--o{ residue_detections : contains
  farms ||--o{ fields : contains
  fields ||--o{ crop_cycles : grows
  crop_cycles ||--o{ observations : records
  fields ||--o{ activities : has
  fields ||--o{ treatment_records : has
  fields ||--o{ harvests : has
  localities ||--o{ fields : locates
  districts ||--o{ localities : contains
  farmer_reports ||--o{ report_reviews : reviewed_by
  sources ||--o{ knowledge_documents : describes
  knowledge_documents ||--o{ knowledge_chunks : split_into
  localities ||--o{ env_observations : context_for

  sources {
    int source_id PK
    text title
    text publisher
    text version
    text verification_status
  }
  crops {
    text crop_id PK
    text name_en
    text name_fr
  }
  problems {
    text problem_id PK
    text crop_id FK
    int source_id FK
    text verification_status
  }
  treatments {
    int treatment_id PK
    text problem_id FK
    int source_id FK
    number dose_value
    int phi_days
    int reentry_hours
  }
  residue_samples {
    int sample_id PK
    int source_id FK
    int locality_id FK
    text location_precision
    text data_source
    char demo_flag
  }
  residue_detections {
    int sample_id PK, FK
    text pesticide PK
    number amount_mgkg
    number mrl_mgkg
  }
  farms {
    int farm_id PK
    text owner_id
  }
  fields {
    int field_id PK
    int farm_id FK
    int locality_id FK
    text location_precision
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
  localities {
    int locality_id PK
    int district_id FK
    geometry geom
  }
  districts {
    int district_id PK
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
    int source_id FK
    text version
  }
  knowledge_chunks {
    int chunk_id PK
    int document_id FK
    int page
    vector embedding
  }
  env_observations {
    int observation_id PK
    int locality_id FK
    int source_id FK
    text metric
  }
```
