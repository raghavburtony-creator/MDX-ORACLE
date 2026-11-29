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
    tables[(Tables)]
    vec["Text AI: all_MiniLM_L12_v2 + Vector Search"]
    pkg[PL/SQL advice_pkg]
    apexapp[APEX dashboard]
  end
  browser[Officer browser]
  screens -->|HTTPS| caddy --> api
  api --> photoai
  api -->|python-oracledb| pkg
  api -->|INSERT scans| tables
  pkg --> tables
  pkg --> vec
  browser -->|HTTPS| apexapp --> tables
```
