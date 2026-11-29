# 10 Sequence: Save a scan

> **Illustrates:** [Q-08](../decisions/rules.md#q-08-when-a-scan-is-saved), [A6](../architecture/database.md) (`scans`), [A8](../architecture/endpoints.md) (`POST /api/scans`). The specs win if they differ.

**At a glance**

- **What it is:** Sequence: Save a scan.
- **In plain words:** After the farmer's choice the screens send one request; the backend writes one demo row, and a failed save is only logged.
- **Related files:** [endpoints.md (A8)](../architecture/endpoints.md) · [database.md (A6)](../architecture/database.md) · [dashboard.md (A10)](../architecture/dashboard.md)
- **Diagram:** this page is the diagram (below).

```mermaid
sequenceDiagram
  actor F as Farmer
  participant S as Screens
  participant B as Backend
  participant D as cropdb
  F->>S: taps "This one", "None of these" or "Not sure"
  S->>B: POST /api/scans (crop, chosen problem or none, photo guess, water)
  B->>D: INSERT INTO scans, demo_flag Y, model_name, bind variables
  alt saved
    D-->>B: ok
    B-->>S: saved true
  else the insert fails
    D-->>B: error
    B->>B: log the error
    B-->>S: saved false, the farmer's answer is not affected
  end
```
