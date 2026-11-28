# Team tasks (updated Saturday 28 November 2026)

**Pitch: Friday 4 December. Stop adding features: Wednesday 2 December.** Rules and deadlines: [ORGANISERS_INSTRUCTIONS.md](ORGANISERS_INSTRUCTIONS.md).

## The app
**The agreed list of what we build, and what we don't, is in [ARCHITECTURE.md](ARCHITECTURE.md#what-we-are-building).**

A farmer takes or uploads a photo of a diseased leaf, or types what they see (insects, holes). AI suggests the problem. The farmer confirms. The app shows FAREI's treatment, the amount per sprayer tank and the waiting times, and blocks banned and phased-out pesticides. Officers see Ministry residue results on an Oracle APEX dashboard.

```
Phone (TypeScript screens)
   │
Oracle Cloud server: Python backend + photo AI
   │
Oracle Autonomous AI Database: data, symptom search, legal filter, dose, APEX dashboard
```

## The flow

**Farmer opens app → shows or describes the problem → confirms it → taps 3 answers → gets the treatment.**

```
1. CHOOSE CROP
   [Tomato]    [Chilli]    [Cabbage]
                              |
2. WHAT DO YOU SEE?           |
          +-------------------+-------------------+
          |                                       |
   Spots on leaves                         Insects or holes
          |                                       |
   Take or upload a photo (or type)        Type what you see
   PHOTO AI suggests                       TEXT AI finds matches
          |                                       |
   At least 75% sure?                             |
     |          |                                 |
    yes         no: "NOT SURE" warning            |
     |              [Try another photo] --> back to photo
     |              [Describe it instead] ------->|
     |              or compare the suggestions    |
     |               |                            |
     +---------------+--------+-------------------+
                              |
3. CONFIRM    up to 3 problems, each with example photo + description
                              |
          +-------------------+-------------------+
          |                   |                   |
     "This one"        "None of these"       "Not sure"
          |              type again          Contact FAREI
          |                                  NO PESTICIDE
          |
   Is there a spray for it?
          |
          +-- virus or healthy ------------> Advice only, NO SPRAY
          +-- no FAREI treatment ----------> Contact FAREI
          |
         yes
          |
4. THREE TAPS
   Tank:               [16 L]  [20 L]  [Other]
   Days to harvest:    [0]  [1-2]  [3-6]  [7-13]  [14+]
   Water within 16 m
   (about 20 steps)?   [Yes]  [No]  [Not sure]
          |
5. DATABASE CHECKS
   - hides banned and phased-out products, and says why
   - hides products that need a longer wait before harvest
   - water "yes" or "not sure": biological first + water warning
          |
   Anything left? -- no ---> "No safe option in our data. Contact FAREI."
          |
         yes
          |
6. RESULT
   Treatment, amount per tank, waiting times, safety advice, FAREI page


ALSO IN THE APP
   Farmer:   Check my product --> Banned / Phasing out / Restricted /
                                  Recommended / Unknown
   Officer:  APEX dashboard ----> Ministry residue test results

WHO BUILDS WHAT (roles in TASKS.md)
   Screens     what the farmer sees in steps 1 to 6
   Backend     connects the screens, photo AI and database
   Photo AI    step 2, photos (model trained)
   Database    text AI, step 5, amounts, check my product
   Cloud       server, deployment, APEX dashboard
```

The detailed rules are in [ARCHITECTURE.md](ARCHITECTURE.md#final-user-flow). Read them before coding. If the flow changes, update both files.

**Rules for everyone**
- AI only names the problem. Treatments and doses come from the database, typed from the [FAREI Guide Agricole 2019 PDF](https://farei.mu/farei2021/wp-content/uploads/2024/08/Guide_Agricole_2019.pdf) with the page number. PDF page = printed page + 7.
- Tomato, chilli and cabbage are all in the prototype. Build tomato end to end first. A crop shows "Coming soon" only if its data isn't checked in time. Don't hard-code tomato.
- Never put in GitHub: passwords, `.env`, a picture of the organisers' submission guidelines slide, FAREI's PDF or photos.

## Where we are
| Part | State |
|---|---|
| Photo AI (`ml/`) | **Trained and working** on a laptop: 36 of 69 tomato test photos right first, 56 in top 3 |
| App flow | Agreed version in `ARCHITECTURE.md` |
| GitHub repo | Created; private for now |
| Database | `cropdb` created 28 Nov (Always Free); no tables yet |
| Backend, screens, server, dashboard, slides | Not in the repo yet. Tick off anything already done elsewhere |

## Agree together first (today)
1. **Problem names:** disease names in `ml/README.md`, pest names under Database design in `ARCHITECTURE.md`.
2. **Messages between screens and backend** (proposal):

| Request | Sends | Gets back |
|---|---|---|
| `POST /api/diagnose` | photo, crop | up to 3 problems with confidence |
| `POST /api/symptoms` | crop, text | up to 3 problems |
| `POST /api/recommend` | problem_id, tank litres, days to harvest, water within 16 m (yes / no / not sure) | allowed and hidden treatments with reasons, amount per tank, waiting times, FAREI page, advice |
| `GET /api/check-product?q=` | product or ingredient name | Banned, Phasing out, Restricted, Recommended or Unknown |

3. A name for each role below, and for the data checker.
4. **Team name and team leader** (needed for the slide file name and email subject).
5. **Track and SDGs** (proposed: Food security and sustainable agriculture; SDG 2 *Zero hunger*, supported by SDG 12 *Responsible consumption and production*).

## Roles

### 1. Photo AI, data checking and slides — name: ______
- [x] Train the model in Colab; record the accuracy table
- [ ] Test on fresh photos, especially chilli; one example photo per problem with credit (not FAREI's)
- [x] Model in `ml/models/`
- [ ] Send `diagnose` and the model to the backend teammate
- [ ] Check every data row typed by role 2 against the PDF
- [ ] Lead the 5 slides

**Done when:** a photo sent from the app returns suggestions, and checked data is signed off.

### 2. Database and rules — name: ______
- [ ] Type data files with page numbers: problems, treatments, trade names (p.446-450)
  - Tomato p.425-437, cabbage p.165-173, chilli p.364-373
- [ ] Type the banned list (73) and phase-out list (links in `PLAN.md`); fix spelling mistakes and repeats
- [ ] Add the pests (tomato first: whitefly, leaf miner, fruit caterpillar)
- [ ] Write 1-2 plain sentences per problem (shown on screen and used by text search)
- [ ] Tables: `crops`, `problems`, `symptoms`, `treatments`, `trade_names`, `substance_status`, `residue_samples`, `residue_detections`, `scans`. Follow the typing rules under "Database design" in `ARCHITECTURE.md`
- [ ] `treatments` also needs: application method (spray, drench, bait), second product and dose for mixed pairs, second chemical for two-chemical products. For tomato late blight, type FAREI's "en cas d'attaque déclarée" rows (p.436), not the weekly prevention schedule
- [ ] Symptom search (Vector Search with the in-database model, see `ARCHITECTURE.md`)
- [ ] PL/SQL: `match_symptoms`, `allowed_treatments`, `dose_per_tank`, `check_product`

**Rules for `allowed_treatments`:** remove banned and phased-out; flag restricted; remove products whose wait before harvest is too long; biological first if water is nearby or not sure; virus gives advice and no spray; nothing left gives "Contact FAREI".

**Done when:** tomato early blight, 16 L, harvest in 3-6 days returns azoxystrobine 16 mL and hides difénoconazole (7-day wait); whitefly, 7-13 days hides acetamiprid as being phased out.

If text search isn't working by Tuesday, switch to a tap-the-problem list.

### 3. Backend (Python, FastAPI) — name: ______
- [ ] Build the four requests above; start with made-up answers and `diagnose(..., mock=True)`
- [ ] Connect to the database with `python-oracledb`; keep credentials in `.env`
- [ ] Accept a photo upload; refuse files that aren't photos or are too large
- [ ] Empty photo result or "None of these" leads to typing
- [ ] Save each scan for the dashboard (marked as demo data)

**Done when:** all four requests work against the real database.

### 4. Screens (TypeScript, phone first) — name: ______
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

### 5. Cloud, deployment and dashboard — name: ______
- [ ] Check each account's home region and remaining credit
- [ ] Always Free Autonomous AI Database and server (VM) in one account; add teammates
- [ ] Connect them (steps under Components in `ARCHITECTURE.md`)
- [x] GitHub repo with `.gitignore`
- [ ] Make the repo public before submitting
- [ ] HTTPS link, app runs as a service; deploy a test page early
- [ ] Type 3 months of Ministry residue reports into `residue_samples` and `residue_detections` (links in `PLAN.md`)
- [ ] APEX page: 2 charts and 1 table; a demo login for judges (optional chart of app reports, labelled demo data)
- [ ] README: problem, architecture, setup, usage, data sources, limits

**Done when:** judges can open the app link and the dashboard.

## Everyone
- [ ] Fill in the organisers' meal preference form (each member)
- [ ] Submission details: team name, institution, members and roles, track, title, description (200 words max), GitHub link, app link, APEX workspace
- [ ] Remove anything from the description that doesn't work (draft in `PLAN.md`, updated 28 Nov)
- [ ] 5 slides in the organisers' structure (`PLAN.md`, "5 slides"): overview; problem; solution and demo; innovation and impact; next steps
- [ ] **Email slides by Thu 3 Dec midday** (deadline 23:00, late = penalty): PPT/PPTX/PDF named `TeamName_TeamLeaderFullName`, subject `Island Innovation Challenge 2026 – Team Name – Presentation Submission`, to the three addresses in the organisers' email. Team leader sends, once
- [ ] Backup video of the working prototype
- [ ] Rehearse: 7 minutes including the 2:30 demo, then 3 minutes of questions (technical and non-technical)
- [ ] Friday 4 Dec: on campus by **08:00**

## Timeline
| Day | Goal |
|---|---|
| Sat 28 | Agree names and requests; repo, database, server; start tomato data; train model |
| Sun 29 | Tomato data checked; tables loaded; backend and screens working with made-up answers |
| Mon 30 | Tomato works end to end on the public link |
| Tue 1 | Chilli and cabbage; APEX dashboard |
| Wed 2 | Stop features; fix, README, finish slides |
| Thu 3 | **Email slides by midday** (deadline 23:00); backup video, rehearsal |
| Fri 4 | Arrive 08:00; pitch |

## If we run late, drop in this order
1. Photos for chilli and cabbage (use typed symptoms)
2. Chilli and cabbage altogether
3. Extra dashboard charts (keep at least one APEX page: it's required)

**Not building:** spray diary, whole-field amounts, bee and weather reminders, chemical-family check, French and Kreol.
