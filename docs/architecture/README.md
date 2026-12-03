# Architecture spec: crop and pesticide app

**At a glance**

- **What it is:** Index of the architecture spec: every A-section and the fragment that holds it.
- **In plain words:** A1 fixes the prototype and platform boundary, A3 is the official farmer flow, and A21 defines the governed platform expansion around it.
- **Related files:** [docs/overview.md](../overview.md) · [docs/README.md](../README.md) · [UML](../uml/README.md) · [Decision log](../decisions/README.md)

```mermaid
flowchart LR
  A1["A1-A2 what we build"] --> A3["A3 flow"]
  A3 --> AI["A4 photo AI, A5 text AI"]
  A3 --> DB["A6 tables, A7 rules, A13 dose"]
  DB --> API["A8 requests"]
  API --> UI["A9 screens, A20 design language"]
  DB --> DASH["A10 public APEX residue page"]
  DB --> EXP["A21 governed platform"]
  EXP --> DASH
  API --> OPS["A11 deploy, A12 security, A14 tests"]
```

The **technical design and the official app flow**. Updated 30 Nov 2026. Pitch: 4 Dec 2026. The wider platform roadmap is in A21; its capabilities are planned work until their tickets are implemented and tested. Team of 5. Research (data sources, rules, evidence) is in [research/](../research/README.md); who builds what is in [plan.md](plan.md) (A15) and [roles.md](roles.md) (A16).

**Photo AI is core.** We trained our own model (see [photo-ai.md](photo-ai.md), A4). Typed symptoms cover pests and act as the backup.

**Precedence:** [decisions/](../decisions/README.md) > this spec > [research/](../research/README.md). Where research differs, this spec wins. Terms: [glossary](glossary.md) (A19).

**Status labels.** Use these words when a row says how far something has got:

| Label | Meaning |
|---|---|
| **Built** | In the code on `dev`. |
| **Tested** | We ran it and it worked (say on what). |
| **Documented** | Only an official page says so. We have not run it. |
| **To build** | Agreed and planned; no code yet. |
| **Proposed** | Waits for a decision entry; do not build on it without one. |

Items not yet checked carry **[verify]** and are listed in [risks.md](risks.md) (A18.1).

## Fragments

Load only the fragment you need. "Architecture spec §7" means `A7`. The decisions each fragment implements are linked in its header line.

| File | Sections | Load this when… |
|---|---|---|
| [overview.md](overview.md) | A1–A2.2 | you need the scope (what we build and don't), the prototype scope, the system picture or the components |
| [user-flow.md](user-flow.md) | A3 | you work on any step a farmer sees, or a rule about what the app shows |
| [photo-ai.md](photo-ai.md) | A4 | you call `diagnose()` or quote its accuracy (details in [ml/README.md](../../ml/README.md)) |
| [text-ai.md](text-ai.md) | A5 | you work on typed symptoms and Vector Search |
| [database.md](database.md) | A6–A6.1 | you create tables or type FAREI data |
| [advice-rules.md](advice-rules.md) | A7–A7.1 | you write `advice_pkg` (legal filter, harvest wait, water, dose, check product) |
| [endpoints.md](endpoints.md) | A8 | you add or call a backend request |
| [screens.md](screens.md) | A9 | you build a farmer screen |
| [dashboard.md](dashboard.md) | A10 | you build or review the public APEX residue dashboard (the only dashboard, D-41) |
| [deployment.md](deployment.md) | A11–A11.1 | you set up Oracle Cloud, accounts, budget or a move to another account |
| [security.md](security.md) | A12 | you handle credentials, the bucket or access lists |
| [calculation.md](calculation.md) | A13–A13.6 | you calculate amounts (per tank now, whole field later) |
| [testing.md](testing.md) | A14–A14.2 | you write or run tests, or check before submitting |
| [plan.md](plan.md) | A15–A15.7 | you need the timeline, where we are, or what to drop if late |
| [roles.md](roles.md) | A16–A16.2 | you need a role's checklist |
| [build-steps.md](build-steps.md) | A17–A17.6 | you draft GitHub issues for the build |
| [risks.md](risks.md) | A18–A18.1 | you check a risk, a fallback or a **[verify]** item |
| [glossary.md](glossary.md) | A19 | you meet an unfamiliar farming term |
| [design-language.md](design-language.md) | A20 | you build or review a farmer-facing component or screen |
| [expansion.md](expansion.md) | A21–A21.13 | you work on provenance, farm/field data, Spatial, ingestion, knowledge, analytics, APEX roles, environmental context or farmer report follow-up |

## Section map

Generated from the headings. Update it when you add, move or rename a section (the `mx-spec-sync` skill checks it).

| Section | Title | File |
|---|---|---|
| A1 | What we are building | [overview.md](overview.md#a1-what-we-are-building) |
| A1.1 | Prototype scope (what we actually build by 4 Dec) | [overview.md](overview.md#a11-prototype-scope-what-we-actually-build-by-4-dec) |
| A2 | Overview | [overview.md](overview.md#a2-overview) |
| A2.1 | Components | [overview.md](overview.md#a21-components) |
| A2.2 | Repository layout (as planned on 28 Nov) | [overview.md](overview.md#a22-repository-layout-as-planned-on-28-nov) |
| A3 | Final user flow | [user-flow.md](user-flow.md#a3-final-user-flow) |
| A4 | Photo AI | [photo-ai.md](photo-ai.md#a4-photo-ai) |
| A5 | Symptom search | [text-ai.md](text-ai.md#a5-symptom-search) |
| A6 | Database design | [database.md](database.md#a6-database-design) |
| A6.1 | Pest problem names (add to `problems`; they use typed symptoms) | [database.md](database.md#a61-pest-problem-names-add-to-problems-they-use-typed-symptoms) |
| A7 | PL/SQL package `advice_pkg` | [advice-rules.md](advice-rules.md#a7-plsql-package-advice_pkg) |
| A7.1 | Rules decided on 28 Nov | [advice-rules.md](advice-rules.md#a71-rules-decided-on-28-nov) |
| A8 | Requests between screens and backend (proposal) | [endpoints.md](endpoints.md#a8-requests-between-screens-and-backend-proposal) |
| A9 | Farmer screens | [screens.md](screens.md#a9-farmer-screens) |
| A10 | Officer dashboard (APEX) | [dashboard.md](dashboard.md#a10-officer-dashboard-apex) |
| A11 | Connecting the parts on Oracle Cloud (VM deployment tested; database access still pending) | [deployment.md](deployment.md#a11-connecting-the-parts-on-oracle-cloud-vm-deployment-tested-database-access-still-pending) |
| A11.1 | Accounts and budget | [deployment.md](deployment.md#a111-accounts-and-budget) |
| A12 | Security and privacy | [security.md](security.md#a12-security-and-privacy) |
| A13 | Spray calculation | [calculation.md](calculation.md#a13-spray-calculation) |
| A13.1 | Amount per tank (build now) | [calculation.md](calculation.md#a131-amount-per-tank-build-now) |
| A13.2 | Whole field (next step, not in the prototype) | [calculation.md](calculation.md#a132-whole-field-next-step-not-in-the-prototype) |
| A13.3 | Treatments that don't fit the formula | [calculation.md](calculation.md#a133-treatments-that-dont-fit-the-formula) |
| A13.4 | Error in the guide | [calculation.md](calculation.md#a134-error-in-the-guide) |
| A13.5 | Test cases | [calculation.md](calculation.md#a135-test-cases) |
| A13.6 | For the build (whole field, later) | [calculation.md](calculation.md#a136-for-the-build-whole-field-later) |
| A14 | Verification | [testing.md](testing.md#a14-verification) |
| A14.1 | Checks before submitting (from the research plan) | [testing.md](testing.md#a141-checks-before-submitting-from-the-research-plan) |
| A14.2 | Local laptop fallback rehearsal (#43) | [testing.md](testing.md#a142-local-laptop-fallback-rehearsal-43) |
| A15 | Team tasks (updated Saturday 28 November 2026) | [plan.md](plan.md#a15-team-tasks-updated-saturday-28-november-2026) |
| A15.1 | The app | [plan.md](plan.md#a151-the-app) |
| A15.2 | The flow | [plan.md](plan.md#a152-the-flow) |
| A15.3 | Where we are | [plan.md](plan.md#a153-where-we-are) |
| A15.4 | Agree together first (today) | [plan.md](plan.md#a154-agree-together-first-today) |
| A15.5 | Timeline | [plan.md](plan.md#a155-timeline) |
| A15.6 | If we run late, drop in this order | [plan.md](plan.md#a156-if-we-run-late-drop-in-this-order) |
| A15.7 | Build order | [plan.md](plan.md#a157-build-order) |
| A16 | Roles and checklists | [roles.md](roles.md#a16-roles-and-checklists) |
| A16.1 | Roles | [roles.md](roles.md#a161-roles) |
| A16.2 | Everyone | [roles.md](roles.md#a162-everyone) |
| A17 | Build steps | [build-steps.md](build-steps.md#a17-build-steps) |
| A17.1 | Step 0: Team decisions | [build-steps.md](build-steps.md#a171-step-0-team-decisions) |
| A17.2 | Database (Bhantoo) | [build-steps.md](build-steps.md#a172-database-bhantoo) |
| A17.3 | Backend | [build-steps.md](build-steps.md#a173-backend) |
| A17.4 | Screens | [build-steps.md](build-steps.md#a174-screens) |
| A17.5 | Cloud and dashboard | [build-steps.md](build-steps.md#a175-cloud-and-dashboard) |
| A17.6 | Finishing | [build-steps.md](build-steps.md#a176-finishing) |
| A18 | Risks | [risks.md](risks.md#a18-risks) |
| A18.1 | Items marked [verify] | [risks.md](risks.md#a181-items-marked-verify) |
| A19 | Key terms | [glossary.md](glossary.md#a19-key-terms) |
| A20 | Farmer app design language | [design-language.md](design-language.md#a20-farmer-app-design-language) |
| A21 | Platform expansion | [expansion.md](expansion.md#a21-platform-expansion) |
| A21.1 | Provenance and verification | [expansion.md](expansion.md#a211-provenance-and-verification) |
| A21.2 | Farm and field model | [expansion.md](expansion.md#a212-farm-and-field-model) |
| A21.3 | Spatial data and location precision (not built, D-42) | [expansion.md](expansion.md#a213-spatial-data-and-location-precision) |
| A21.4 | Knowledge corpus and Vector Search (not built, D-42) | [expansion.md](expansion.md#a214-knowledge-corpus-and-vector-search) |
| A21.5 | Officer knowledge assistant (not built, D-42) | [expansion.md](expansion.md#a215-officer-knowledge-assistant) |
| A21.6 | Natural-language analytics (not built, D-42) | [expansion.md](expansion.md#a216-natural-language-analytics) |
| A21.7 | Staged data ingestion (not built, D-42) | [expansion.md](expansion.md#a217-staged-data-ingestion) |
| A21.8 | Data quality and drill-down (not built, D-42) | [expansion.md](expansion.md#a218-data-quality-and-drill-down) |
| A21.9 | APEX officer application (dropped, D-41) | [expansion.md](expansion.md#a219-apex-officer-application) |
| A21.10 | Environmental data as context only | [expansion.md](expansion.md#a2110-environmental-data-as-context-only) |
| A21.11 | Security, roles and production behaviour | [expansion.md](expansion.md#a2111-security-roles-and-production-behaviour) |
| A21.12 | Photo AI states and evaluation | [expansion.md](expansion.md#a2112-photo-ai-states-and-evaluation) |
| A21.13 | Farmer app shell and report follow-up | [expansion.md](expansion.md#a2113-farmer-app-shell-and-report-follow-up) |
