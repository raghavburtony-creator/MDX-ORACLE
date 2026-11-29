# Security and privacy

> **Part of:** [Architecture spec](README.md) · **Sections:** A12 · **Implements:** [D-19](../decisions/accounts.md) · **Read with:** [deployment.md](deployment.md) (A11)

**At a glance**

- **What it is:** Security and privacy rules (A12).
- **In plain words:** Secrets stay in `.env`, uploads are checked, SQL uses bind variables, and only the server can reach the database.
- **Related files:** [deployment.md (A11)](deployment.md) · [endpoints.md (A8)](endpoints.md) · [decisions: accounts (D-26)](../decisions/accounts.md)

```mermaid
flowchart LR
  U["Photo upload"] --> C{"Image and small enough?"}
  C -->|no| X["4xx"]
  C -->|yes| B["Backend"]
  B -->|bind variables, .env credentials| DB["cropdb: VM IP only"]
```

## A12 Security and privacy

- Database and OCI credentials only in a `.env` file on the VM and on teammates' laptops. `.env` is in `.gitignore`.
- The backend uses a database user with limited rights. APEX uses its own workspace user.
- The Object Storage bucket is private. The backend reads and writes photos with an instance principal (no keys on the VM).
- No personal data collected.
- The database access list allows only the VM's IP and the team's IPs.
