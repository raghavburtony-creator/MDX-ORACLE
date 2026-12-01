# 12 Sequence: My Reports (list, detail, reply)

> **Implements:** Issue #78 · **Illustrates:** [A8](../architecture/endpoints.md), [A12](../architecture/security.md), [A6](../architecture/database.md). The specs win if they differ.

**At a glance**

- **What it is:** How a farmer follows a report after sending it, and answers an officer who asked for more.
- **In plain words:** The phone shows only its own reports. Opening one shows what happened and when. If the officer asked a question, the farmer can answer once the report says "more details needed". A retry never makes a second report.
- **Related files:** [endpoints.md (A8)](../architecture/endpoints.md) · [security.md (A12)](../architecture/security.md) · [database.md (A6)](../architecture/database.md) · [11-sequence-report-review.md](11-sequence-report-review.md) · [db/09_my_reports.sql](../../db/09_my_reports.sql)

```mermaid
sequenceDiagram
  actor F as Farmer
  participant P as PWA
  participant B as FastAPI
  participant DB as Oracle

  F->>P: Send report (the phone keeps a submission id)
  P->>B: POST /api/farmer-reports with FARMER token and Idempotency-Key
  B->>DB: Find report by owner hash and key
  alt Key already used by this farmer
    DB-->>B: First report
    B-->>P: 200 same ref, nothing stored
  else New key
    B->>DB: INSERT report
    B-->>P: 201 ref, NEW
  end

  F->>P: Open My Reports
  P->>B: GET /api/farmer-reports/mine
  B->>DB: SELECT reports WHERE owner hash = token
  B-->>P: Own reports only

  F->>P: Open one report
  P->>B: GET /api/farmer-reports/{ref}
  B->>DB: SELECT report, reviews, replies WHERE owner hash = token
  alt Not this farmer's report
    B-->>P: 404
  else Own report
    B-->>P: Status, timeline, officer note, open request
  end

  F->>P: Answer the officer
  P->>B: POST /api/farmer-reports/{ref}/reply
  B->>DB: INSERT reply only if status is NEEDS_INFO
  alt Status is NEEDS_INFO
    DB-->>B: 1 row
    B-->>P: 201 updated timeline
  else Any other status
    DB-->>B: 0 rows
    B-->>P: 409
  end
```

A reply never changes the report status; only `review_pkg` does (see [11](11-sequence-report-review.md)). The timeline shows decisions, dates, officer notes and farmer replies, never the reviewer id, owner hash or photo object name. With no database the routes answer with one sample report flagged `mock: true` and `demo: true`.
