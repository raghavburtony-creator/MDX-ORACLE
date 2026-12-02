# Deployment, accounts and budget

> **Part of:** [Architecture spec](README.md) · **Sections:** A11–A11.1 · **Implements:** [D-07](../decisions/stack.md), [D-19, D-20](../decisions/accounts.md) · **Read with:** [security.md](security.md) (A12), [uml/03](../uml/03-deployment.md)

**At a glance**

- **What it is:** How the parts connect on Oracle Cloud, and the accounts and budget (A11).
- **In plain words:** The VM is deployed behind HTTPS; the database allow-list and VM connection settings are the remaining live steps for issue #20. Everything stays on Always Free and scripted so it can move to the backup account.
- **Related files:** [security.md (A12)](security.md) · [uml/03 deployment](../uml/03-deployment.md) · [decisions: accounts](../decisions/accounts.md) · [risks.md (A18)](risks.md)

```mermaid
flowchart LR
  G["GitHub repo"] --> V["Always Free VM: Caddy HTTPS -> FastAPI + PWA files"]
  V -->|TLS, VM IP on access list| DB["Autonomous AI Database cropdb"]
  DB --> AP["APEX"]
  B["Backup account"] -.->|rebuilt from scripts| V
```

## A11 Connecting the parts on Oracle Cloud (VM deployment tested; database access still pending)

1. Create an Always Free Autonomous AI Database; run the `/db` scripts in Database Actions.
2. Create an Always Free Ubuntu 24.04 VM with a public IP. In the network security rules, open TCP 80 and 443 to everyone, and 22 (SSH) only to the team's IPs.
3. Copy the code to the VM and run `sudo bash deploy/setup.sh <vm-public-ip>` ([README, Deploy](../../README.md#deploy)). It opens 80 and 443 in the VM's firewall, installs Caddy and the Python packages, copies the backend and `ml/models` to `/opt/cropapp`, runs the backend as the systemd service `cropapp` (only on the VM, port 8000, with Uvicorn's `--no-proxy-headers` so the app's own `TRUSTED_PROXY_IPS` check sees Caddy as the peer) and puts Caddy in front at `https://<vm-ip>.sslip.io` and `https://<vm-ip>.nip.io` (some networks refuse to look up one of them), so no domain has to be bought. When the database settings are present, it serves a test page until the screens are built. If the settings are blank, Caddy remains installed but the backend is intentionally disabled, so the app endpoint is not ready until step 5. Run the script again to update. The VM's HTTPS endpoint answered 200 and survived a reboot on 30 Nov; that did not verify the database connection.
4. In the database's **Network access** list, remove any broad entry such as `0.0.0.0/0` or “everywhere” and allow only the VM's public egress IP as a single-host `/32` entry. Confirm that egress IP from the VM/OCI console; never commit it. Add a teammate's public IP only while that person is actively testing, then remove it. Enable TLS without a wallet and without requiring mutual TLS; copy the TLS connection string from Database Actions. The backend uses python-oracledb Thin mode and passes that TCPS string as `DB_DSN`; no Oracle Client, wallet file or wallet directory is needed (Q-21). Before changing the OCI access list, state the exact operation, compartment, region and cost and obtain approval. After restricting it, test from a separate laptop whose public IP is not listed (using its own approved test credentials); the connection must be rejected by the network access list. Then rerun `deploy/verify-db.sh` on the VM. Do not copy `/opt/cropapp/.env` to the test laptop.
5. Edit `/opt/cropapp/.env` on the VM (created from [env.example](../../env.example) by `setup.sh`; never copy a developer's local `.env`) using `sudoedit`, and fill in `DB_USER` (`cropapp`), `DB_PASSWORD` and `DB_DSN` (the TLS/TCPS connection string). Also set `TOKEN_SIGNING_KEY` (at least 32 random characters). The `.env` file is owned by `root:cropapp` with mode `0640`; the service reads it, and it must never be copied into Git or shared in chat. At startup the backend makes one pool with `oracledb.create_pool(user=..., password=..., dsn=...)` in Thin mode (`backend/db.py`). The deployment script enforces `APP_ENV=production`; it deliberately leaves the backend service disabled until all three `DB_` values are non-empty. After saving the settings, run `sudo systemctl enable --now cropapp`. Production refuses missing or partial DB settings and missing `ml/models/crop_model.onnx` / `labels.json`; it never serves fixture advice. `deploy/verify-db.sh` then checks `/api/health` is `database: ok` and calls `/api/check-product?q=lindane`, requiring a live `BANNED` result. The checked-in template uses `APP_ENV=development` for local work, where fixtures carry both `mock: true` and `demo: true`. Keep `LEAF_GATE_ENABLED=false` until issue #106 has a reviewed dataset, a validation-selected threshold, held-out results and measured VM resources. If enabled, production startup refuses a missing/invalid gate; development returns a visibly marked demo response instead of running crop diagnosis when the gate is unavailable. Set `CORS_ORIGINS` only when a browser on a different origin must call the API. The photo endpoint accepts JPEG, PNG and WebP up to 8 MB and defaults to 30 requests per client IP per minute; the in-process limiter assumes one backend worker. Uvicorn stays bound to loopback behind Caddy and the template's `TRUSTED_PROXY_IPS=127.0.0.1,::1` covers a same-VM Caddy proxy. The backend reads `X-Forwarded-For` only when the socket peer is one of those trusted IPs, then walks the forwarded chain from right to left to select the client rather than sharing one Caddy rate-limit bucket. Do not trust forwarded headers from public peers. See [A8](endpoints.md) and [A12](security.md).

   **Model-loading privileges:** after `04_embeddings.sql` has successfully loaded the ONNX model, sign in as `ADMIN` and run `db/00c_revoke_model_grants.sql`. This removes the temporary `DB_DEVELOPER_ROLE`, `DBMS_CLOUD` and `DATA_PUMP_DIR` privileges from `cropapp`. Only run `db/00b_model_grants.sql` again when the model must actually be downloaded/loaded again; revoke the grants again afterwards. D-26 keeps `cropapp` as the prototype schema/backend account; a separate least-privilege backend user was deferred as a good-to-have.
6. Built screens: set any public `VITE_*` build values, build `frontend/` (Vite reads them at build time) and copy `frontend/dist` before running `setup.sh` (README, Deploy). FastAPI serves the built app plus `/manifest.webmanifest` and `/sw.js`; Caddy supplies the HTTPS required for installation and refuses request bodies over 9 MB (the photo limit is 8 MB). The service worker stores only the app shell and icons, never `/api/*` replies.
7. The 4 December prototype will host its one-page APEX residue dashboard (not yet built) on the primary `cropdb` database. `cropdbscratch` is a same-account scratch/spare validation database, not the live dashboard host or the separate backup account in D-20. Its read-only SQL assets are in [apex/](../../apex/README.md) and its design is in [A10](dashboard.md). The APEX application is public with no sign-in under [D-39](../decisions/rules.md#d-39-the-one-page-residue-dashboard-is-public) and shows Ministry residue results only. It is the only dashboard ([D-41](../decisions/scope.md#d-41-one-dashboard-the-public-residue-page)). Use `analytics_ro`, not `CROPAPP`, as the parsing schema after #67 creates it and grants the approved views. The live app and export are not yet in the repository; do not publish the dashboard before it is built on `analytics_ro` and exported to `apex/`.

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

**Check before the demo:** from `/opt/cropapp` on the VM, run the read-only production check:

```sh
.venv/bin/python -m backend.production_smoke
```

It calls the loopback API and requires `/api/health` to report `database: ok`, then requires `/api/check-product?q=lindane` to return a `BANNED` match with `mock: false`. It makes only two GET requests and does not read credentials or write to Oracle. To check the HTTPS endpoint from another machine, pass its origin as the one argument, for example `python -m backend.production_smoke https://<vm-ip>.sslip.io`; remote HTTP URLs are refused.

A `database: ok` health status means the app and database answer; `down` means the app cannot query it (check that the database is not stopped, that the VM's IP is on its access list, and the `DB_` values); `mock` means the `DB_` settings are missing ([A8](endpoints.md)).

**Working together:** the main account's owner adds the other 4 teammates as users in that account (Identity, then Users and groups), in a group with rights to the project compartment. Everyone works on the same database and VM; the other accounts are backups.

**Moving to another account** (credit runs out, or the account has a problem). Code is in GitHub, so nothing is lost:
1. New account: create Always Free database, VM and bucket (same names).
2. Run the `/db` scripts in the order in [db/README.md](../../db/README.md#run-order) (the seed script loads the `/data` CSVs). Follow the clean-database rebuild checklist in [db/README.md](../../db/README.md#rebuilding-in-a-new-database-issue-45), then compare the row counts before switching over.
3. Import the APEX app from `/apex` (once `apex/f<id>/` is committed).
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
