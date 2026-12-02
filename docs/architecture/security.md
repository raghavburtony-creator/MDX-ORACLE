# Security and privacy

> **Part of:** [Architecture spec](README.md) · **Sections:** A12 · **Implements:** [D-19, D-20, D-26](../decisions/accounts.md), [D-30, D-33](../decisions/stack.md), [D-31, D-32, D-35](../decisions/rules.md) · **Read with:** [deployment.md](deployment.md) (A11), [endpoints.md](endpoints.md) (A8), [expansion.md](expansion.md) (A21)

**At a glance**

- **What it is:** Security, access, privacy and production behaviour (A12).
- **In plain words:** Credentials stay out of Git, farmer and officer data are separated, device-key identity scopes farmer reports, analytics is read-only, and photos stay private.
- **Related files:** [deployment.md (A11)](deployment.md) · [endpoints.md (A8)](endpoints.md) · [expansion.md (A21)](expansion.md) · [decisions](../decisions/README.md)

```mermaid
flowchart LR
  U["Photo upload, <= 8 MB"] --> API["FastAPI"]
  ENV[".env + APP_ENV"] --> API
  API --> DB["cropdb: app account"]
  API --> OBJ["Private Object Storage"]
  FARMER["Phone-held farmer key"] --> FT["FARMER token"] --> API
  OFF["Authenticated officer token"] --> API
  PUB["Public APEX residue page"] --> RO["analytics_ro: SELECT only, no database sign-in"]
  RO --> V["Three Ministry v_apex_* views"]
  API --> DB
```

## A12 Security and privacy

### Secrets and environment

- Database credentials, OCI access and the HMAC token-signing key live only in `.env` on the VM or a developer machine. `.env` is ignored by Git. The committed `env.example` lists setting names and safe non-secret defaults only; `DB_USER`, `DB_PASSWORD` and `DB_DSN` are blank and never contain a DSN, password, IP or host. `deploy/setup.sh` creates the VM file as `root:cropapp` mode `0640` and does not overwrite it on later deployments.
- The backend uses explicit `APP_ENV=development` or `production` (default: production): development fixture replies carry both `mock: true` and `demo: true`; production fails at startup if database settings or either required model file (`crop_model.onnx`, `labels.json`) is missing and never falls back to mock agricultural answers.
- If only some database settings are present, fail startup rather than running with a partial configuration. Never print secrets or connection details in errors or logs.

### Authentication and database access

- **Issue boundary:** #67 owns the general role model, officer/APEX authorization and read-only `analytics_ro` database grants. #77 owns the prototype phone-key session and owner-scoped FARMER report routes. Because #67's shared helper has not landed, #77 may supply the minimal FARMER token helper for its route; #67 should build on or reuse it for the wider role contract. #77 does not supersede #67 or include officer sign-in. The `analytics_ro` account and its first three grants exist (see the database access bullet below).
- Application roles are FARMER, OFFICER, DATA_REVIEWER and ADMIN. Officer accounts are issued by an administrator; there is no public officer self-registration.
- Tokens are signed with HMAC. The signing key is secret and must be read from `.env`. Backend routes enforce roles; hiding a button in the frontend is not authorization. A FARMER token receives 403 on officer-only routes.
- **Farmer identity, no accounts** ([#77](https://github.com/raghavburtony-creator/MDX-ORACLE/issues/77); requests in [A8](endpoints.md)): the phone makes a random 128-bit key and sends it in the body of `POST /api/farmer/session`. The backend returns a FARMER token valid for 24 hours, signed with HMAC-SHA256 (`backend/auth.py`). The token's owner id is a SHA-256 of the key; the backend neither stores nor logs the key. Anyone who has the key is that farmer. A token is signed, not encrypted, and can't be revoked one at a time: changing the signing key ends all of them.
- **Limit:** a new phone or cleared browser data means a new farmer key; reports made with the old key are not recoverable in the prototype.
- **Signing key:** `TOKEN_SIGNING_KEY`, at least 32 random characters, no default. Without it the farmer session and token checks answer 503. Failing startup in production is not built (#59).
- **On the phone (#77 part 3):** the app makes the key on first open and keeps it in IndexedDB, database `mdx-oracle-farmer` (`frontend/src/storage/farmer-key.ts`). Farmer requests go through `frontend/src/farmer-session.ts`, which keeps the token in memory only, sends it in the `Authorization` header and signs in again once after a 401. If the phone can't store the key, the rest of the app works and farmer requests fail.
- **Built (#65, #77, #78 and #167):** the farmer session route, `require_farmer`, report submission and officer review routes. Each report stores the signed token's SHA-256 owner hash; clients cannot supply or override it. Farmer report submission validates the photo again (JPEG, PNG or WebP, at most 8 MB), stores it through `PhotoStorage`, and records only an opaque object name and content type in Oracle. The officer queue excludes owner hashes and object names. Photo retrieval is a separate officer-role-protected route with `Cache-Control: private, no-store` and `X-Content-Type-Options: nosniff`. Farmer report listing, detail and reply are built (#78): every farmer query filters by the owner hash, and another farmer's report is 404.
- **My Crops (#167):** every crop-profile query filters by the signed FARMER token's owner hash; note queries join through the profile and apply the same owner filter. Creating a profile derives its owner id from the token, never from request data. An optional `farm_id` is checked against that same owner before insert. Adding a note checks profile ownership before insert; unknown and other-farmer profile/farm ids return 404 without disclosing whether they exist. Do not return owner hashes or device keys in profile or note replies.
- Farmer-owned farms, fields, crop profiles, crop notes and reports are scoped to the authenticated farmer. One farmer cannot read another farmer's records; return 404 where the API contract requires that the other record's existence not be disclosed.
- The backend connects as `cropapp`, which owns the prototype schema under [D-26](../decisions/accounts.md#d-26-the-backend-connects-as-cropapp-database-access-is-limited-to-the-server); a separate, narrowly privileged backend user remains deferred as a good-to-have (T0/D-26). The live database network access list must contain only the VM's public egress IP as a `/32`; broad `0.0.0.0/0`/“everywhere” entries are not permitted. The connection uses python-oracledb Thin mode with a TCPS DSN, TLS without a wallet and mutual TLS disabled. `analytics_ro` exists on both databases ([db/README.md](../../db/README.md#read-only-dashboard-account-67)): it has SELECT on the three Ministry `v_apex_*` views only, no system privilege or role, and no `CREATE SESSION`, so it can't connect to the database. The public APEX residue page is to run as this schema ([D-39](../decisions/rules.md#d-39-the-one-page-residue-dashboard-is-public)). Officer analytics and Select AI are not built (D-42); if added, they need their own connecting account, limited to SELECT on approved `v_*` views with no direct table access (decision pending).
- `00b_model_grants.sql` grants broad model-download privileges only temporarily. After the ONNX model has been loaded and its embeddings are built, run `db/00c_revoke_model_grants.sql` as `ADMIN` to revoke `DB_DEVELOPER_ROLE`, `EXECUTE ON DBMS_CLOUD` and `READ, WRITE ON DATA_PUMP_DIR`. The runtime `cropapp` account must not retain those model-download grants. Re-grant only when the model must be downloaded again, then revoke immediately. See [db/README.md](../../db/README.md#run-order).
- SQL uses bind variables only, never string formatting. The backend's fixed SQL and stored procedures own all writes and treatment rules.

### Photos and uploads

- Store report photos through `backend/storage.py`: local disk in development (`REPORT_LOCAL_DIR`) and a private OCI Object Storage bucket in production, using the VM instance principal. Configure `OCI_REGION`, `OCI_OBJECT_STORAGE_NAMESPACE` and `OCI_OBJECT_STORAGE_BUCKET`. The application never creates the bucket; provision it separately. Do not place OCI keys in the VM, expose public object URLs or commit private photos to Git.
- **Implemented under #59:** `backend/app.py` accepts JPEG, PNG and WebP, limits uploads to 8 MB, and decodes them with Pillow before model inference. It returns 413 for oversize uploads and 415 for unreadable or unsupported images. The route also applies a default 30-requests-per-minute per-client-IP limit and returns 429 when exceeded.
- Apply the documented photo/report retention policy when implemented; do not retain photo bytes in unrelated local or browser storage.
- **Offline report drafts (#81, #166):** the dedicated IndexedDB draft store allow-lists the stable submission ID, crop, confirmed problem ID, typed description, locality choice, report step, creation time and local delivery state. It excludes photo bytes, `File` and `Blob` objects, image URLs, the farmer key and authentication tokens. The farmer must reattach the photo to submit. Drafts remain local to that browser installation and can be lost if its site data is cleared. The same stored submission ID is sent as the authenticated request's `Idempotency-Key`; retries are owner-scoped by the existing server route. A 422 keeps the draft and shows the server's fixed validation detail as text. A local save or Ready/Sending/Needs attention state is not evidence that a report reached an officer.

### Network, privacy and location

- Restrict CORS to the exact-origin `CORS_ORIGINS` allow-list (empty means same-origin only; wildcard origins are rejected). Apply the in-process per-IP limit to `POST /api/diagnose`, `POST /api/scans`, `POST /api/farmer-reports` and `POST /api/farmer-reports/{ref}/reply` (separate counters per route; every reference shares the reply counter, #78; the 429 text is neutral, "Too many requests"); `RATE_LIMIT_PER_MINUTE` defaults to 30 over 60 seconds and requests over the limit receive 429. Trust `X-Forwarded-For` only when the socket peer is an exact IP in `TRUSTED_PROXY_IPS`; traverse the proxy chain right to left and ignore forwarded headers from all other peers. For same-VM Caddy, set its loopback address(es) in that list. The limiter is process-local, so the per-IP guarantee assumes one backend worker.
- On the server, only TCP 80 and 443 are open to everyone, and 22 (SSH) only to the team's IPs. The backend runs as the unprivileged user `cropapp`, listens only on the VM itself, and Caddy serves HTTPS and refuses request bodies over 9 MB. Only root and that user can read `.env` ([deploy/](../../deploy/)).
- Keep the database access list restricted to the VM's public egress IP as a single-host `/32`; remove any broad “everywhere”/ `0.0.0.0/0` rule. Add teammates' IPs only while they actively need access, then remove them. Verify that a client whose IP is not listed is refused, then run `deploy/verify-db.sh` from the VM to confirm the allowed path ([D-26](../decisions/accounts.md#d-26-the-backend-connects-as-cropapp-database-access-is-limited-to-the-server)).
- Use locality-level location by default. Do not collect GPS by default. EXACT precision is permitted only for measured coordinates; never infer coordinates from a locality name.
- Public geographic views expose locality aggregates only and no farmer identity. Never put a farmer's identity or exact location on the APEX map.
- **Farmer prototype identity (#77, built):** no account, phone number or OTP sign-in. On first open, the phone creates a 128-bit random key with `crypto.getRandomValues` and stores it in IndexedDB. The client exchanges it through `POST /api/farmer/session` for a signed FARMER token. Reports store an `owner_hash`, never the raw key. Never log the key or token. A new phone or cleared browser data creates a new key; old reports are not recoverable in this prototype. Built: the session route, token check and key storage on the phone (#77), the owner hash on report submission (#65), and the owner-filtered list, detail and reply (#78); officer review is built too (#65).
- **Farmer reports:** #72 adds voluntary, farmer-confirmed reports; #65 owns report records and officer review. Owner-scope every farmer route using the device identity (#77–#78). Collect only the information needed to submit and follow a report; never expose a farmer's identity, report photo or raw location in public views, maps or logs.

### Availability and demo integrity

- Development mocks are clearly labelled with both `mock: true` and `demo: true`. Production never starts without its database and required ONNX model files, and never returns stale or fabricated cached advice.
- Logs may include safe error categories and database error codes, but never DSNs, hostnames, IPs, usernames, passwords, token values, farmer keys, the signing key or photo contents.
