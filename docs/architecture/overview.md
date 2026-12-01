# What we build and how it fits together

> **Part of:** [Architecture spec](README.md) · **Sections:** A1–A2.2 · **Implements:** [D-01 to D-06, D-27 to D-29, D-40](../decisions/scope.md), [D-07, D-08, D-30, D-33](../decisions/stack.md) · **Read with:** [user-flow.md](user-flow.md) (A3), [expansion.md](expansion.md) (A21), [plan.md](plan.md) (A15)

**At a glance**

- **What it is:** The prototype and wider target platform (A1), and how the parts fit together (A2).
- **In plain words:** The farmer prototype and officer platform share a FastAPI and Oracle core, with governed sources, protected reports, locality analysis and controlled APEX/AI tools.
- **Related files:** [user-flow.md (A3)](user-flow.md) · [expansion.md (A21)](expansion.md) · [plan.md (A15)](plan.md) · [decisions: scope](../decisions/scope.md) · [decisions: stack](../decisions/stack.md) · [uml/02 components](../uml/02-components.md) · [uml/03 deployment](../uml/03-deployment.md)

```mermaid
flowchart LR
  P["Farmer phone: installable TypeScript PWA"] --> V["OCI VM: FastAPI + photo model"]
  V --> DB["Autonomous AI Database: governed tables, views, advice_pkg, Vector Search"]
  DB --> STORE["Private Object Storage: report photos"]
  A["Anyone, no sign-in"] --> APEX["Public APEX residue page (D-41)"]
  APEX -->|analytics_ro, SELECT only| DB
```

## A1 What we are building

Agreed 28 Nov 2026. Every other document follows this list.

**Prototype for 4 December**
1. Choose a crop: tomato. Chilli and cabbage are on the screen as "Not in this demo — tomato only" and can't be chosen (D-40).
2. Show the problem: photograph a diseased leaf, or type what you see (insects, holes).
3. Confirm: pick one of up to 3 suggestions. Below 75% sure, the app warns "Not sure".
4. No spray for a virus or a healthy plant. If FAREI lists no treatment: "Contact FAREI".
5. Three taps: tank size, days to harvest, water within 16 m.
6. Safety checks: hide banned and phased-out products, and products needing a longer wait before harvest. Near water: natural products first, with a warning.
7. Result: FAREI treatment, amount per tank, waiting times, safety steps, FAREI page number. With every amount: "Spray until the leaves are evenly wet; stop before they drip" (p.35) and "For a bigger field, refill and add the same amount each time" (mix only what you need, p.29).
8. Check my product: type a product name and see whether it is banned, being phased out, restricted, recommended or unknown.
9. Residue dashboard (Oracle APEX), public with no sign-in ([D-39](../decisions/rules.md#d-39-the-one-page-residue-dashboard-is-public)): the Ministry's pesticide test results.

**Not building now (next steps)**
- Chilli and cabbage (shown as "Not in this demo — tomato only", D-40)
- Spray diary (a record of each spraying)
- Whole-field amounts (method in [calculation.md](calculation.md), A13)
- Bee and weather reminders
- "Don't repeat the same chemical family" check
- French (Kreol Morisien is in, D-43)

**No crop age question.** FAREI's weekly schedule for tomato late blight (p.435-436) is for prevention on healthy plants. Our farmer already sees the disease, so:
- Tomato late blight: show FAREI's "en cas d'attaque déclarée" products (disease already there, p.436). They don't depend on the week.

**Platform expansion:** A21 adds provenance and verification, farm/field history, locality-level Spatial analysis, farmer reports and review, a separate knowledge corpus, a cited officer assistant, constrained natural-language analytics, data-quality drill-down and weather context. These capabilities are planned in issue #56 and do not widen the 4 December prototype acceptance scope in A1.1.

**Background (checked 26 Nov 2026):** in UK South (London), OCI Generative AI image models are dedicated-cluster only, which bills every hour ([models by region](https://docs.oracle.com/en-us/iaas/Content/generative-ai/model-endpoint-regions.htm)). This is one reason we run our own small model on our server.

### A1.1 Prototype scope (what we actually build by 4 Dec)

We only need a **working prototype** that judges can open and that meets the guidelines.

| Part | Prototype version |
|---|---|
| Crops | Tomato (p.425-437) only (D-40). Chilli and cabbage show "Not in this demo — tomato only". Screens, requests and tables work for any crop |
| Data | Tomato diseases and pests from the FAREI PDF, plus the banned list (73) and phase-out list |
| Diagnosis | Photo AI for leaf diseases; text search for pests and as backup |
| Questions | Tank size, days to harvest, water within 16 m |
| Result | As in Final user flow |
| Check my product | One small page |
| Residue dashboard | One public APEX page ([D-39](../decisions/rules.md#d-39-the-one-page-residue-dashboard-is-public)): 2 charts and a table from 3 months of PRO residue reports. Problems reported through the app (demo data) are not on it |
| Deployment | One Always Free database and one VM, HTTPS link, GitHub repo, README |

**Screens:** (1) crop, photo or typing, and confirm; (2) three taps; (3) result; plus Check my product.

**Database:** `sources`, `crops`, `problems`, `symptoms`, `treatments`, `trade_names`, `substance_status`, `residue_samples`, `residue_detections`, `scans` (see Database design). PL/SQL: `match_symptoms`, `allowed_treatments`, `dose_per_tank`, `check_product`.

**Order:** timeline and roles are in [plan.md](plan.md) (A15) and [roles.md](roles.md) (A16). Feature freeze Wednesday 2 Dec.

## A2 Overview

```
                          OCI
 ┌──────────────┐  HTTPS  ┌──────────────────────────────┐
 │ Farmer phone │────────▶│ Compute VM (Ubuntu)          │
 │ (TypeScript  │         │  Caddy (HTTPS)               │
 │  screens)    │         │  Python backend              │
 └──────────────┘         │  Photo AI (ONNX, our model)  │
                          └──────────────┬───────────────┘
                                         │ SQL (python-oracledb)
                          ┌──────────────▼───────────────┐
 ┌──────────────┐  HTTPS  │ Autonomous AI Database       │
 │ Anyone       │────────▶│  tables, text AI + Vector    │
 │ (browser)    │  APEX   │  Search, PL/SQL legal filter │
 └──────────────┘         │  and dose, APEX dashboard    │
                          └──────────────────────────────┘
```

**Rule built into the design:** AI only helps identify the problem. Every product, dose and waiting time comes from database rows typed from FAREI's PDF, each with its page number.

### A2.1 Components

| Part | Technology | Job |
|---|---|---|
| Farmer web app | Installable TypeScript PWA, mobile first, served by the backend | The screens, home-screen installation and an offline shell that never caches advice |
| Backend API | Python + FastAPI + `python-oracledb` (thin mode) | Receives requests, runs the photo AI, calls the database |
| Database | Autonomous AI Database 26ai (Serverless, Always Free) | All data and logic: tables, Vector Search, PL/SQL |
| Text AI | Oracle's in-database ONNX model `all_MiniLM_L12_v2`, loaded with `DBMS_VECTOR.LOAD_ONNX_MODEL` and called with `VECTOR_EMBEDDING` (English) | Matches typed symptoms and, separately, approved knowledge chunks |
| Photo AI | `ml/diagnose.py` with `onnxruntime` | Suggests leaf problems from a photo |
| Photo storage | OCI Object Storage, private bucket | Stores report photos through the backend storage interface; no public objects |
| Hosting | One Compute VM (Ubuntu, Always Free), Caddy for HTTPS | Public link for judges |
| Residue dashboard | Oracle APEX in the same database | Residue results |
| Code | GitHub repo | Required for submission |

TypeScript screens and a Python backend are expected; confirm with whoever builds them.

### A2.2 Repository layout (as planned on 28 Nov)

```
/README.md        problem, architecture, setup, data sources, limits
/docs/research/   research plan (was PLAN.md)
/db/              00_app_user.sql, 00b_model_grants.sql, 01_tables.sql, 02_advice_pkg.sql, 03_seed_*.sql, 04_embeddings.sql, check_*.sql, make_seed.py, tests/, README.md, SETUP.md
/data/            crops.csv, problems.csv, treatments.csv, symptoms.csv, trade_names.csv, substance_status.csv; later residue_samples.csv, residue_detections.csv
/backend/         app (API routes, database access, calls ml/diagnose.py), requirements file
/frontend/        TypeScript screens, example photos (our own or openly licensed)
/apex/            exported APEX app
/deploy/          Caddyfile, service file, setup script
/tests/           dose and legal-check test cases worked by hand from the PDF
/ml/              diagnose.py, train.py, Colab notebook, tests, models/ (committed, about 17 MB)
/docs/architecture/plan.md, roles.md   roles and timeline (was TASKS.md)
/docs/architecture/calculation.md   spray amounts (was CALCULATION.md)
/AGENTS.md        key facts and rules (CLAUDE.md imports it)
```
