# 03 Deployment on OCI

> **Illustrates:** [A11](../architecture/deployment.md), [A11.1](../architecture/deployment.md#a111-accounts-and-budget), [A12](../architecture/security.md). The specs win if they differ.

**At a glance**

- **What it is:** Deployment diagram on OCI.
- **In plain words:** Where each part runs: the VM, the Autonomous AI Database and APEX, all Always Free.
- **Related files:** [deployment.md (A11)](../architecture/deployment.md) · [security.md (A12)](../architecture/security.md)
- **Diagram:** this page is the diagram (below).

```mermaid
flowchart LR
  subgraph main["Main account, London (Always Free)"]
    vm["Compute VM, Ubuntu: Ampere A1 or AMD micro<br/>Caddy (HTTPS) in front of the cropapp service<br/>(backend + ml/models, local port 8000)"]
    db["Autonomous AI Database, cropdb<br/>access list: VM IP + team IPs"]
    bucket["Object Storage, private<br/>(only if time allows)"]
  end
  subgraph backup["Backup account, London"]
    copy["Same setup, rebuilt from GitHub scripts"]
  end
  gh[(GitHub repo)]
  phone([Phone]) -->|"HTTPS, vm-ip.sslip.io or vm-ip.nip.io"| vm
  vm -->|TLS, no wallet| db
  vm -.->|instance principal| bucket
  gh -->|deploy/ scripts, db/ scripts, data/ CSVs, apex/ export| main
  gh -.->|"move accounts (1-2 hours)"| backup
```
