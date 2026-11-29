# Security and privacy

> **Part of:** [Architecture spec](README.md) · **Sections:** A12 · **Implements:** [D-19](../decisions/accounts.md) · **Read with:** [deployment.md](deployment.md) (A11)

## A12 Security and privacy


- Database and OCI credentials only in a `.env` file on the VM and on teammates' laptops. `.env` is in `.gitignore`.
- The backend uses a database user with limited rights. APEX uses its own workspace user.
- The Object Storage bucket is private. The backend reads and writes photos with an instance principal (no keys on the VM).
- No personal data collected.
- The database access list allows only the VM's IP and the team's IPs.
