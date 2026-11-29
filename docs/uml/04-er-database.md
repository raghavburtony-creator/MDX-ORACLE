# 04 Database tables (ER)

> **Illustrates:** [A6](../architecture/database.md#a6-database-design). The spec wins if they differ. Columns are the key ones listed there.

```mermaid
erDiagram
  crops ||--o{ problems : has
  problems ||--o{ symptoms : "described by"
  problems ||--o{ treatments : "treated by"
  trade_names }o--|| substance_status : "ingredient may have"
  treatments }o--o{ substance_status : "checked against"
  residue_samples ||--o{ residue_detections : contains
  crops ||--o{ scans : "chosen in"
  problems ||--o{ scans : "confirmed in"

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
    text product_type
    number dose_value
    text dose_unit
    text application_method
    int phi_days
    int reentry_hours
    int source_page
  }
  trade_names {
    text trade_name
    text active_ingredient
    text chemical_family
  }
  substance_status {
    text active_ingredient
    text status
    text list_name
    date list_date
  }
  residue_samples {
    int sample_id PK
    date report_month
    text sample_source
    text crop
    text locality
  }
  residue_detections {
    int sample_id FK
    text pesticide
    number amount_mgkg
    number mrl_mgkg
    char above_limit
    char not_recommended
  }
  scans {
    int scan_id PK
    date created_at
    text crop_id FK
    text chosen_problem_id FK
    text model_name
    number photo_confidence
    text water_nearby
    char demo_flag
  }
```
