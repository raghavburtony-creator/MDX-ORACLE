# Roles and checklists

> **Part of:** [Architecture spec](README.md) · **Sections:** A16–A16.2 · **Implements:** [Q-14](../decisions/process.md) · **Read with:** [plan.md](plan.md) (A15), [build-steps.md](build-steps.md) (A17)

**At a glance**

- **What it is:** Who does what, with checklists (A16).
- **In plain words:** Five roles: photo AI and slides, database, backend, screens, cloud and dashboard; each has a checklist and a done-when.
- **Related files:** [plan.md (A15)](plan.md) · [build-steps.md (A17)](build-steps.md) · [decisions: process (Q-14)](../decisions/process.md) · [CODEOWNERS](../../.github/CODEOWNERS) · [CONTRIBUTING.md](../../CONTRIBUTING.md)

```mermaid
flowchart TB
  R["Raghav: photo AI, cloud, APEX, tests, slides"]
  B["Bhantoo: database and data"]
  RI["Roni + Ismail: backend"]
  S["Shruti: screens"]
  B --> RI
  RI --> S
  R --> RI
```

## A16 Roles and checklists

### A16.1 Roles

#### 1. Photo AI, data checking and slides — name: Raghav (`@raghavburtony-creator`)
- [x] Train the model in Colab; record the accuracy table
- [ ] Test on fresh photos, especially chilli; one example photo per problem with credit (not FAREI's)
- [x] Model in `ml/models/`
- [ ] Send `diagnose` and the model to the backend teammate
- [ ] Check every data row typed by role 2 against the PDF
- [ ] Lead the 5 slides

**Done when:** a photo sent from the app returns suggestions, and checked data is signed off.

#### 2. Database and rules — name: Bhantoo (`@dhruv-bhantoo`)
- [ ] Type data files with page numbers: problems, treatments, trade names (p.446-450)
  - Tomato p.425-437, cabbage p.165-173, chilli p.364-373
  - Tomato typed 29 Nov (not yet checked); cabbage and chilli to do
- [x] Type the banned list (73) and phase-out list (links in [recommendations.md](../research/recommendations.md), P5.1); fix spelling mistakes and repeats (typed 29 Nov, not yet checked)
- [ ] Add the pests (tomato first: whitefly, leaf miner, fruit caterpillar) (tomato typed 29 Nov)
- [ ] Write 1-2 plain sentences per problem (shown on screen and used by text search) (tomato typed 29 Nov, not yet checked)
- [x] Tables: `crops`, `problems`, `symptoms`, `treatments`, `trade_names`, `substance_status`, `residue_samples`, `residue_detections`, `scans`. Follow the typing rules in [database.md](database.md) (A6)
- [ ] `treatments` also needs: application method (spray, drench, bait), second product and dose for mixed pairs, second chemical for two-chemical products. For tomato late blight, type FAREI's "en cas d'attaque déclarée" rows (p.436), not the weekly prevention schedule
- [x] Symptom search (Vector Search with the in-database model, see [text-ai.md](text-ai.md), A5) (run on `cropdb` 29 Nov: right problem in the top 3 for 18 of 20 test sentences, first for 11)
- [x] PL/SQL: `match_symptoms`, `allowed_treatments`, `dose_per_tank`, `check_product` (run on `cropdb` 29 Nov; all checks passed)

**Rules for `allowed_treatments`:** remove banned and phased-out; flag restricted; remove products whose wait before harvest is too long; biological first if water is nearby or not sure; virus gives advice and no spray; nothing left gives "Contact FAREI".

**Done when:** tomato early blight, 16 L, harvest in 3-6 days returns azoxystrobine 16 mL and hides difénoconazole (7-day wait); whitefly, 7-13 days hides acetamiprid as being phased out.

If text search isn't working by Tuesday, switch to a tap-the-problem list.

#### 3. Backend (Python, FastAPI) — name: Roni (`@ronisahajoo`) and Ismail (`@urhomeboyismail`)
- [ ] Build the four requests above; start with made-up answers and `diagnose(..., mock=True)`
- [ ] Connect to the database with `python-oracledb`; keep credentials in `.env`
- [ ] Accept a photo upload; refuse files that aren't photos or are too large
- [ ] Empty photo result or "None of these" leads to typing
- [ ] Save each scan for the dashboard (marked as demo data)

**Done when:** all four requests work against the real database.

#### 4. Screens (TypeScript, phone first) — name: Shruti (`@shruti-beegoo`)
- [ ] Screen 1: crop (tomato, chilli, cabbage; "Coming soon" only for a crop without checked data); "Spots on leaves" (take a photo, upload a photo, or type) or "Insects or holes" (type); photo hint: one leaf, plain background
- [ ] Confirm: up to 3 problems with example photo and description; below 75% show "Not sure"; "This one", "None of these", "Not sure" (contact FAREI, no pesticide)
- [ ] Skip screen 2 for virus, healthy or no FAREI treatment: go straight to the advice
- [ ] Screen 2, taps only: tank 16 L / 20 L / other; days to harvest 0 / 1-2 / 3-6 / 7-13 / 14+; water within 16 m (about 20 steps) yes / no / not sure
- [ ] Screen 3: treatment cards, hidden products with reason, amount per tank, waiting times, safety steps (p.29-31), source page
- [ ] Under every amount: "Spray until the leaves are evenly wet; stop before they drip" and "For a bigger field, refill and add the same amount each time"
- [ ] "Check my product" page
- [ ] On results: "Source: FAREI Guide Agricole 2019. Check with FAREI before use. The product label overrides the app."
- [ ] Emergency numbers (SAMU 114 or 999: confirm first)

**Done when:** the whole flow works on a real phone. Start with made-up answers.

#### 5. Cloud, deployment and dashboard — name: Raghav (`@raghavburtony-creator`)
- [ ] Check each account's home region and remaining credit
- [ ] Always Free Autonomous AI Database and server (VM) in one account; add teammates
- [ ] Connect them (steps in [deployment.md](deployment.md), A11)
- [x] GitHub repo with `.gitignore`
- [ ] Make the repo public before submitting
- [ ] HTTPS link, app runs as a service; deploy a test page early
- [x] Type 3 months of Ministry residue reports into `residue_samples` and `residue_detections` (links in [evidence.md](../research/evidence.md), P4.1) (typed 29 Nov; a person checked only the results above the limit)
- [ ] APEX page: 2 charts and 1 table; a demo login for judges (optional chart of app reports, labelled demo data)
- [ ] README: problem, architecture, setup, usage, data sources, limits

**Done when:** judges can open the app link and the dashboard.

### A16.2 Everyone
- [ ] Fill in the organisers' meal preference form (each member)
- [ ] Submission details: team name, institution, members and roles, track, title, description (200 words max), GitHub link, app link, APEX workspace
- [ ] Remove anything from the description that doesn't work (draft in [slides.md](../research/slides.md), P7, updated 28 Nov)
- [ ] 5 slides in the organisers' structure ([slides.md](../research/slides.md), P7.1): overview; problem; solution and demo; innovation and impact; next steps
- [ ] **Email slides by Thu 3 Dec midday** (deadline 23:00, late = penalty): PPT/PPTX/PDF named `TeamName_TeamLeaderFullName`, subject `Island Innovation Challenge 2026 – Team Name – Presentation Submission`, to the three addresses in the organisers' email. Team leader sends, once
- [ ] Backup video of the working prototype
- [ ] Rehearse: 7 minutes including the 2:30 demo, then 3 minutes of questions (technical and non-technical)
- [ ] Friday 4 Dec: on campus by **08:00**
