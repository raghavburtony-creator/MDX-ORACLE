# 13 Sequence: farmer key and token

> **Illustrates:** [A8](../architecture/endpoints.md) (`POST /api/farmer/session`), [A12](../architecture/security.md) (farmer identity). The specs win if they differ.

**At a glance**

- **What it is:** Sequence: the farmer key and token.
- **In plain words:** The phone makes a random key once, swaps it for a token that lasts 24 hours, and sends the token with each farmer request. The My Reports screens (#80) use it for the farmer's own report routes (#78).
- **Related files:** [endpoints.md (A8)](../architecture/endpoints.md) · [security.md (A12)](../architecture/security.md) · [decisions: rules (D-35)](../decisions/rules.md)
- **Diagram:** this page is the diagram (below).

```mermaid
sequenceDiagram
  actor F as Farmer
  participant S as Screens
  participant I as IndexedDB
  participant B as Backend
  F->>S: opens the app
  S->>I: read the key, or save a new random one
  Note over S,I: if the phone cannot store it, the rest of the app still works
  F->>S: does something that needs a farmer route (My Reports)
  opt no token in memory
    S->>B: POST /api/farmer/session, key in the body
    B-->>S: token, valid 24 hours
  end
  S->>B: farmer request with Authorization Bearer token
  opt 401, token expired or refused
    S->>B: POST /api/farmer/session
    B-->>S: new token
    S->>B: the same request, once more
  end
  B-->>S: reply
```
