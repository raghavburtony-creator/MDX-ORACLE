# Decisions: technology stack

> **Part of:** [Decision log](README.md) · **Entries:** D-07 to D-10, Q-01, Q-02 · **Details in:** [overview.md](../architecture/overview.md) (A2), [photo-ai.md](../architecture/photo-ai.md) (A4), [research/technology.md](../research/technology.md) (P1)

**At a glance**

- **What it is:** Technology decisions D-07 to D-10, Q-01, Q-02.
- **In plain words:** A web app on an OCI VM plus APEX; the database holds all data and logic; our own photo model; TypeScript screens and a Python backend.
- **Related files:** [overview.md (A2)](../architecture/overview.md) · [photo-ai.md (A4)](../architecture/photo-ai.md) · [technology.md (P1)](../research/technology.md) · [index](README.md)

```mermaid
flowchart LR
  D["D-07 to D-10, Q-01, Q-02"] --> A2["A2 components"]
  D --> A4["A4 photo AI"]
  D --> A5["A5 text AI"]
  D --> A8["A8 requests"]
```

### D-07 A custom web app on an OCI VM, plus an APEX dashboard

**Status:** Accepted. Custom web app (VS Code, Claude Code or Codex, GitHub) on an OCI Compute VM, plus an Oracle APEX dashboard on the same database. Detail: [A2](../architecture/overview.md#a2-overview).

### D-08 The database holds all data and logic

**Status:** Accepted. Oracle Autonomous AI Database (26ai) holds all data and logic: Vector Search for symptom matching, PL/SQL for the legal filter and dose. Detail: [A5](../architecture/text-ai.md), [A7](../architecture/advice-rules.md).

### D-09 Photo AI is core: our own model

**Status:** Accepted, 28 Nov 2026. Our own MobileNetV3 model in `ml/models`, run with ONNX on the VM. Typed symptoms cover pests and act as backup. Detail: [A4](../architecture/photo-ai.md), [ml/README.md](../../ml/README.md).

### D-10 TypeScript screens, Python backend

**Status:** Accepted, 29 Nov 2026 (the user). TypeScript screens (Shruti); Python with FastAPI and `python-oracledb` for the backend (Roni, Ismail). Detail: [A2.1](../architecture/overview.md#a21-components).

### Q-01 Skip Object Storage and Select AI in the prototype

**Status:** Accepted, 29 Nov 2026 (the user). Skip Object Storage and Select AI in the prototype. Photos are not stored: `scans.photo_object_name` stays empty. Detail: [P1](../research/technology.md#p1-technology).

### Q-02 Suggested tools for the build

**Status:** Decided, 29 Nov 2026 (the user). Amended by the database work: `advice_pkg` returns table rows (pipelined functions), not JSON; the backend turns the rows into JSON for the screens (call contract in `db/README.md`). Plain TypeScript built with Vite, no framework, served by FastAPI; a free HTTPS name `<vm-ip>.sslip.io` for Caddy.