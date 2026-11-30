# Deployment, accounts and budget

> **Part of:** [Architecture spec](README.md) · **Sections:** A11–A11.1 · **Implements:** [D-07](../decisions/stack.md), [D-19, D-20](../decisions/accounts.md) · **Read with:** [security.md](security.md) (A12), [uml/03](../uml/03-deployment.md)

**At a glance**

- **What it is:** How the parts connect on Oracle Cloud, and the accounts and budget (A11).
- **In plain words:** The plan, not yet tried: everything on Always Free, one VM with the backend behind HTTPS and one Autonomous AI Database with APEX, kept scripted so it can move to the backup account.
- **Related files:** [security.md (A12)](security.md) · [uml/03 deployment](../uml/03-deployment.md) · [decisions: accounts](../decisions/accounts.md) · [risks.md (A18)](risks.md)

```mermaid
flowchart LR
  G["GitHub repo"] --> V["Always Free VM: Caddy HTTPS -> FastAPI"]
  V -->|TLS, VM IP on access list| DB["Autonomous AI Database cropdb"]
  DB --> AP["APEX"]
  B["Backup account"] -.->|rebuilt from scripts| V
```

## A11 Connecting the parts on Oracle Cloud (not yet tried)

1. Create an Always Free Autonomous AI Database; run the `/db` scripts in Database Actions.
2. Create an Always Free Ubuntu 24.04 VM with a public IP. In the network security rules, open TCP 80 and 443 to everyone, and 22 (SSH) only to the team's IPs.
3. Copy the code to the VM and run `sudo bash deploy/setup.sh <vm-public-ip>` ([README, Deploy](../../README.md#deploy)). It opens 80 and 443 in the VM's firewall, installs Caddy and the Python packages, copies the backend and `ml/models` to `/opt/cropapp`, runs the backend as the systemd service `cropapp` (only on the VM, port 8000) and puts Caddy in front at `https://<vm-ip>.sslip.io` and `https://<vm-ip>.nip.io` (some networks refuse to look up one of them), so no domain has to be bought. It serves a test page until the screens are built. Run it again to update. Tried on a laptop only (the app behind Caddy), not yet on a VM.
4. Add the VM's IP to the database access list and allow TLS without a wallet; copy the connection string.
5. On the VM, edit `/opt/cropapp/.env` (made from [env.example](../../env.example)) and fill in `DB_USER` (`cropapp`), `DB_PASSWORD` and `DB_DSN` (the TLS connection string), then `sudo systemctl restart cropapp`. At startup the backend makes one pool with `oracledb.create_pool(user=..., password=..., dsn=...)` in thin mode (`backend/db.py`); without these settings it answers with mock replies ([A8](endpoints.md)).
6. Build the dashboard in APEX, opened from the database page.

### A11.1 Accounts and budget

**Accounts can't be linked**, and credits can't be combined or moved: each resource is paid from the account it runs in. So we avoid needing credit at all:

**What happens when credit runs out:** no card is on file, so nothing is charged. Paid resources stop (and may later be deleted); Always Free resources keep running. Never upgrade an account to Pay As You Go.

**Run the core app on Always Free resources**, so the demo keeps working even if credit runs out:
- Autonomous AI Database, Always Free (APEX and Vector Search included; check 26ai is offered at creation)
- Compute VM: Ampere A1 Always Free (up to 2 OCPUs, 12 GB) or the AMD micro VM if Ampere is out of capacity ([Oracle's limits](https://docs.oracle.com/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm), checked 28 Nov)
- Object Storage within the free allowance
- In-database ONNX embedding model (free) instead of Cohere Embed
The prototype needs no paid service.

Always Free limits: the database stops after 7 days without use (restart it in the console; open the app the day before the pitch). Ampere capacity in London is sometimes full, so retry or use the micro VM.

**Working together:** the main account's owner adds the other 4 teammates as users in that account (Identity, then Users and groups), in a group with rights to the project compartment. Everyone works on the same database and VM; the other accounts are backups.

**Moving to another account** (credit runs out, or the account has a problem). Code is in GitHub, so nothing is lost:
1. New account: create Always Free database, VM and bucket (same names).
2. Run the `/db` scripts in the order in [db/README.md](../../db/README.md#run-order) (the seed script loads the `/data` CSVs).
3. Import the APEX app from `/apex`.
4. Export `scans` from the old database as CSV and load them (or skip if they're demo data).
5. Run `/deploy` setup on the new VM and update `.env`.
6. Point the domain name to the new VM's IP.
About 1-2 hours. Do one practice move before 2 Dec.

| Account | Region | Holds |
|---|---|---|
| **Main** (one London account) | London | Production database, VM, bucket, APEX. This is the demo |
| **Backup** (a second London account) | London | Copy of the deployment, rebuilt from GitHub scripts, in case the main account has a problem on 4 Dec |
| Others | Any | Each teammate's own Always Free database for testing SQL |

**Day-one checks for every account:** home region (Profile, then Tenancy), credit left and end date (Billing & Cost Management). Turn on a budget alert in each account (e.g. at $100).

**Don't create** a dedicated AI cluster: it bills every hour and is likely beyond one account's $300.
