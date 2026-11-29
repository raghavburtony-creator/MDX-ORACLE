# 06 Sequence: symptom search

> **Illustrates:** [A5](../architecture/text-ai.md), [A7](../architecture/advice-rules.md) (`match_symptoms`), [A8](../architecture/endpoints.md) (`POST /api/symptoms`). The specs win if they differ.

```mermaid
sequenceDiagram
  actor F as Farmer
  participant S as Screens
  participant B as Backend
  participant D as advice_pkg
  F->>S: types what they see
  S->>B: POST /api/symptoms (crop, text)
  B->>D: match_symptoms(crop_id, text)
  D->>D: VECTOR_EMBEDDING of the text, VECTOR_DISTANCE within the crop
  D-->>B: top 3 problems
  B-->>S: up to 3 problems
  S-->>F: confirm screen with example photo and description
```
