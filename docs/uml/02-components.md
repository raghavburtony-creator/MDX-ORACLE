# 02 Components

> **Illustrates:** [A2](../architecture/overview.md#a2-overview), [A2.1](../architecture/overview.md#a21-components). The specs win if they differ.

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
  pkg --> tables
  pkg --> vec
  browser -->|HTTPS| apexapp --> tables
```
