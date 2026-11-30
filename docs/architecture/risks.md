# Risks and the [verify] register

> **Part of:** [Architecture spec](README.md) · **Sections:** A18–A18.1 · **Implements:** [D-19](../decisions/accounts.md#d-19-run-on-always-free-resources) · **Read with:** [deployment.md](deployment.md) (A11), [plan.md](plan.md) (A15, "If we run late")

**At a glance**

- **What it is:** Risks and the register of items still marked [verify] (A18).
- **In plain words:** What could break the demo and what we do about it, plus every claim not yet checked against a real source.
- **Related files:** [deployment.md (A11)](deployment.md) · [plan.md (A15.6)](plan.md) · [sources.md (P8)](../research/sources.md)

```mermaid
flowchart LR
  R["Risk"] --> M["Mitigation"]
  V["[verify] item"] --> C["Check against a source"]
  C --> X["Remove the marker and update the spec"]
```

## A18 Risks

Each row names where the fallback is written down. Nothing here is a new decision.

| Risk | Fallback | Where |
|---|---|---|
| Text search not working by Tue 1 Dec | Tap-the-problem list | A3, A15 |
| A crop's photo results are unreliable | Typing only for that crop | A3 |
| Running late | Drop chilli and cabbage photos, then those crops, then extra dashboard charts | A15 |
| Always Free database stops after 7 days without use | Restart in the console; open the app the day before the pitch | A11.1 |
| Ampere capacity in London is full | Retry, or use the AMD micro VM | A11.1 |
| The main account has a problem on 4 Dec | Rebuild on the backup account from the GitHub scripts (about 1-2 hours; practise once before 2 Dec) | A11.1 |
| Chilli scores look far better than real life | Don't quote them as real-world accuracy | A4 |

**Operational risks recorded 30 Nov 2026** (current implementation and deployment gaps; these are not claims that a fix is already deployed).

| Risk / evidence | Fallback | Owner / due date | Status |
|---|---|---|---|
| **Photo endpoint has no per-IP rate limit.** `backend/app.py` reads at most 10 MB plus one byte and returns 413 for an oversized photo, but it does not limit request frequency. | Before public exposure, keep the API behind Caddy and configure an ingress body-size cap (#19). That cap limits bytes, not request frequency. Until #59 adds a 429 rate limit, do not expose the backend directly; restrict and monitor demo access. | Roni (backend) — 2 Dec 2026 | Open; code change belongs to #59 |
| **“Read only” is an operating rule, not a control on the prototype schema user.** D-26 says `cropapp` owns the prototype tables; that account is not a read-only account. | Do not give `cropapp` credentials to people who only need to inspect data. Use the application API for normal operations. For approved analytical reads, provision and use `analytics_ro` against allow-listed `v_*` views as specified by D-30/A21.6; until that account and grants exist, do not claim the database enforces read-only access. | Dhruv (database) — 2 Dec 2026 | Open; least-privilege provisioning is separate work |
| **Local Vite development has no `/api` proxy, and FastAPI has no CORS middleware.** `frontend/vite.config.ts` has no `server.proxy`; `backend/app.py` does not configure CORS. A frontend opened on the Vite origin cannot assume its relative `/api` calls reach the backend. | Use the built frontend served by FastAPI (same origin) for a working local run. For hot reload, configure Vite to proxy `/api` to FastAPI; do not work around this with a wildcard CORS policy. | Shruti (frontend) — 2 Dec 2026 | Open; development proxy is not configured |

Dhruv confirmed that a developer laptop can connect directly to `cropdb` without an Oracle wallet (Q-21). D-26 still controls network access: the developer's source IP must be on the database access list while access is needed; this does not make the database publicly accessible. The confirmation did not include the client/connection command, the specific laptop, or the date of the check, and this PR did not independently repeat it. The Q entry records those limits so the reported result is not presented as an independently reproduced test.

### A18.1 Items marked [verify]

Keep the **[verify]** marker in the text until someone has checked the item, then record the result here and in the text.

| Item | Where | Status |
|---|---|---|
| Emergency numbers SAMU 114 or 999 | A9, P2.6 | Open: confirm before the demo |
| Oracle's `all_MiniLM_L12_v2` ONNX download link and loading it on the Always Free database | A5 | Checked 29 Nov (Bhantoo's run): loaded on `cropdb` through the link in `db/04_embeddings.sql` |
| 26ai is offered when creating the Always Free database | A11.1 | Checked 28 Nov (Bhantoo): `cropdb` is 26ai, Always Free, London |
| Chilli leaf curl: FAREI doesn't name "leaf curl" | [ml/README.md](../../ml/README.md) | Open: team to confirm |
| Whether Codex can use subagent files | [process.md](../decisions/process.md#d-24-claude-code-and-codex-share-the-rules-and-skills) | Open |
| Mauritius pesticide use per hectare (year and value) | P4.2 | Open: check on Our World in Data |
