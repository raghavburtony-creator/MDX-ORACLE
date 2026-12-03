# What I'm setting up: our Oracle database

**Status (29 November 2026):** `cropdb` was created and the tables checked on 28 November. Tomato data, safety rules and symptom search were loaded and checked on 29 November. The scripts and their run order are in [README.md](README.md).

## In short
I'm creating our app's database in Oracle Cloud. It will hold FAREI's treatments and the banned and phased-out pesticides. It will also block unsafe products and calculate the amount per sprayer tank.

```
Phone screens ──▶ Python backend (on an Oracle server) ──▶ Oracle database
```

The phone never connects to the database directly. The server comes later.

## Settings

| Setting | Value |
|---|---|
| Account | Our main account, region **UK South (London)** |
| Compartment (project folder in Oracle) | `cropapp` |
| Service | Autonomous AI Database |
| Name | `cropdb` |
| Workload type | **Transaction Processing** |
| Always Free | **On** |
| Version | **26ai** |
| Network access | Secure access from everywhere (we restrict it once the server exists) |

## Steps
1. Sign in at [cloud.oracle.com](https://cloud.oracle.com/) and check the top-right shows **UK South (London)**.
2. ☰ menu → **Identity & Security** → **Compartments** → **Create compartment** → `cropapp`.
3. ☰ menu → **Oracle AI Database** → **Autonomous AI Database**.
4. Choose the `cropapp` compartment and click **Create Autonomous AI Database**.
5. Enter the settings above and set the `ADMIN` password.
6. Click **Create** and wait for **Available**.
7. Open **Database actions** → **SQL** and run:
   ```sql
   SELECT 'My database works' FROM dual;
   ```

## Why these choices
- **Transaction Processing:** suits an app that looks up and saves small pieces of data.
- **Always Free:** doesn't use our trial credit.
- **London:** Oracle lists the free 26ai version there.

## Rules
- Never share passwords in chat, screenshots or GitHub.
- Always check **Always Free** is on. Never click **Update instance to paid**.
- Don't upgrade the account to Pay As You Go.

## Free limits
- 20 GB of storage.
- No restore from backups, so scripts and data must be kept in GitHub.
- Stops after 7 days without use. The data is kept and it can be restarted. After 90 days stopped, it may be deleted.
- Only about 3 to 6 people at once on its web pages, including the APEX dashboard.

## What comes next
1. Add teammates as users in the main account.
2. Create the tables. **Done 28 November.**
3. Load FAREI's tomato data, with page numbers. **Done 29 November** (not yet fully checked by a person, see [data/README.md](../data/README.md)).
4. Add the safety checks and the amount-per-tank calculation. **Done 29 November.**
5. Add search for typed symptoms (Vector Search). **Done 29 November.**
6. Create the server and connect the app.
7. Build the residue dashboard (APEX), public with no sign-in (D-39), on the spare copy `cropdbscratch` (D-46).

## Sources
- [Always Free Autonomous AI Database](https://docs.oracle.com/en/cloud/paas/autonomous-database/serverless/adbsb/autonomous-always-free.html)
- [Create an Autonomous AI Database](https://docs.oracle.com/en/cloud/paas/autonomous-database/serverless/adbsb/autonomous-provision.html)
- Our design: [architecture spec](../docs/architecture/README.md)
