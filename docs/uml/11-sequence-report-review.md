# 11 Sequence: farmer report submission and officer review

> **Implements:** Issue #65 · **Illustrates:** [A8](../architecture/endpoints.md), [A12](../architecture/security.md), [A21.13](../architecture/expansion.md#a2113-farmer-app-shell-and-report-follow-up). The specs win if they differ.

**At a glance**

- **What it is:** Submission of farmer-confirmed evidence, private photo storage and the officer review lifecycle.
- **In plain words:** A farmer's signed token scopes the report. The photo is validated and stored privately. An officer reviews it through a database package that rejects illegal status changes.
- **Related files:** [endpoints.md (A8)](../architecture/endpoints.md) · [security.md (A12)](../architecture/security.md) · [database.md (A6)](../architecture/database.md) · [db/08_reports.sql](../../db/08_reports.sql)

```mermaid
sequenceDiagram
  actor F as Farmer
  participant P as PWA
  participant B as FastAPI
  participant S as Private photo storage
  participant DB as Oracle
  actor O as Officer

  F->>P: Confirm problem and send report
  P->>B: POST /api/farmer-reports with FARMER token and photo
  B->>B: Validate token, crop/problem and photo type/size
  B->>S: Store validated photo using generated object name
  S-->>B: Opaque object name
  B->>DB: INSERT report with owner hash and photo metadata
  DB-->>B: report_id
  B-->>P: 201 NEW, Awaiting verification

  O->>B: GET /api/farmer-reports with officer token
  O->>B: GET /api/officer/farmer-reports with officer token
  B->>DB: SELECT report queue without owner hash or object name
  DB-->>B: Reports
  B-->>O: Review queue
  O->>B: POST review decision and notes
  B->>DB: review_pkg.review_report
  DB->>DB: Lock report and validate transition
  alt Allowed transition
    DB->>DB: Insert report_reviews and update status
    DB-->>B: Commit
    B-->>O: Updated report and review timeline
  else Illegal transition
    DB-->>B: ORA-20002
    B-->>O: 409 transition refused
  end
  O->>B: GET report photo
  B->>S: Read private object (officer role already checked)
  S-->>B: Photo bytes
  B-->>O: Private no-store photo response
```

**Status transitions**

- NEW → UNDER_REVIEW, NEEDS_INFO, VERIFIED or REJECTED
- UNDER_REVIEW → NEEDS_INFO, VERIFIED or REJECTED
- NEEDS_INFO → UNDER_REVIEW, VERIFIED or REJECTED
- VERIFIED → RESOLVED
- REJECTED and RESOLVED are terminal

Every successful transition writes the reviewer identity and role, timestamp, previous status, decision and notes. A farmer token receives 403 on officer routes. The report queue never returns the farmer owner hash or storage object name.
