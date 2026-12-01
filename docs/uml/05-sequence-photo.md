# 05 Sequence: photo diagnosis

> **Illustrates:** [A3](../architecture/user-flow.md#a3-final-user-flow), [A4](../architecture/photo-ai.md), [A8](../architecture/endpoints.md) (`POST /api/diagnose`). The specs win if they differ.

**At a glance**

- **What it is:** Sequence: a photo diagnosis.
- **In plain words:** The photo goes from the phone to the backend and the model; a state, model identifier and up to three possible problems come back.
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
  B->>B: resolve client IP, trust X-Forwarded-For only from TRUSTED_PROXY_IPS
  B->>B: enforce 30 photo requests per client IP in 60 seconds
  alt rate limit exceeded
    B-->>S: 429 Too Many Requests (Retry-After: 60)
    S-->>F: try again in a minute
  else within rate limit
    B->>B: refuse over 8 MB (413) and non-JPEG/PNG/WebP photos (415)
    alt LEAF_GATE_ENABLED
      B->>B: verify gate model checksum and validation threshold
      alt gate unavailable
        B-->>S: demo-marked UNSUPPORTED in development, 503 in production
      else gate rejects non-leaf
        B-->>S: UNSUPPORTED, crop model is not called
      else gate accepts leaf
        B->>M: diagnose(photo_bytes, crop)
        M-->>B: D-34 state + up to 3 suggestions + model_name
        B-->>S: state + suggestions + model_name
      end
    else gate disabled (default)
      B->>M: diagnose(photo_bytes, crop)
      M-->>B: D-34 state + up to 3 suggestions + model_name
      B-->>S: state + suggestions + model_name
    end
    S-->>F: farmer confirms a possible issue, #72 owns state-specific wording
  end
```
