# Security and privacy

> **Part of:** [Architecture spec](README.md) · **Sections:** A12 · **Implements:** [D-19, D-20, D-26](../decisions/accounts.md), [D-30, D-33](../decisions/stack.md), [D-31, D-32, D-35](../decisions/rules.md) · **Read with:** [deployment.md](deployment.md) (A11), [endpoints.md](endpoints.md) (A8), [expansion.md](expansion.md) (A21)

**At a glance**

- **What it is:** Security, access, privacy and production behaviour (A12).
- **In plain words:** Credentials stay out of Git, farmer and officer data are separated, device-key identity scopes farmer reports, analytics is read-only, and photos stay private.
- **Related files:** [deployment.md (A11)](deployment.md) · [endpoints.md (A8)](endpoints.md) · [expansion.md (A21)](expansion.md) · [decisions](../decisions/README.md)

```mermaid
flowchart LR
  U["Prototype upload, <= 10 MB"] --> API["FastAPI"]
  ENV[".env + APP_ENV"] --> API
  API --> DB["cropdb: app account"]
  API --> OBJ["Private Object Storage"]
  FARMER["Phone-held farmer key"] --> FT["FARMER token"] --> API
  OFF["Authenticated officer token"] --> API
  API --> RO["analytics_ro: SELECT on approved views"]
  RO --> V["v_* analytical views"]
  API --> DB
```

## A12 Security and privacy

### Secrets and environment

- Database credentials, OCI access and the HMAC token-signing key live only in `.env` on the VM or a developer machine. `.env` is ignored by Git. The committed `env.example` lists variable names only; it never contains values.
- The target deployment uses explicit `APP_ENV=development` or `production`: development mock replies carry both `mock: true` and `demo: true`; production fails at startup if database settings or the required model are missing and never falls back to mock agricultural answers. This hardening is assigned to #59; the current backend on `dev` has not yet added this setting.
- If only some database settings are present, fail startup rather than running with a partial configuration. Never print secrets or connection details in errors or logs.

### Authentication and database access

- **Issue boundary:** #67 owns the general role model, officer/APEX authorization and read-only `analytics_ro` database grants. #77 owns the prototype phone-key session and owner-scoped FARMER report routes. Because #67's shared helper has not landed, #77 may supply the minimal FARMER token helper for its route; #67 should build on or reuse it for the wider role contract. #77 does not supersede #67 or include officer sign-in.
- Application roles are FARMER, OFFICER, DATA_REVIEWER and ADMIN. Officer accounts are issued by an administrator; there is no public officer self-registration.
- Tokens are signed with HMAC. The signing key is secret and must be read from `.env`. Backend routes enforce roles; hiding a button in the frontend is not authorization. A FARMER token receives 403 on officer-only routes.
- Farmer-owned farms, fields and reports are scoped to the authenticated farmer. One farmer cannot read another farmer's records; return 404 where the API contract requires that the other record's existence not be disclosed.
- The regular backend database account remains the application account. Analytics and Select AI use a separate `analytics_ro` account that can SELECT only from approved `v_*` views. It cannot INSERT, UPDATE, DELETE or run DDL and receives no direct table access.
- SQL uses bind variables only, never string formatting. The backend's fixed SQL and stored procedures own all writes and treatment rules.

### Photos and uploads

- Store report photos through the backend storage interface in a private OCI Object Storage bucket. The server uses its instance principal; do not place OCI keys in the VM, expose public object URLs or commit private photos to Git.
- **Current prototype on `dev`:** `backend/app.py` limits uploads to 10 MB; `ml/diagnose.py` currently allows JPEG, PNG, WEBP, GIF and BMP if Pillow can decode them.
- **Planned under #59:** restrict uploads to JPEG, PNG and WebP, maximum 8 MB, decode with Pillow before processing, return 413 for oversize and 415 for invalid/unsupported images. Reject before model inference or storage.
- Apply the documented photo/report retention policy when implemented; do not retain photo bytes in unrelated local or browser storage.

### Network, privacy and location

- Restrict CORS to the configured `CORS_ORIGINS` allow-list. Apply an in-process per-IP rate limit; requests over the configured limit receive 429.
- Keep the database access list restricted to the server IP, plus teammates' IPs only while required ([D-26](../decisions/accounts.md#d-26-the-backend-connects-as-cropapp-database-access-is-limited-to-the-server)).
- Use locality-level location by default. Do not collect GPS by default. EXACT precision is permitted only for measured coordinates; never infer coordinates from a locality name.
- Public geographic views expose locality aggregates only and no farmer identity. Never put a farmer's identity or exact location on the APEX map.
- **Farmer prototype identity (planned under #77):** no account, phone number or OTP sign-in. On first open, the phone creates a 128-bit random key with `crypto.getRandomValues` and stores it in IndexedDB. The client exchanges it through `POST /api/farmer/session` for a signed FARMER token. Reports store an `owner_hash`, never the raw key. Never log the key or token. A new phone or cleared browser data creates a new key; old reports are not recoverable in this prototype. This is a target contract; it is not implemented on `dev` until #77 lands.
- **Farmer reports:** #72 adds voluntary, farmer-confirmed reports; #65 owns report records and officer review. Owner-scope every farmer route using the device identity (#77–#78). Collect only the information needed to submit and follow a report; never expose a farmer's identity, report photo or raw location in public views, maps or logs.

### Availability and demo integrity

- Development mocks are clearly labelled as demo data. Production never runs without its database and required model and never returns stale or fabricated cached advice.
- Logs may include safe error categories and database error codes, but never DSNs, hostnames, IPs, usernames, passwords, token values or photo contents.
