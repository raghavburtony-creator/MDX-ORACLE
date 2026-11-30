# Decisions: accounts and budget

> **Part of:** [Decision log](README.md) · **Entries:** D-19, D-20, D-26, Q-21 · **Details in:** [deployment.md](../architecture/deployment.md) (A11.1)

**At a glance**

- **What it is:** Account and budget decisions D-19, D-20, D-26, plus the laptop connection answer Q-21.
- **In plain words:** Always Free only, one main London account with a scripted backup, and the backend's database user and access list.
- **Related files:** [deployment.md (A11)](../architecture/deployment.md) · [security.md (A12)](../architecture/security.md) · [index](README.md)

```mermaid
flowchart LR
  D["D-19, D-20, D-26, Q-21"] --> A11["A11 deployment"]
  D --> A12["A12 security"]
```

### D-19 Run on Always Free resources

**Status:** Accepted. All 5 accounts have $300 credit each for 365 days and no card, so we can't be billed. The core app runs on Always Free resources, so the demo keeps working when credit runs out. Never upgrade an account to Pay As You Go. Never create a dedicated AI cluster. Detail: [A11.1](../architecture/deployment.md#a111-accounts-and-budget).

### D-20 One main account in London, a backup, everything scripted

**Status:** Accepted. Accounts can't be linked, so the main account's owner adds the other 4 as users. A second London account is the backup. Keep everything scripted in GitHub so the app can move accounts in 1-2 hours. Detail: [A11.1](../architecture/deployment.md#a111-accounts-and-budget).

### D-26 The backend connects as `cropapp`; database access is limited to the server

**Status:** Decided, 29 Nov 2026 (the user). For the prototype the backend uses the app user `cropapp`, which owns the tables. The database access list allows only the server's IP (and teammates' IPs while they need it), replacing "open to everywhere". A backend user with only EXECUTE on `advice_pkg` and INSERT on `scans` is good-to-have (issue #20). Detail: [A11](../architecture/deployment.md), [A12](../architecture/security.md).

### Q-21 Can a developer laptop connect to `cropdb` without a wallet?

**Status:** Decided, 30 Nov 2026 (Dhruv; recorded by the repo owner). Yes. On 29 Nov 2026 Dhruv ran the live smoke test (#34) against `cropdb` from a Windows laptop: `python -m pytest backend/tests/test_live_db.py -v --tb=short` at commit `2e7714e`, Python 3.12.16 and python-oracledb 26.2.0 in thin mode. All 9 of 9 tests passed ([output](https://github.com/raghavburtony-creator/MDX-ORACLE/pull/49#issuecomment-7260608492)). `backend/db.py` at that commit supplies only the database user, password and connection string to `oracledb.create_pool`, so no wallet was used. The console's **Require mutual TLS (mTLS) authentication** option was turned off, and the laptop's public IP had to be on the database access list. This was tested on one laptop and was not repeated for this PR. D-26 still applies: a teammate's IP is on the list only while needed; the database is not public.
