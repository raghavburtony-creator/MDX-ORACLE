# Decisions: technology stack

> **Part of:** [Decision log](README.md) · **Entries:** D-07 to D-10, Q-01, Q-02, D-30, D-33 · **Details in:** [overview.md](../architecture/overview.md) (A2), [expansion.md](../architecture/expansion.md) (A21), [security.md](../architecture/security.md) (A12), [photo-ai.md](../architecture/photo-ai.md) (A4)

**At a glance**

- **What it is:** Technology decisions D-07 to D-10, Q-01, Q-02, D-30 and D-33.
- **In plain words:** The existing web app and Oracle stack gain private photo storage, governed read-only Select AI and a production mode that never serves mocks.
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

**Status:** Accepted, 29 Nov 2026 (the user). Superseded by D-30. The prototype may omit photo storage and Select AI; the expanded platform adds private Object Storage and Select AI restricted to read-only analytical views. Detail: [A21.4](../architecture/expansion.md#a214-knowledge-corpus-and-vector-search), [A21.6](../architecture/expansion.md#a216-natural-language-analytics), [A12](../architecture/security.md#a12-security-and-privacy).

### D-30 Private photo storage and read-only Select AI are in scope

**Status:** Decided, 30 Nov 2026 (repo owner). Supersedes Q-01. Amended by D-42, 1 Dec 2026: the Select AI part is not built (#69 closed); private photo storage still applies. Store report photos in a private OCI Object Storage bucket through a storage interface. Select AI may query only approved read-only `v_*` views; it never gets production-table write access. Detail: [A21.4](../architecture/expansion.md#a214-knowledge-corpus-and-vector-search), [A21.6](../architecture/expansion.md#a216-natural-language-analytics), [A12](../architecture/security.md#a12-security-and-privacy).

### D-33 Production never falls back to mocks

**Status:** Decided, 30 Nov 2026 (repo owner). Use `APP_ENV` to distinguish development from production. Development mocks are explicitly marked as demo data; production fails at startup if database settings or the required model are missing and never returns mock agricultural answers. Detail: [A21.11](../architecture/expansion.md#a2111-security-roles-and-production-behaviour), [A12](../architecture/security.md#a12-security-and-privacy).

### Q-02 Suggested tools for the build

**Status:** Decided, 29 Nov 2026 (the user). Amended by the database work: `advice_pkg` returns table rows (pipelined functions), not JSON; the backend turns the rows into JSON for the screens (call contract in `db/README.md`). Plain TypeScript built with Vite, no framework, served by FastAPI and installable as a PWA; a free HTTPS name `<vm-ip>.sslip.io` for Caddy.
