# Overview of every page

**At a glance**

- **What it is:** a one-line map of every page in `docs/` and the repo-level docs, so you can find the right page without opening them all.
- **In plain words:** pick the page from its one-liner, then open it; every page starts with an *At a glance* block (what it is, plain words, related files, a diagram). For a task, the routing table in [README.md](README.md#what-to-load-for-a-task) says exactly what to load.
- **Related files:** [README.md](README.md) · [architecture/README.md](architecture/README.md) · [decisions/README.md](decisions/README.md) · [research/README.md](research/README.md) · [uml/README.md](uml/README.md) · [../CLAUDE.md](../CLAUDE.md)

```mermaid
flowchart LR
  O["overview.md: find the page"] --> P["Page: At a glance block"]
  P --> S["Its sections"]
  R["README.md routing table: what to load for a task"] --> P
  P --> M["Related files map: what changes with it"]
```

## Start here

| Page | Sections | What it is |
|---|---|---|
| [README.md](README.md) | index | How to find your way in the docs: which doc wins, what to load for a task, and which files change together. |

## Architecture spec (A1–A21)

| Page | Sections | What it is |
|---|---|---|
| [architecture/README.md](architecture/README.md) | index | Index of the architecture spec: every A-section and the fragment that holds it. |
| [architecture/overview.md](architecture/overview.md) | A1–A2.2 | What we build (A1) and how the parts fit together (A2). |
| [architecture/user-flow.md](architecture/user-flow.md) | A3 | The official app flow (A3), four-tab shell and farmer report-follow-up loop. |
| [architecture/photo-ai.md](architecture/photo-ai.md) | A4 | How the photo AI names the problem (A4). |
| [architecture/text-ai.md](architecture/text-ai.md) | A5 | How typed symptoms are matched to a problem (A5). |
| [architecture/database.md](architecture/database.md) | A6–A6.1 | The ten core tables, sources registry and farm/profile schema families, including My Crops notes (A6). |
| [architecture/advice-rules.md](architecture/advice-rules.md) | A7–A7.1 | The PL/SQL package `advice_pkg`: legal filter, harvest wait, water order, amount per tank, product check (A7). |
| [architecture/endpoints.md](architecture/endpoints.md) | A8 | The farmer-facing requests, farmer session, owner-scoped My Crops routes and health check (A8). |
| [architecture/screens.md](architecture/screens.md) | A9 | The farmer screens, four-tab shell, My Crops and My Fields Home child screens, English/Kreol interface and report follow-up (A9). |
| [architecture/dashboard.md](architecture/dashboard.md) | A10 | The public APEX residue page, the only dashboard (D-41), and its data sources (A10). |
| [architecture/deployment.md](architecture/deployment.md) | A11–A11.1 | How the parts connect on Oracle Cloud, and the accounts and budget (A11). |
| [architecture/security.md](architecture/security.md) | A12 | Security, role access, privacy and production behaviour (A12). |
| [architecture/calculation.md](architecture/calculation.md) | A13–A13.6 | How the amount per sprayer tank is worked out (A13). |
| [architecture/testing.md](architecture/testing.md) | A14–A14.2 | How we check that the app is right (A14). |
| [architecture/plan.md](architecture/plan.md) | A15–A15.7 | Team tasks and the timeline to the pitch (A15). |
| [architecture/roles.md](architecture/roles.md) | A16–A16.2 | Who does what, with checklists (A16). |
| [architecture/build-steps.md](architecture/build-steps.md) | A17–A17.6 | The build split into steps, one GitHub issue each (A17). |
| [architecture/risks.md](architecture/risks.md) | A18–A18.1 | Risks and the register of items still marked [verify] (A18). |
| [architecture/glossary.md](architecture/glossary.md) | A19 | Key terms used across the docs (A19). |
| [architecture/expansion.md](architecture/expansion.md) | A21–A21.13 | The governed platform expansion, including the farmer app shell and report-follow-up contract. |
| [architecture/design-language.md](architecture/design-language.md) | A20 | Visual and interaction rules for accessible, phone-first farmer screens (A20). |

## Decisions (win over every other doc)

| Page | Sections | What it is |
|---|---|---|
| [decisions/README.md](decisions/README.md) | index | Index of every decision (D-) and question (Q-), with its status. Decisions win over every other doc. |
| [decisions/scope.md](decisions/scope.md) | D-01 to D-06, D-27 to D-29, D-36, D-40 to D-42 | Prototype scope (tomato only), platform expansion, Spatial, farm/field and environmental context, app-shell languages. |
| [decisions/stack.md](decisions/stack.md) | D-07 to D-10, Q-01, Q-02, D-30, D-33 | Technology decisions, private photo storage, read-only Select AI (not built, D-42) and production mode. |
| [decisions/rules.md](decisions/rules.md) | D-11 to D-18, D-31 to D-32, D-34 to D-35, D-37 to D-39, Q-03 to Q-13, Q-18 to Q-20 | Farmer rules, authenticated officer roles, provenance, verification, report follow-up, status wording and the recorded flow answers. |
| [decisions/accounts.md](decisions/accounts.md) | D-19, D-20, D-26, Q-21 | Account and budget decisions, network access and the laptop wallet test (Q-21). |
| [decisions/process.md](decisions/process.md) | D-21 to D-25, Q-14 to Q-17 | How the team works: D-21 to D-25 and Q-14 to Q-17. |

## Research (P1–P8)

| Page | Sections | What it is |
|---|---|---|
| [research/README.md](research/README.md) | index | Index of the research: technology, agriculture, the law, evidence, slides and sources (P1 to P8). |
| [research/technology.md](research/technology.md) | P1–P1.1 | Which Oracle and other technologies we use, and the organisers' guideline check (P1). |
| [research/agriculture.md](research/agriculture.md) | P2–P2.7 | Farming basics for the team, from the FAREI guide (P2). |
| [research/code-of-practice.md](research/code-of-practice.md) | P3 | What the official Pesticides Code of Practice says (P3). |
| [research/evidence.md](research/evidence.md) | P4–P4.2 | Evidence for the problem: Ministry residue reports and what we can and can't claim (P4). |
| [research/recommendations.md](research/recommendations.md) | P5–P5.1 | What the app recommends, and where the dose and legal data come from (P5). |
| [research/photo-models.md](research/photo-models.md) | P6–P6.1 | Photo model options and image datasets (P6). |
| [research/slides.md](research/slides.md) | P7–P7.1 | The draft description and the 5 slides (P7). |
| [research/sources.md](research/sources.md) | P8–P8.2 | Every source we rely on, what is still to do, and what stays out of GitHub (P8). |

## UML diagrams

| Page | Sections | What it is |
|---|---|---|
| [uml/README.md](uml/README.md) | index | Index of the UML diagrams and the spec sections they illustrate. |
| [uml/01-use-case.md](uml/01-use-case.md) | — | Use case diagram: who uses the app and for what. |
| [uml/02-components.md](uml/02-components.md) | — | Component diagram: the parts of the system. |
| [uml/03-deployment.md](uml/03-deployment.md) | — | Deployment diagram on OCI. |
| [uml/04-er-database.md](uml/04-er-database.md) | — | Entity-relationship diagram of the core tables and implemented farm, crop-profile and notes tables. |
| [uml/05-sequence-photo.md](uml/05-sequence-photo.md) | — | Sequence: a photo diagnosis. |
| [uml/06-sequence-symptoms.md](uml/06-sequence-symptoms.md) | — | Sequence: typed symptom search. |
| [uml/07-sequence-recommend.md](uml/07-sequence-recommend.md) | — | Sequence: getting the recommendation. |
| [uml/08-activity-farmer-flow.md](uml/08-activity-farmer-flow.md) | — | Activity diagram: the whole farmer flow. |
| [uml/09-sequence-check-product.md](uml/09-sequence-check-product.md) | — | Sequence: Check my product. |
| [uml/10-sequence-save-scan.md](uml/10-sequence-save-scan.md) | — | Sequence: best-effort scan persistence after the farmer's choice. |
| [uml/11-sequence-report-review.md](uml/11-sequence-report-review.md) | — | Sequence: farmer report submission and officer review. |
| [uml/12-sequence-my-reports.md](uml/12-sequence-my-reports.md) | — | Sequence: the farmer's list, detail with timeline and reply (#78). |
| [uml/13-sequence-farmer-session.md](uml/13-sequence-farmer-session.md) | — | Sequence: the farmer key and token. |

## Event and background

| Page | Sections | What it is |
|---|---|---|
| [organisers.md](organisers.md) | — | The organisers' rules: deadlines, event day, slide structure and the use of Oracle technology. |
| [handover.md](handover.md) | — | Background: the competition, the team, how the idea and the docs came about. Not a spec. |

## Repository-level docs

| Page | What it is |
|---|---|
| [../README.md](../README.md) | The project for judges and newcomers: problem, how it works, setup, sources |
| [../AGENTS.md](../AGENTS.md) | Shared rules for every agent and person: key facts, git workflow, tickets, skills, team |
| [../CLAUDE.md](../CLAUDE.md) | Claude Code's guide: how to move through the docs and the code (jcodemunch), agents, settings |
| [../CONTRIBUTING.md](../CONTRIBUTING.md) | Branches, PRs, reviews, who owns what |
| [../NOTICE.md](../NOTICE.md) | Licences and credits of data and imported files |
| [../ml/README.md](../ml/README.md) | The photo AI: how to call it, problem names, test results, limits |
| [../db/README.md](../db/README.md) | The database scripts: run order and the call contract for the backend |
| [../db/SETUP.md](../db/SETUP.md) | How the Oracle database `cropdb` was set up |
| [../data/README.md](../data/README.md) | The data files, their sources and the checklist for the data checker |
