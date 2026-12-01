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
| Running late | Drop extra dashboard charts; keep at least one APEX page | A15 |
| Always Free database stops after 7 days without use | Restart in the console; open the app the day before the pitch | A11.1 |
| Ampere capacity in London is full | Retry, or use the AMD micro VM | A11.1 |
| The main account has a problem on 4 Dec | Rebuild on the backup account from the GitHub scripts (about 1-2 hours; practise once before 2 Dec) | A11.1 |
| Chilli test scores look far better than real life (chilli is not in this demo, D-40) | Don't quote them as real-world accuracy | A4 |

**Operational risks recorded 30 Nov 2026** (current implementation and deployment gaps; these are not claims that a fix is already deployed).

| Risk / evidence | Fallback | Where | Owner / target date | Status |
|---|---|---|---|---|
| **Photo endpoint limits upload size and request frequency.** #59 now rejects photos over 8 MB (413), accepts only JPEG/PNG/WebP (415 otherwise), and limits each client IP to 30 photo requests per 60 seconds (429). The in-process limiter assumes one backend worker. | Keep Uvicorn on loopback behind Caddy; set `TRUSTED_PROXY_IPS` to Caddy's exact local IP so the backend uses the forwarded farmer IP rather than sharing one proxy bucket. Keep a Caddy ingress body-size cap as an earlier guard because the application receives the multipart body before the endpoint reads the file. | A8/A12/A11; #19 and #59 | Shruti (backend) | Implemented on PR #102; pending merge and deployment configuration |
| **“Read only” is an operating rule, not a control on the prototype schema user.** D-26 says `cropapp` owns the prototype tables; that account is not a read-only account. | Do not give `cropapp` credentials to people who only need to inspect data. Use the application API for normal operations. For approved analytical reads, provision and use `analytics_ro` against allow-listed `v_*` views as specified by D-30/A21.6/#67; until #67 provisions that account and grants, do not claim the database enforces read-only access. | D-30/A21.6; #67 | Dhruv (database) — 2 Dec 2026 | Open; least-privilege provisioning is separate work |
| **Local Vite development has no `/api` proxy.** `frontend/vite.config.ts` has no `server.proxy`, so relative `/api` calls from the Vite origin do not reach FastAPI automatically. The new exact-origin CORS allow-list permits browser access but does not route requests. | Use the built frontend served by FastAPI (same origin) for a working local run. A Vite development-server proxy remains a separate convenience and is not part of #59. Do not work around the missing proxy with wildcard CORS. | A8/A12; Vite proxy not ticketed | Shruti (frontend) — 2 Dec 2026 target; follow-up not ticketed | Open; same-origin build is the current fallback |
| **A developer's changed public IP is rejected by `cropdb`'s access list.** On 30 Nov Dhruv received “403 IP Address Rejected” after the public address changed; access was restored after the new address was added (recorded in [PR #87's database runbook](https://github.com/raghavburtony-creator/MDX-ORACLE/pull/87)). Campus Wi-Fi on 4 Dec may use a different public address. Oracle says the ACL also applies to Database Actions and Oracle APEX ([network access rules](https://docs.oracle.com/en-us/iaas/autonomous-database-serverless/doc/access-control-rules-autonomous.html)). | On arrival, sign in to the OCI console and add the current public IP to the ACL; then open a new private browser window because old tabs kept failing. If the database is still unavailable, use the local demo only after #43 is written and rehearsed, with DB settings removed and every result clearly labelled “demo data”; never use mocks on a public or production deployment. Prepare the dashboard fallback in the backup video (#24). Once #19/#20 puts the farmer app behind the VM, its database connection will originate from the server IP rather than the phone; that deployment path is not live yet. | D-26; #19/#20; #24/#43; #87; Oracle ACL documentation | Dhruv (database) — 4 Dec 2026, on arrival | Open; campus network not tested |

A developer laptop can connect to `cropdb` without a wallet when mTLS is not required and the laptop's IP is on the access list (Q-21, tested 29 Nov 2026). D-26 still controls network access.

**Farmer report operational boundary (#65):** report photos are private objects, not Oracle BLOBs or public URLs. Development uses local disk; production requires a separately provisioned private OCI bucket and instance-principal access. The repository migration does not create cloud resources. Until the bucket and instance-principal policy are configured and a live upload/retrieval is tested, production photo storage is implemented in code but not operationally verified.

### A18.1 Items marked [verify]

Keep the **[verify]** marker in the text until someone has checked the item, then record the result here and in the text.

| Item | Where | Status |
|---|---|---|
| Emergency numbers SAMU 114 or 999 | A9, P2.6 | Open: confirm before the demo |
| Oracle's `all_MiniLM_L12_v2` ONNX download link and loading it on the Always Free database | A5 | Checked 29 Nov (Bhantoo's run): loaded on `cropdb` through the link in `db/04_embeddings.sql` |
| 26ai is offered when creating the Always Free database | A11.1 | Checked 28 Nov (Bhantoo): `cropdb` is 26ai, Always Free, London |
| Chilli leaf curl: FAREI doesn't name "leaf curl" | [ml/README.md](../../ml/README.md) | Open, not needed for the 4 December prototype (chilli is not in this demo, D-40): team to confirm before chilli is added |
| Whether Codex can use subagent files | [process.md](../decisions/process.md#d-24-claude-code-and-codex-share-the-rules-and-skills) | Open |
| Mauritius pesticide use per hectare (year and value) | P4.2 | Open: check on Our World in Data |
