# Security and privacy

> **Part of:** [Architecture spec](README.md) · **Sections:** A12 · **Implements:** [D-19](../decisions/accounts.md), [D-26](../decisions/accounts.md#d-26-the-backend-connects-as-cropapp-database-access-is-limited-to-the-server) · **Read with:** [deployment.md](deployment.md) (A11)

**At a glance**

- **What it is:** Security and privacy rules (A12).
- **In plain words:** Credentials live only in `.env`, uploads must be real images of 10 MB or less, SQL always uses bind variables, no personal data is collected, and only the server (and teammates while they need it) can reach the database.
- **Related files:** [deployment.md (A11)](deployment.md) · [endpoints.md (A8)](endpoints.md) · [decisions: accounts (D-26)](../decisions/accounts.md)

```mermaid
flowchart LR
  U["Photo upload"] --> C{"Image, 10 MB or less?"}
  C -->|no| X["413 or 415"]
  C -->|yes| B["Backend on the VM"]
  E[".env: database and OCI credentials"] --> B
  B -->|bind variables, as cropapp| DB["cropdb: access list"]
  A["APEX: its own workspace user"] --> DB
```

## A12 Security and privacy

- Database and OCI credentials only in a `.env` file on the VM and on teammates' laptops. `.env` is in `.gitignore`. The committed `env.example` lists the names (`DB_USER`, `DB_PASSWORD`, `DB_DSN`), never values.
- For the prototype the backend connects as the app user `cropapp`, which owns the tables. A user with only EXECUTE on `advice_pkg` and INSERT on `scans` is good-to-have ([D-26](../decisions/accounts.md#d-26-the-backend-connects-as-cropapp-database-access-is-limited-to-the-server), issue #20). APEX uses its own workspace user.
- SQL uses bind variables only, never string formatting. The backend's queries are fixed strings in `backend/db.py`; typed text only goes in the binds (checked by `backend/tests`).
- An uploaded photo must open as an image (the file name and content type aren't trusted) and be **10 MB** (10 × 1024 × 1024 bytes) or smaller. Too large returns 413; not an image returns 415. In both cases nothing is processed.
- The Object Storage bucket is private. The backend reads and writes photos with an instance principal (no keys on the VM).
- On the server, only TCP 80 and 443 are open to everyone, and 22 (SSH) only to the team's IPs. The backend runs as the unprivileged user `cropapp` and listens only on the VM itself; Caddy serves HTTPS and refuses request bodies over 11 MB. Only root and that user can read `.env` ([deploy/](../../deploy/)).
- No personal data collected.
- The database access list allows only the server's IP, plus teammates' IPs only while they need it ([D-26](../decisions/accounts.md#d-26-the-backend-connects-as-cropapp-database-access-is-limited-to-the-server)).
