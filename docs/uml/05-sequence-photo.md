# 05 Sequence: photo diagnosis

> **Illustrates:** [A3](../architecture/user-flow.md#a3-final-user-flow), [A4](../architecture/photo-ai.md), [A8](../architecture/endpoints.md) (`POST /api/diagnose`). The specs win if they differ.

```mermaid
sequenceDiagram
  actor F as Farmer
  participant S as Screens
  participant B as Backend
  participant M as diagnose()
  F->>S: take or upload a leaf photo
  S->>B: POST /api/diagnose (photo, crop)
  B->>B: refuse non-photos and large files
  B->>M: diagnose(photo_bytes, crop)
  M-->>B: up to 3 problem_id with confidence, or empty
  alt empty list
    B-->>S: no photo model for this crop
    S-->>F: describe it instead
  else suggestions
    B-->>S: suggestions
    S-->>F: confirm screen, "Not sure" warning below 75%
  end
```
