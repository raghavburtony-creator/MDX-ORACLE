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
