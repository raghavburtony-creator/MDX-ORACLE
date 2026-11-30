# 05 Sequence: photo diagnosis

> **Illustrates:** [A3](../architecture/user-flow.md#a3-final-user-flow), [A4](../architecture/photo-ai.md), [A8](../architecture/endpoints.md) (`POST /api/diagnose`). The specs win if they differ.

**At a glance**

- **What it is:** Sequence: a photo diagnosis.
- **In plain words:** The photo goes from the phone to the backend and the model, and up to three problems come back.
- **Related files:** [photo-ai.md (A4)](../architecture/photo-ai.md) · [endpoints.md (A8)](../architecture/endpoints.md) · [ml/README.md](../../ml/README.md)
- **Diagram:** this page is the diagram (below).

```mermaid
sequenceDiagram
  actor F as Farmer
  participant S as Screens
  participant B as Backend
  participant M as diagnose()
  F->>S: take or upload a leaf photo
  S->>B: POST /api/diagnose (photo, crop)
  B->>B: resolve client IP; trust X-Forwarded-For only from TRUSTED_PROXY_IPS
  B->>B: enforce 30 photo requests per client IP in 60 seconds
  alt rate limit exceeded
    B-->>S: 429 Too Many Requests (Retry-After: 60)
    S-->>F: try again in a minute
  else within rate limit
    B->>B: refuse over 8 MB (413) and non-JPEG/PNG/WebP photos (415)
    Note over B,M: Implemented behind LEAF_GATE_ENABLED (default off)
    B->>B: if LEAF_GATE_ENABLED, verify gate model and threshold
    alt gate enabled and model unavailable
      B-->>S: refuse (production startup is blocked by D-33)
    else gate enabled and model available
      B->>B: verify model checksum and tuned threshold
      B->>B: CLIP leaf/non-leaf gate
      alt non-leaf rejected
        B-->>S: UNSUPPORTED; crop model is not called
      else leaf accepted
        B->>M: diagnose(photo_bytes, crop)
        M-->>B: four-state result from #60 + suggestions
      end
    else gate disabled
      B->>M: diagnose(photo_bytes, crop)
      M-->>B: current #60 response; no leaf check
    end
    Note over M,B: #60 state contract is still under review in PR #103
    alt empty list
      B-->>S: suggestions: [] (no photo model for this crop)
      S-->>F: describe it instead
    else suggestions
      B-->>S: suggestions: [problem_id, confidence]
      S-->>F: current: confirm screen, "Not sure" below 75%; target #72 adds Possible issue / state-specific copy
    end
  end
```
