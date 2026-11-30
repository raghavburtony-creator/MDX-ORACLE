# 10 Sequence: save a scan

> **Illustrates:** [Q-08](../decisions/rules.md#q-08-when-a-scan-is-saved), [A8](../architecture/endpoints.md), [A6](../architecture/database.md). The specs win if they differ.

**At a glance**

- **What it is:** The best-effort write of one farmer-confirmed photo scan.
- **In plain words:** The app stores the model metadata and the farmer's choice, but never the photo. A failed write does not interrupt the farmer.
- **Related files:** [endpoints.md (A8)](../architecture/endpoints.md) · [database.md (A6)](../architecture/database.md) · [screens.md (A9)](../architecture/screens.md)

```mermaid
sequenceDiagram
  actor F as Farmer
  participant S as Screens
  participant B as Backend
  participant DB as Oracle scans table
  F->>S: Choose "This one", "None of these" or "Not sure"
  alt This one
    S->>B: POST /api/scans with chosen_problem_id
  else None of these or Not sure
    S->>B: POST /api/scans with chosen_problem_id null
  end
  Note over S,B: One request per photo result, photo bytes are not sent
  B->>DB: INSERT metadata with demo_flag Y and bind variables
  Note over B,DB: photo_object_name is omitted and stays null
  alt Insert succeeds
    DB-->>B: Commit
    B-->>S: saved true
  else Insert or connection fails
    B->>B: Log exception class and safe Oracle code only
    B-->>S: saved false with HTTP 200
  end
  Note over F,S: The farmer continues either way, saving is not a gate to advice
```
