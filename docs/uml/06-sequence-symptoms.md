# 06 Sequence: symptom search

> **Illustrates:** [A5](../architecture/text-ai.md), [A7](../architecture/advice-rules.md) (`match_symptoms`), [A8](../architecture/endpoints.md) (`POST /api/symptoms`). The specs win if they differ.

**At a glance**

- **What it is:** Sequence: typed symptom search.
- **In plain words:** Typed text goes to the database, which compares it with the stored problem descriptions.
- **Related files:** [text-ai.md (A5)](../architecture/text-ai.md) · [endpoints.md (A8)](../architecture/endpoints.md)
- **Diagram:** this page is the diagram (below).

```mermaid
sequenceDiagram
  actor F as Farmer
  participant S as Screens
  participant B as Backend
  participant D as advice_pkg
  F->>S: types what they see
  S->>B: POST /api/symptoms (crop, text)
  B->>D: match_symptoms(:crop_id, :typed), bind variables, one pooled connection
  D->>D: VECTOR_EMBEDDING of the text, VECTOR_DISTANCE within the crop
  alt search works
    D-->>B: up to 3 problems with match_rank, best_sentence and distance
    B-->>S: up to 3 problems
    S-->>F: confirm screen with example photo and description
  else error -20007 search not set up, or -20006 crop not loaded (Q-19)
    D-->>B: error
    B-->>S: no matches, fallback tap_list (200)
    S-->>F: tap-the-problem list
  else database not reachable (pool timeout, connection failed or lost)
    B-->>S: 503 "Database not reachable. Please try again."
  end
```
