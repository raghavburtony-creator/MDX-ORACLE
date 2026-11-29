# Security and privacy

> **Part of:** [Architecture spec](README.md) · **Sections:** A12 · **Implements:** [D-19](../decisions/accounts.md) · **Read with:** [deployment.md](deployment.md) (A11)

**At a glance**

- **What it is:** Security and privacy rules (A12).
- **In plain words:** Credentials live only in `.env`, no personal data is collected, and the database accepts only the server's and the team's addresses. For the prototype, [D-26](../decisions/accounts.md#d-26-the-backend-connects-as-cropapp-database-access-is-limited-to-the-server) wins over the "limited rights" line below: the backend connects as `cropapp`.
- **Related files:** [deployment.md (A11)](deployment.md) · [endpoints.md (A8)](endpoints.md) · [decisions: accounts (D-26)](../decisions/accounts.md)

```mermaid
flowchart LR
  E[".env: database and OCI credentials"] --> B["Backend on the VM"]
  B -->|access list: VM and team IPs| DB["cropdb"]
  A["APEX: its own workspace user"] --> DB
```

## A12 Security and privacy

- Database and OCI credentials only in a `.env` file on the VM and on teammates' laptops. `.env` is in `.gitignore`.
- The backend uses a database user with limited rights. APEX uses its own workspace user.
- The Object Storage bucket is private. The backend reads and writes photos with an instance principal (no keys on the VM).
- No personal data collected.
- The database access list allows only the VM's IP and the team's IPs.
