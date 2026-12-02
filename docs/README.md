# Documentation

**At a glance**

- **What it is:** How to find your way in the docs: which doc wins, what to load for a task, and which files change together.
- **In plain words:** Start at [overview.md](overview.md) for a one-line map of every page. For a task, find its row in the routing table, load only what it names, and after any change walk the related files map.
- **Related files:** [overview.md](overview.md) · [Decision log](decisions/README.md) · [Architecture](architecture/README.md) · [Research](research/README.md) · [UML](uml/README.md) · [AGENTS.md](../AGENTS.md) · [CLAUDE.md](../CLAUDE.md)

```mermaid
flowchart LR
  T["A task"] --> R["Routing table: its row"]
  R --> D["Decision files"]
  R --> F["Spec fragments"]
  F --> C["Change"]
  C --> M["Related files map: update what depends on it"]
```

The docs are split into small fragments, so you only load the parts a task needs. Each spec folder has an index with a **section map**:
- "architecture spec §7" means section **A7** in [architecture/](architecture/README.md)
- "research §5.1" means section **P5.1** in [research/](research/README.md)

| Doc | Read it for | Authority |
|---|---|---|
| [decisions/](decisions/README.md) | Decisions (D-) and open questions (Q-): an index plus one file per topic | Highest |
| [architecture/](architecture/README.md) | What we build, the user flow, photo and text AI, database, rules, requests, screens, design language, dashboard, deployment, calculation, tests, plan, risks and platform expansion (A1–A21) | Everything technical |
| [research/](research/README.md) | Technology check, agriculture, the Code of Practice, evidence, dose and legal data, photo models, slides, sources (P1–P8) | Background facts with sources |
| [uml/](uml/README.md) | Diagrams (use case, components, deployment, ER, sequences, the farmer flow) | Illustrates the specs; the specs win |
| [organisers.md](organisers.md) | The organisers' rules, deadlines and slide structure | The competition's own rules |
| [handover.md](handover.md) | The competition, the team, how the idea started, superseded early plans | Background only |
| [../ml/README.md](../ml/README.md) | The photo AI: current confidence-only reply, planned states, problem names, test results, limits | The photo AI |

## Precedence

1. `decisions/` (the index and its topic files)
2. `architecture/`
3. `research/`
4. `uml/` and `handover.md`

`organisers.md` holds rules set by the organisers: no doc of ours overrides them.

If two docs disagree and `decisions/` is silent, follow the precedence above, add a `Q-` entry describing the conflict to the matching topic file in `decisions/` (and its index row), and continue. Never pick silently.

## What to load for a task

1. Load the decision index [decisions/README.md](decisions/README.md).
2. Find the task's row below. Load the **decision topic files** it names, then the **fragments** it names, at the sections given. Each fragment's header line links the decisions it implements and the fragments to read with it.
3. Load nothing else unless a loaded fragment sends you there.

| Task | Decision topic files | Fragments (sections) |
|---|---|---|
| Get oriented | scope (D-01, D-40), stack (D-07, D-08) | [overview.md](architecture/overview.md) (A1–A2.2), [user-flow.md](architecture/user-flow.md) (A3), [glossary.md](architecture/glossary.md) (A19) |
| Platform expansion and governance | scope (D-27 to D-29, D-41, D-42), stack (D-30, D-33), rules (D-31, D-32) | [expansion.md](architecture/expansion.md) (A21–A21.12), [overview.md](architecture/overview.md) (A1–A2), [database.md](architecture/database.md) (A6), [endpoints.md](architecture/endpoints.md) (A8), [dashboard.md](architecture/dashboard.md) (A10), [security.md](architecture/security.md) (A12) |
| An unfamiliar farming term | none | [glossary.md](architecture/glossary.md) (A19), [agriculture.md](research/agriculture.md) (P2) |
| Database tables | stack (D-08), rules (D-11, D-32) | [database.md](architecture/database.md) (A6–A6.1), [uml/04](uml/04-er-database.md), [../db/README.md](../db/README.md) |
| Typing FAREI data or the legal lists | rules (D-11, D-15) | [database.md](architecture/database.md) (A6, typing rules), [recommendations.md](research/recommendations.md) (P5.1), [agriculture.md](research/agriculture.md) (P2.2, P2.4) |
| Advice rules (`advice_pkg`) | rules (D-11 to D-18, D-32, D-38, Q-04 to Q-11) | [advice-rules.md](architecture/advice-rules.md) (A7–A7.1), [user-flow.md](architecture/user-flow.md) (A3), [calculation.md](architecture/calculation.md) (A13.1, A13.3), [uml/07](uml/07-sequence-recommend.md), [uml/09](uml/09-sequence-check-product.md), [../db/README.md](../db/README.md) |
| Symptom search (Vector Search) | stack (D-08), rules (Q-18, Q-19) | [text-ai.md](architecture/text-ai.md) (A5), [advice-rules.md](architecture/advice-rules.md) (A7), [uml/06](uml/06-sequence-symptoms.md), [../db/README.md](../db/README.md) |
| Photo AI | stack (D-09), rules (D-13, D-34, D-37, Q-03, Q-12) | [photo-ai.md](architecture/photo-ai.md) (A4), [user-flow.md](architecture/user-flow.md) (A3), [../ml/README.md](../ml/README.md), [photo-models.md](research/photo-models.md) (P6), [uml/05](uml/05-sequence-photo.md), issues #60, #72 and #106 |
| Environmental context (Issue #70) | scope (D-42), rules (D-29) | [expansion.md](architecture/expansion.md) (A21.10), [database.md](architecture/database.md) (A6), [endpoints.md](architecture/endpoints.md) (A8), [../db/README.md](../db/README.md), [uml/04](uml/04-er-database.md), [NOTICE.md](../NOTICE.md) |
| A backend request | stack (D-07, D-10, Q-02) | [endpoints.md](architecture/endpoints.md) (A8), [security.md](architecture/security.md) (A12), the uml sequence for that request (05, 06, 07, 09, 10 or 11), [../db/README.md](../db/README.md) (call contract) |
| A farmer screen or report flow | scope (D-05, D-29, D-36), rules (D-13, D-15, D-16, D-34, D-35, Q-05 to Q-12) | [design-language.md](architecture/design-language.md) (A20), [screens.md](architecture/screens.md) (A9), [user-flow.md](architecture/user-flow.md) (A3), [photo-ai.md](architecture/photo-ai.md) (A4), [endpoints.md](architecture/endpoints.md) (A8), [security.md](architecture/security.md) (A12), [expansion.md](architecture/expansion.md) (A21.13), [agriculture.md](research/agriculture.md) (P2.6 safety screen), [uml/08](uml/08-activity-farmer-flow.md), issues #61, #65, #72, #77–#82, #167, #169 |
| The amount per tank | rules (D-11) | [calculation.md](architecture/calculation.md) (A13), [advice-rules.md](architecture/advice-rules.md) (A7, `dose_per_tank`) |
| APEX dashboard | stack (D-07), rules (D-31, D-39) | [dashboard.md](architecture/dashboard.md) (A10), [database.md](architecture/database.md) (A6, residue tables), [evidence.md](research/evidence.md) (P4.1), [../apex/README.md](../apex/README.md) (Issue #21 query and export handover) |
| Oracle Cloud setup and deployment | stack (D-07), accounts (D-19, D-20, D-26, Q-21) | [deployment.md](architecture/deployment.md) (A11–A11.1), [security.md](architecture/security.md) (A12), [uml/03](uml/03-deployment.md) |
| Tests | rules (D-11, D-15) | [testing.md](architecture/testing.md) (A14–A14.1), [calculation.md](architecture/calculation.md) (A13.5) |
| Plan, roles, issues, milestones | process (D-21, D-22, Q-14) | [plan.md](architecture/plan.md) (A15), [roles.md](architecture/roles.md) (A16), [build-steps.md](architecture/build-steps.md) (A17), [risks.md](architecture/risks.md) (A18) |
| Description, slides, the pitch | process (Q-16, Q-17) | [organisers.md](organisers.md), [slides.md](research/slides.md) (P7), [evidence.md](research/evidence.md) (P4), [technology.md](research/technology.md) (P1.1) |
| A claim about health, water or the law | rules (D-18) | [evidence.md](research/evidence.md) (P4.2), [code-of-practice.md](research/code-of-practice.md) (P3), [sources.md](research/sources.md) (P8) |
| Record or change a decision | the topic file it belongs to | [decisions/README.md](decisions/README.md#rules-for-entries) (rules, next free IDs) |
| Edit a diagram | the topic file of the spec it illustrates | [uml/README.md](uml/README.md), then the diagram and the section it illustrates |
| A skill, agent or repo setting | process (D-21 to D-25) | [../AGENTS.md](../AGENTS.md), [../CONTRIBUTING.md](../CONTRIBUTING.md) |
| A [verify] item | none | [risks.md](architecture/risks.md) (A18.1) |

## Related files

When you change a file in the left column, check the files on the right **in the same change**, and update them if they no longer match. The `mx-spec-sync` skill walks this table; `mx-implement` runs it after code changes; the code and PR reviews flag a change that skipped it.

| When you change… | …also check and update | Why |
|---|---|---|
| A decision in `docs/decisions/<topic>.md` | its row in [decisions/README.md](decisions/README.md); the A- or P-section it cites; the key facts in [AGENTS.md](../AGENTS.md) if listed there | The index and the specs must say the same as the decision |
| Any page in `docs/` (its purpose, links or what it describes) | its **At a glance** block (what, plain words, related files, flowchart); its row in [overview.md](overview.md) | The overview and the blocks are how people and agents find pages |
| A section heading in `docs/architecture/` or `docs/research/` | that folder's section map (README); the routing table above; the header lines that cite it; links to its anchor (grep the repo) | Anchors and section IDs are cited everywhere |
| What we build ([A1](architecture/overview.md#a1-what-we-are-building)) | [decisions/scope.md](decisions/scope.md); [plan.md](architecture/plan.md) (A15); [build-steps.md](architecture/build-steps.md) (A17); [README.md](../README.md); [slides.md](research/slides.md) (P7) | Every doc follows A1 |
| The platform scope ([A21](architecture/expansion.md)) | [decisions/scope.md](decisions/scope.md), [decisions/stack.md](decisions/stack.md), [decisions/rules.md](decisions/rules.md); [overview.md](architecture/overview.md) (A1–A2); [database.md](architecture/database.md) (A6); [endpoints.md](architecture/endpoints.md) (A8); [dashboard.md](architecture/dashboard.md) (A10); [security.md](architecture/security.md) (A12); [uml/01–04](uml/README.md) | The shared architecture, decision log, routes and access boundaries must agree |
| The user flow ([A3](architecture/user-flow.md)) | [uml/08](uml/08-activity-farmer-flow.md); [screens.md](architecture/screens.md) (A9); [advice-rules.md](architecture/advice-rules.md) (A7); [expansion.md](architecture/expansion.md) (A21.13); [security.md](architecture/security.md) (A12); the README "How it works" | The tabs and report loop preserve the existing treatment flow and identity rules |
| A problem name (`ml/models/labels.json`) | [ml/README.md](../ml/README.md) problem table; [database.md](architecture/database.md) (A6.1) and the `problems` data in `data/`; the screens' example photos | `problem_id` must match everywhere |
| Model files or accuracy (`ml/models/`, `ml/models/accuracy.txt`) | [ml/README.md](../ml/README.md) results; [photo-ai.md](architecture/photo-ai.md) (A4); [slides.md](research/slides.md) (P7.1 indicators); the README | The figures are quoted in four places |
| A photo-state or confidence rule (D-34 or #60) | [decisions/rules.md](decisions/rules.md); [photo-ai.md](architecture/photo-ai.md) (A4); [user-flow.md](architecture/user-flow.md) (A3); [screens.md](architecture/screens.md) (A9); [testing.md](architecture/testing.md) (A14); [uml/05](uml/05-sequence-photo.md), [uml/08](uml/08-activity-farmer-flow.md); `ml/README.md` | The existing confidence-only code and the planned state contract must stay distinguishable |
| `ml/diagnose.py` (its signature or reply) | [photo-ai.md](architecture/photo-ai.md) (A4); [endpoints.md](architecture/endpoints.md) (A8); [uml/05](uml/05-sequence-photo.md); `backend/` callers; `ml/tests/` | The backend depends on its reply |
| `backend/auth.py` (token format, roles, signing key) or `backend/routes/farmer.py` | [endpoints.md](architecture/endpoints.md) (A8); [security.md](architecture/security.md) (A12); `env.example`; the routes that use `require_role`; `backend/tests/test_farmer_key.py`; `frontend/src/storage/farmer-key.ts` and `frontend/src/farmer-session.ts` with their tests; [uml/13](uml/13-sequence-farmer-session.md) | Every protected route and the phone depend on the token |
| A table or column ([A6](architecture/database.md)) | `db/01_tables.sql` and an upgrade script for databases with data (like `db/07_provenance.sql`); the headers of `data/*.csv`; [uml/04](uml/04-er-database.md); [advice-rules.md](architecture/advice-rules.md) (A7) if the rules read it | Schema, data and diagram must match |
| A rule in [A7](architecture/advice-rules.md) or `db/02_advice_pkg.sql` | [user-flow.md](architecture/user-flow.md) (A3); [testing.md](architecture/testing.md) (A14) and the SQL tests; [uml/07](uml/07-sequence-recommend.md), [uml/09](uml/09-sequence-check-product.md); the screens' wording (A9) | The rules are tested and shown to farmers |
| The columns, values or errors of `db/02_advice_pkg.sql` | [../db/README.md](../db/README.md) (call contract); `backend/` callers; [uml/06](uml/06-sequence-symptoms.md), [uml/07](uml/07-sequence-recommend.md), [uml/09](uml/09-sequence-check-product.md) | The backend is written against the contract |
| A file in `data/*.csv` | `python db/make_seed.py`; the row counts in `db/check_seed.sql` (or `db/check_residue.sql`), `db/check_rebuild.sql` and `db/check_provenance.sql` (sources and verified rows); [../data/README.md](../data/README.md); on `cropdb` run `db/03_seed_tomato.sql` then `db/04_embeddings.sql` | The database holds a copy, and reloading empties the embeddings |
| A request ([A8](architecture/endpoints.md)) or a backend route | the frontend API client; [uml/05 to 10](uml/README.md); [screens.md](architecture/screens.md) (A9); the backend tests | Screens and backend must agree |
| Spray amounts ([A13](architecture/calculation.md)) | `dose_per_tank` in A7 and `db/`; [testing.md](architecture/testing.md) (A14); [slides.md](research/slides.md) (P7.1 "Explaining the dose") | The pitch quotes the same numbers |
| Deployment ([A11](architecture/deployment.md)) or `deploy/` | [uml/03](uml/03-deployment.md); [security.md](architecture/security.md) (A12); `env.example`; `deploy/verify-db.sh`; the README setup | Moving accounts follows these files |
| The organisers' rules ([organisers.md](organisers.md)) | [plan.md](architecture/plan.md) (A15 timeline); [slides.md](research/slides.md) (P7.1); the key dates in [AGENTS.md](../AGENTS.md) | Deadlines are repeated there |
| A source or a claim | [sources.md](research/sources.md) (P8); [NOTICE.md](../NOTICE.md) if it is data we use | Every claim needs its source |
| `.mcp.json` server versions | `.codex/config.toml` (same versions) | Claude Code and Codex must run the same servers |
| A skill in `.agents/skills/` | its symlink in `.claude/skills/`; the skills table in [AGENTS.md](../AGENTS.md) | Claude Code finds skills through the symlinks |
| An agent in `.claude/agents/`, or how to navigate docs and code | the agents list and the "Finding your way" section in [CLAUDE.md](../CLAUDE.md); the skill that launches it; [NOTICE.md](../NOTICE.md) if imported | Skills name agents; imports keep their licence |
| `.github/CODEOWNERS` | [CONTRIBUTING.md](../CONTRIBUTING.md#who-owns-what) | The table and the file must match |
| `AGENTS.md` git workflow or tickets rules | [CONTRIBUTING.md](../CONTRIBUTING.md); [decisions/process.md](decisions/process.md); the skills that commit or file issues | The same rules are written in three places |
| Dependencies (`ml/requirements.txt`, later `backend/`, `frontend/`) | `.github/workflows/ci.yml`; [NOTICE.md](../NOTICE.md) if the licence matters | CI installs them |

## Editing rules

- Keep each fragment to one topic, about 150 lines and 20 KB or fewer (indexes excepted). Keep the `A`/`P` section numbers in the headings; other docs cite them.
- Every fragment starts with one header line: `> **Part of:** … · **Sections:** … · **Implements:** … · **Read with:** …`. The Sections value matches the file's headings.
- Right after it, every page has an **At a glance** block: **What it is** (one line), **In plain words** (a high-level explanation for someone new), **Related files** (links), and a small Mermaid flowchart of what the page describes (UML pages are the diagram themselves). Keep it true when the page changes.
- Every page has a row in [overview.md](overview.md). Adding, removing or renaming a page updates that row in the same change.
- When you add, move or rename a section, update the section map in that folder's `README.md` and the rows in the routing table above.
- When you change a spec, update the matching diagram in `uml/` in the same commit.
- Record a decision in the matching topic file with the next free `D-` or `Q-` number, and add its index row in the same commit.
- Keep a **[verify]** marker until someone has checked the item against a real source or output; list each one in [risks.md](architecture/risks.md) (A18.1).
- Mark what was **read** versus only **found** in searches.
