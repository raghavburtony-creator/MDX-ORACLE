# 02 Components

> **Illustrates:** [A2](../architecture/overview.md#a2-overview), [A2.1](../architecture/overview.md#a21-components). The specs win if they differ.

**At a glance**

- **What it is:** Component diagram: the parts of the system.
- **In plain words:** Screens, backend, photo model, database package and APEX, and who calls whom.
- **Related files:** [overview.md (A2.1)](../architecture/overview.md) · [endpoints.md (A8)](../architecture/endpoints.md)
- **Diagram:** this page is the diagram (below).

```mermaid
flowchart TB
  subgraph phone[Farmer phone]
    screens[TypeScript screens]
  end
  subgraph vm[OCI Compute VM, Ubuntu]
    caddy[Caddy, HTTPS]
    api[Python backend, FastAPI]
    photoai["Photo AI: ml/diagnose.py, onnxruntime"]
  end
  subgraph adb[Autonomous AI Database 26ai]
    tables[(Governed tables + sources)]
    vec["Symptom + knowledge Vector Search"]
    pkg[PL/SQL advice_pkg + review_pkg]
    views["v_* + dq_* read-only views"]
    apexapp["Seven-page APEX app"]
    analytics["Select AI (account pending)"]
    publicpage["Public APEX residue page, runs as analytics_ro"]
  end
  obj[Private OCI Object Storage]
  browser[Authenticated officer browser]
  visitor[Any browser, no sign-in]
  env[EnvironmentalDataProvider]
  screens -->|HTTPS| caddy --> api
  api --> photoai
  api -->|python-oracledb advice queries| pkg
  api -->|scan insert| tables
  api -->|private photo storage| obj
  pkg --> tables
  pkg --> vec
  tables --> views --> apexapp
  views --> analytics
  views -->|three Ministry views| publicpage
  visitor -->|HTTPS| publicpage
  env --> api
```
