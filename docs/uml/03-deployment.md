# 03 Deployment on OCI

> **Illustrates:** [A11](../architecture/deployment.md), [A11.1](../architecture/deployment.md#a111-accounts-and-budget), [A12](../architecture/security.md). The specs win if they differ.

**At a glance**

- **What it is:** Deployment diagram on OCI.
- **In plain words:** The VM holds the protected `.env`, runs FastAPI behind Caddy, and reaches `cropdb` over allow-listed TCPS without a wallet; the private photo bucket, the governed Autonomous AI Database and the public APEX residue page (one dashboard, D-41, on the spare copy `cropdbscratch`, D-46) are separate.
- **Related files:** [deployment.md (A11)](../architecture/deployment.md) · [security.md (A12)](../architecture/security.md)
- **Diagram:** this page is the diagram (below).

```mermaid
flowchart LR
  subgraph main["Main account, London (Always Free)"]
    vm["Compute VM: Ampere A1 or AMD micro<br/>Caddy + FastAPI + PWA<br/>.env root:cropapp 0640"]
    db["Autonomous AI Database, cropdb<br/>governed tables + read-only views"]
    bucket["Object Storage, private report-photo bucket"]
  end
  subgraph backup["Backup account, London"]
    copy["Same setup, rebuilt from GitHub scripts"]
  end
  gh[(GitHub repo)]
  phone["Farmer phone<br/>installed TypeScript PWA"]
  phone -->|"HTTPS app shell and live /api only, vm-ip.sslip.io or vm-ip.nip.io"| vm
  vm -->|"TLS without wallet; VM IP allow-listed (/32)"| db
  vm -.->|instance principal| bucket
  db --> views["Approved v_* views"]
  analytics_ro["analytics_ro: SELECT only"] --> views
  gh -->|deploy/ scripts, db/ scripts, data/ CSVs, apex/ export| main
  gh -.->|"move accounts (1-2 hours)"| backup
```
