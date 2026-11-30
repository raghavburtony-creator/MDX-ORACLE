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

**Status:** Decided, 30 Nov 2026 (Dhruv; confirmation relayed by the repo owner). Dhruv confirmed that a developer laptop can connect directly to `cropdb` without an Oracle wallet. The reported check was a direct laptop-to-database connection without a wallet; Dhruv is the person who confirmed the result. The confirmation did not include the client/connection command, the specific laptop, or the date the check was run, and this PR did not independently repeat it. Treat this as Dhruv's reported result, not a newly reproduced test. D-26 still applies: the developer's source IP must be on the database access list while access is needed; this does not make the database publicly accessible. Detail: [A11](../architecture/deployment.md), [A12](../architecture/security.md).
