# Build steps (one per GitHub issue)

> **Part of:** [Architecture spec](README.md) · **Sections:** A17–A17.6 · **Implements:** [D-22](../decisions/process.md#d-22-issues-and-milestones-are-drafted-and-approved-before-they-are-created), [Q-14](../decisions/process.md#q-14-who-builds-backend-screens-deployment-and-slides) · **Read with:** [plan.md](plan.md) (A15), [roles.md](roles.md) (A16), [../README.md](../README.md#what-to-load-for-a-task) (routing table)

**At a glance**

- **What it is:** The build split into steps, one GitHub issue each (A17).
- **In plain words:** Each step became an issue (#6 to #24) with parts for Claude to implement, a branch from `dev` and one PR.
- **Related files:** [plan.md (A15)](plan.md) · [roles.md (A16)](roles.md) · [Issue template](../../.github/ISSUE_TEMPLATE/task.md) · [decisions: process](../decisions/process.md)

```mermaid
flowchart LR
  S["Build step"] --> I["Issue, approved draft"]
  I --> B["Branch from dev"]
  B --> P["Parts via /mx-implement"]
  P --> PR["PR to dev"]
  PR --> RV["Review"]
  RV --> M["Merge"]
```

## A17 Build steps

Written 28 Nov 2026. Each step below becomes one GitHub issue through the `mx-ticket` skill, after its draft is approved. What we build is fixed in [overview.md](overview.md#a1-what-we-are-building) (A1); this section only splits the 4 December prototype into work. The later platform stream is separate: [A21](expansion.md) and epic [#56](https://github.com/raghavburtony-creator/MDX-ORACLE/issues/56). Owners ([Q-14](../decisions/process.md#q-14-who-builds-backend-screens-deployment-and-slides), decided 29 Nov): database Bhantoo; backend Roni and Ismail; screens Shruti; cloud, dashboard, tests, README and slides Raghav. Issues: #6 to #24.

**Tools** (decided in [Q-02](../decisions/stack.md#q-02-suggested-tools-for-the-build)): `advice_pkg` returns table rows that the backend turns into JSON; plain TypeScript built with Vite and served by FastAPI; a free HTTPS name `<vm-ip>.sslip.io` for Caddy.

### A17.1 Step 0: Team decisions

Decide the open questions in [rules.md](../decisions/rules.md) (Q-03 to Q-13) and [process.md](../decisions/process.md) (Q-14 to Q-17). **Done when:** each has an answer recorded as a decision. Done 29 Nov 2026 except Q-16 (team name, leader, app name).

### A17.2 Database (Bhantoo)

1. **Tables and FAREI data.** The 9 tables of A6 in `db/01_tables.sql`; CSV files in `data/` with page numbers, loaded by a script; `problem_id`s match `ml/models/labels.json` and A6.1; banned list (73) and phase-out list in `substance_status`. Done when the tomato rows are loaded and checked against the PDF.
2. **The JSON each request gets back.** Write down in `db/README.md` what `match_symptoms`, `allowed_treatments`, `dose_per_tank` and `check_product` return (fields, hidden products with reasons, restricted flag, page). Done when backend and screens agree to it.
3. **Rules in PL/SQL (`advice_pkg`).** The rules of A3 and A7, including A7.1. Done when the A14 cases pass: early blight, 16 L, 3-6 days gives azoxystrobine 16 mL and hides difénoconazole; whitefly, 7-13 days hides acetamiprid; lindane is Banned; paraquat is Unknown until the restricted list is loaded (#18); an unknown name is Unknown.
4. **Symptom search.** A5. Done when 20 farmer-style sentences give the right problem in the top 3 at least 16 times. If not working by Tue 1 Dec, switch to a tap-the-problem list.

### A17.3 Backend

5. **Skeleton and photo request.** FastAPI in `backend/`; `POST /api/diagnose` calls `diagnose()` from `ml/diagnose.py` (reuse it), `mock=True` first; refuse non-photos and files that are too large. Done when a photo returns up to 3 suggestions.
6. **Database requests.** `/api/symptoms`, `/api/recommend`, `/api/check-product` with `python-oracledb` (thin); connection from `.env`; a committed `env.example`. Blocked by steps 2, 3 and 4. Done when all four requests work against `cropdb`.
7. **Save scans** in `scans` with `model_name` and the demo flag after the farmer's choice ([Q-08](../decisions/rules.md#q-08-when-a-scan-is-saved)).

### A17.4 Screens

8. **Crop, problem and confirm** (A3, A9): crop choice, photo or typing, up to 3 suggestions with the "Not sure" warning, "This one / None of these / Not sure".
9. **Three taps:** tank, days to harvest, water within 16 m; skipped for virus, healthy or no FAREI treatment.
10. **Result:** one product, the rest behind "More options" (D-16); hidden products with reasons; restricted warning; amount per tank with the two required lines; waiting times; safety steps; source line; emergency numbers.
11. **Check my product page.**

### A17.5 Cloud and dashboard

12. **Server and HTTPS link** (A11): Always Free VM, backend as a service, Caddy; scripts in `deploy/`. Before any OCI change, state the operation, compartment, region and cost.
13. **Connect the server to the database:** VM IP on the access list, TLS without a wallet, connection in `.env`.
14. **Residue data:** 3 months of reports into `residue_samples` and `residue_detections`.
15. **APEX dashboard** (A10): 2 charts and a table, a demo login, export to `apex/`. Blocked by step 14.

### A17.6 Finishing

16. **Tests** (A14): `python -m pytest ml/tests`, the SQL rule tests, backend tests, one full run on a phone.
17. **README** and making the repo public.
18. **Slides, video, rehearsal** ([organisers.md](../organisers.md), [slides.md](../research/slides.md)): email the slides by Thu 3 Dec midday.
