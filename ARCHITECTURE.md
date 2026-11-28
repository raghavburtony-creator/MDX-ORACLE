# Architecture: crop and pesticide app

## Context
The research plan (data sources, rules, evidence) is in `PLAN.md`; who builds what is in `TASKS.md`. This file is the **technical design and the official app flow**. Updated 28 Nov 2026. Pitch: 4 Dec 2026. Team of 5. Where `PLAN.md` differs, this file wins.

**Photo AI is core.** We trained our own model (see Photo AI). Typed symptoms cover pests and act as the backup.

## What we are building
Agreed 28 Nov 2026. Every other document follows this list.

**Prototype for 4 December**
1. Choose a crop: tomato, chilli or cabbage. A crop shows "Coming soon" only if its data isn't checked in time.
2. Show the problem: photograph a diseased leaf, or type what you see (insects, holes).
3. Confirm: pick one of up to 3 suggestions. Below 75% sure, the app warns "Not sure".
4. No spray for a virus or a healthy plant. If FAREI lists no treatment: "Contact FAREI".
5. Three taps: tank size, days to harvest, water within 16 m.
6. Safety checks: hide banned and phased-out products, and products needing a longer wait before harvest. Near water: natural products first, with a warning.
7. Result: FAREI treatment, amount per tank, waiting times, safety steps, FAREI page number. With every amount: "Spray until the leaves are evenly wet; stop before they drip" (p.35) and "For a bigger field, refill and add the same amount each time" (mix only what you need, p.29).
8. Check my product: type a product name and see whether it is banned, being phased out, restricted, recommended or unknown.
9. Officer dashboard (Oracle APEX): the Ministry's pesticide test results.

**Not building now (next steps)**
- Spray diary (a record of each spraying)
- Whole-field amounts (method in `CALCULATION.md`)
- Bee and weather reminders
- "Don't repeat the same chemical family" check
- French and Kreol

**No crop age question.** FAREI's weekly schedules for tomato late blight (p.435-436) and chilli anthracnose (p.371-372) are for prevention on healthy plants. Our farmer already sees the disease, so:
- Tomato late blight: show FAREI's "en cas d'attaque déclarée" products (disease already there, p.436). They don't depend on the week.
- Chilli anthracnose: FAREI has no rows for a disease already there and says a visible attack is hard to control (p.372, note 2). Show its hygiene steps and "Contact FAREI".

**Background (checked 26 Nov 2026):** in UK South (London), OCI Generative AI image models are dedicated-cluster only, which bills every hour ([models by region](https://docs.oracle.com/en-us/iaas/Content/generative-ai/model-endpoint-regions.htm)). This is one reason we run our own small model on our server.

## Final user flow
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

**Rules**
- AI only suggests the problem. The farmer confirms. The database chooses products and amounts.
- **No questions when there is nothing to calculate:** for a virus, a healthy plant or a problem with no FAREI treatment, go straight from confirm to the advice.
- **75%:** below it, the screen says "Not sure. Add a closer photo or describe the symptoms" and still lists the suggestions. The farmer can take or upload another photo, describe the problem, or compare the suggestions and pick one; "Not sure" leads to FAREI with no pesticide. On 69 tomato test photos, answers at 75% or more were right 24 of 30 times; below it, 12 of 39.
- **Days to harvest:** use the lower end of the range (3-6 counts as 3). Hide products whose pre-harvest wait is longer.
- **Water (yes or not sure):** biological options first, and "Leave an unsprayed strip next to the water. Don't mix or fill your sprayer near it. River reserves are 3 to 16 m on each bank." The 16 m trigger is **our cautious choice**, based on the widest river reserve ([Forestry Service](https://forestry.govmu.org/Pages/River-reserves.aspx), Forests and Reserves Act 1983; page read, Act not read). It is not a legal spraying distance, and the Code of Practice gives none.
- **No crop age question:** see "What we are building".
- **Legal filter:** banned and phased-out products are removed, and the screen says so ("Acetamiprid hidden: being phased out"). Restricted ones are flagged.

**Results with no pesticide**

| Case | App shows |
|---|---|
| Virus | Non-chemical advice (for tomato, also manage whitefly) |
| Healthy | No spray needed |
| No FAREI treatment (tomato leaf mold, Septoria, target spot) | "No FAREI treatment listed. Contact FAREI." Never another problem's spray |
| Nothing passes the legal or harvest filter | "No safe option in our data. Contact FAREI." |

**Treatments applied differently:** mixed pairs show both amounts; drench shows amount per litre and per tank; dry bait shows FAREI's instruction without a calculation; weedkillers are left out.

**Also:** "Check my product" (type a name, see Banned, Phasing out, Restricted, Recommended or Unknown) and the officer dashboard.

**Not in the prototype:** see "Not building now" at the top.

**Fallbacks:** if text search isn't working by Tuesday 1 Dec, use a tap-the-problem list. If a crop's photo results are unreliable, offer typing only for it.

## Prototype scope (what we actually build by 4 Dec)
We only need a **working prototype** that judges can open and that meets the guidelines.

| Part | Prototype version |
|---|---|
| Crops | Tomato (p.425-437), chilli (p.364-373) and cabbage (p.165-173). Build tomato end to end first, then add the other two. Screens, requests and tables work for any crop |
| Data | Tomato diseases and pests first, from the FAREI PDF, plus the banned list (73) and phase-out list |
| Diagnosis | Photo AI for leaf diseases; text search for pests and as backup |
| Questions | Tank size, days to harvest, water within 16 m |
| Result | As in Final user flow |
| Check my product | One small page |
| Officer dashboard | One APEX page: 2 charts and a table from 3 months of PRO residue reports. Optional chart of problems reported through the app, labelled demo data |
| Deployment | One Always Free database and one VM, HTTPS link, GitHub repo, README |

**Screens:** (1) crop, photo or typing, and confirm; (2) three taps; (3) result; plus Check my product.

**Database:** `crops`, `problems`, `symptoms`, `treatments`, `trade_names`, `substance_status`, `residue_samples`, `residue_detections`, `scans` (see Database design). PL/SQL: `match_symptoms`, `allowed_treatments`, `dose_per_tank`, `check_product`.

**Order:** timeline and roles are in `TASKS.md`. Feature freeze Wednesday 2 Dec.

## Overview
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
 │ Officer      │────────▶│  tables, text AI + Vector    │
 │ (browser)    │  APEX   │  Search, PL/SQL legal filter │
 └──────────────┘         │  and dose, APEX dashboard    │
                          └──────────────────────────────┘
```

**Rule built into the design:** AI only helps identify the problem. Every product, dose and waiting time comes from database rows typed from FAREI's PDF, each with its page number.

## Components
| Part | Technology | Job |
|---|---|---|
| Farmer web app | TypeScript, mobile first, served by the backend | The screens |
| Backend API | Python + FastAPI + `python-oracledb` (thin mode) | Receives requests, runs the photo AI, calls the database |
| Database | Autonomous AI Database 26ai (Serverless, Always Free) | All data and logic: tables, Vector Search, PL/SQL |
| Text AI | Oracle's in-database ONNX model `all_MiniLM_L12_v2`, loaded with `DBMS_VECTOR.LOAD_ONNX_MODEL` and called with `VECTOR_EMBEDDING` (English) | Matches typed symptoms to descriptions |
| Photo AI | `ml/diagnose.py` with `onnxruntime` | Suggests leaf problems from a photo |
| Photo storage | OCI Object Storage, private bucket (only if time allows) | Keeps uploaded photos |
| Hosting | One Compute VM (Ubuntu, Always Free), Caddy for HTTPS | Public link for judges |
| Officer dashboard | Oracle APEX in the same database | Residue results |
| Code | GitHub repo | Required for submission |

TypeScript screens and a Python backend are expected; confirm with whoever builds them.

### Requests between screens and backend (proposal)

| Request | Sends | Gets back |
|---|---|---|
| `POST /api/diagnose` | photo, crop | up to 3 problems with confidence |
| `POST /api/symptoms` | crop, text | up to 3 problems |
| `POST /api/recommend` | problem_id, tank litres, days to harvest, water within 16 m | allowed and hidden treatments with reasons, amount per tank, waiting times, FAREI page, advice |
| `GET /api/check-product?q=` | product or ingredient name | status |

### Connecting the parts on Oracle Cloud (not yet tried)
1. Create an Always Free Autonomous AI Database; run the `/db` scripts in Database Actions.
2. Create an Always Free Ubuntu VM; open ports 80 and 443 in the network security rules and in the VM's firewall.
3. Add the VM's IP to the database access list and allow TLS without a wallet; copy the connection string.
4. On the VM, put `DB_USER`, `DB_PASSWORD` and `DB_DSN` in `.env`; connect with `oracledb.connect(user=..., password=..., dsn=...)`.
5. Copy the code and `ml/models`, run the backend as a service, put Caddy in front (needs a domain name).
6. Build the dashboard in APEX, opened from the database page.

## Photo AI
Our own model: **MobileNetV3-Large**, transfer learning from ImageNet, 16 classes for tomato, chilli and cabbage, trained in Google Colab on 28 Nov 2026 with `ml/train.py`, exported to ONNX (`ml/models/`, about 17 MB). Details, problem names, data credits and limits are in `ml/README.md`.

```
diagnose(photo_bytes, crop) -> [{"problem_id": ..., "confidence": 0..1}]   # up to 3; [] if no model
```

| Test (laptop, 69 PlantDoc tomato photos not trained on) | Result |
|---|---|
| Right first time | 36 (52%) |
| Right in the top 3 | 56 (81%) |

Weak on mosaic virus, bacterial spot and healthy leaves. Chilli scored 99-100% only on photos from its training collection, so don't quote it as real-world accuracy. Cabbage test sets are very small. No insects, spider mites or target spot: those use typed symptoms.

The ready-made model wellCh4n is only a fallback when `ml/models` is missing; it scored 26 of 69 first time. Replacing our model means replacing the files in `ml/models`; keep a backup.

## Database design

All tables carry `source` and `source_page` where data comes from a document. `problems.problem_id` is **text** and must match the photo AI's names.

| Table | Key columns | Filled from |
|---|---|---|
| `crops` | crop_id, name_en, name_fr, farei_page | FAREI PDF |
| `problems` | problem_id, crop_id, name_en, name_fr, kind (insect, mite, mollusc, fungus, bacteria, virus, physiological, healthy), sprayable (Y/N), non_chem_advice, risk_start_week, risk_end_week | FAREI crop chapters |
| `symptoms` | symptom_id, problem_id, description_en, description_fr, embedding VECTOR | Written by the team from FAREI p.451-473, embedded once |
| `treatments` | treatment_id, problem_id, product_name, active_ingredient, active_ingredient_2, formulation, product_type (biological, chemical), organic_certified, dose_value, dose_unit (g/L or mL/L), application_method (SPRAY, DRENCH, BAIT), partner_name, partner_dose_value, partner_dose_unit, instruction_text, interval_min_days, interval_max_days, reentry_hours, phi_days, chemical_family, notes (e.g. "not above 28 °C"), source_page | FAREI tables (about 30-60 rows) |
| `trade_names` | trade_name, active_ingredient, chemical_family | FAREI p.446-450 |
| `substance_status` | active_ingredient, status (BANNED, PHASE_OUT, RESTRICTED), list_name, list_date | Banned list (73), phase-out list (about 25), MCAF restricted |
| `residue_samples` | sample_id, report_month, sample_source (farm, auction, wholesale, supermarket, retailer, import), crop, locality | PRO monthly reports, typed by hand: one row per sample, including samples with nothing found |
| `residue_detections` | sample_id, pesticide, amount_mgkg, mrl_mgkg, above_limit (Y/N), not_recommended (Y/N) | Same reports: one row per pesticide found |
| `scans` | scan_id, created_at, crop_id, photo_object_name, chosen_problem_id, model_name, photo_guess, photo_confidence, water_nearby, demo_flag (no district question in the prototype) | App |

**Rules for typing the data**
- **Chemical names in English**, spelled as on the legal lists (e.g. Acetamiprid, not Acétamipride), so the legal check can match them.
- **Two chemicals in one product** (e.g. cymoxanil + mancozeb, p.436): fill `active_ingredient` and `active_ingredient_2`.
- **`product_name`:** needed when different products share an ingredient but have different doses (Dipel 2.0 g, Biocure 1.0 g, p.429).
- **Dose, re-entry hours and harvest wait** are required, except for baits, because FAREI gives none for slug and ant baits (p.169, p.369-370). Put the bait instruction in `instruction_text`. An empty waiting time never means zero.
- **Intervals** such as "7-14 days" (p.434) go in `interval_min_days` and `interval_max_days`. For "Alterner" (alternate two products), say so in `notes`.
- **Residue flags:** copy "above the limit" and "not recommended" from the report; don't work them out from the numbers.
- **One brand name can belong to two products** ("Match", p.446 and p.447): `check_product` shows every match.
- **`model_name`:** which photo model answered, because the model may be replaced.

**PL/SQL package `advice_pkg`**
- `match_symptoms(crop_id, text)` returns the top 3 problems using `VECTOR_DISTANCE` within the crop.
- `allowed_treatments(problem_id, days_to_harvest, water_nearby)`:
  - checks `active_ingredient` and `active_ingredient_2` against `substance_status`
  - removes rows where either is BANNED or PHASE_OUT, flags RESTRICTED
  - removes rows where `phi_days` > days to harvest
  - puts biological first if water is nearby or not sure
- `dose_per_tank(treatment_id, tank_litres)` returns dose_value × tank_litres with its unit.
- `check_product(text)` searches trade names and ingredients and returns the status.

Logic sits in the database so the backend stays thin, the APEX app can reuse it, and judges see Oracle doing the real work.

### Pest problem names (add to `problems`; they use typed symptoms)
- Tomato (p.429-433): `tomato_cutworm`, `tomato_leaf_miner`, `tomato_aphid`, `tomato_whitefly`, `tomato_thrips`, `tomato_mealybug`, `tomato_fruit_caterpillar`, `tomato_spider_mites`
- Cabbage (p.168-170): `cabbage_cutworm`, `cabbage_stem_miner`, `cabbage_leaf_miner`, `cabbage_leaf_caterpillar`, `cabbage_slugs_snails`
- Chilli (p.367-370): `chilli_fire_ant`, `chilli_leaf_miner`, `chilli_mites`, `chilli_thrips`, `chilli_aphid`

The 16 photo AI names are in `ml/README.md`. Acetamiprid and lufénuron stay in the table so the app can show them as hidden.

## Farmer screens
1. Choose crop; "Spots on leaves" (photo or typing) or "Insects or holes" (typing); confirm with example photos and descriptions. Photo hint: one leaf, close up, plain background.
2. Three taps: tank size, days to harvest, water within 16 m.
3. Result: treatment cards, hidden products with the reason, amount per tank, "spray until evenly wet, not dripping" and "refill and add the same amount for a bigger field", waiting times, safety steps (p.29-31), source page, and "Source: FAREI Guide Agricole 2019. Check with FAREI before use. The product label overrides the app."
4. Check my product.

Emergency numbers (SAMU 114 or 999: confirm before the demo) and the PRO contact appear on the result screen. English only.

Example photos must be our own or openly licensed with credit, never FAREI's.

## Officer dashboard (APEX)
- Samples above the legal limit, or with a pesticide not recommended for the crop, by month
- Most-found pesticides and their crops
- Results by village (a table, no map). Don't compare villages: the number tested may differ
- Optional: problems reported through the app, labelled demo data. This shows what users ask about, not what farmers spray

## Accounts and budget

**Accounts can't be linked**, and credits can't be combined or moved: each resource is paid from the account it runs in. So we avoid needing credit at all:

**What happens when credit runs out:** no card is on file, so nothing is charged. Paid resources stop (and may later be deleted); Always Free resources keep running. Never upgrade an account to Pay As You Go.

**Run the core app on Always Free resources**, so the demo keeps working even if credit runs out:
- Autonomous AI Database, Always Free (APEX and Vector Search included; check 26ai is offered at creation)
- Compute VM: Ampere A1 Always Free (up to 2 OCPUs, 12 GB) or the AMD micro VM if Ampere is out of capacity ([Oracle's limits](https://docs.oracle.com/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm), checked 28 Nov)
- Object Storage within the free allowance
- In-database ONNX embedding model (free) instead of Cohere Embed
The prototype needs no paid service.

Always Free limits: the database stops after 7 days without use (restart it in the console; open the app the day before the pitch). Ampere capacity in London is sometimes full, so retry or use the micro VM.

**Working together:** the main account's owner adds the other 4 teammates as users in that account (Identity, then Users and groups), in a group with rights to the project compartment. Everyone works on the same database and VM; the other accounts are backups.

**Moving to another account** (credit runs out, or the account has a problem). Code is in GitHub, so nothing is lost:
1. New account: create Always Free database, VM and bucket (same names).
2. Run `/db` scripts, then load `/data` CSVs.
3. Import the APEX app from `/apex`.
4. Export `scans` from the old database as CSV and load them (or skip if they're demo data).
5. Run `/deploy` setup on the new VM and update `.env`.
6. Point the domain name to the new VM's IP.
About 1-2 hours. Do one practice move before 2 Dec.

| Account | Region | Holds |
|---|---|---|
| **Main** (one London account) | London | Production database, VM, bucket, APEX. This is the demo |
| **Backup** (a second London account) | London | Copy of the deployment, rebuilt from GitHub scripts, in case the main account has a problem on 4 Dec |
| Others | Any | Each teammate's own Always Free database for testing SQL |

**Day-one checks for every account:** home region (Profile, then Tenancy), credit left and end date (Billing & Cost Management). Turn on a budget alert in each account (e.g. at $100).

**Don't create** a dedicated AI cluster: it bills every hour and is likely beyond one account's $300.

## Security and privacy

- Database and OCI credentials only in a `.env` file on the VM and on teammates' laptops. `.env` is in `.gitignore`.
- The backend uses a database user with limited rights. APEX uses its own workspace user.
- The Object Storage bucket is private. The backend reads and writes photos with an instance principal (no keys on the VM).
- No personal data collected.
- The database access list allows only the VM's IP and the team's IPs.

## Repository layout

```
/README.md        problem, architecture, setup, data sources, limits
/PLAN.md          research plan
/db/              01_tables.sql, 02_advice_pkg.sql, 03_seed_*.sql, 04_embeddings.sql
/data/            treatments.csv, problems.csv, symptoms.csv, substance_status.csv, residue_samples.csv, residue_detections.csv (with source pages)
/backend/         app (API routes, database access, calls ml/diagnose.py), requirements file
/frontend/        TypeScript screens, example photos (our own or openly licensed)
/apex/            exported APEX app
/deploy/          Caddyfile, service file, setup script
/tests/           dose and legal-check test cases worked by hand from the PDF
/ml/              diagnose.py, train.py, Colab notebook, tests, models/ (committed, about 17 MB)
/TASKS.md         roles and timeline
/CALCULATION.md   spray amounts
/CLAUDE.md        key facts
```

## Build order
See the roles, checklists and timeline in `TASKS.md`.

## Verification
- **Dose tests:** cases worked by hand from FAREI pages; `dose_per_tank` must match exactly (1.0 mL/L × 16 L = 16 mL; 0.2 g/L × 16 L = 3.2 g).
- **Legal tests:** acetamiprid and lufénuron never appear as recommended; lindane shows Banned; paraquat shows Restricted; an unknown name shows Unknown.
- **Rule tests:** tomato early blight with 3-6 days shows azoxystrobine and hides difénoconazole; whitefly with 7-13 days hides acetamiprid for being phased out; water nearby puts biological first; a virus gives no product.
- **Symptom matching:** 20 farmer-style sentences give the right problem in the top 3 at least 16 times.
- **Photo AI:** `python -m pytest ml/tests` and `python ml/score_photos.py ml/data/tomato_test`.
- **End to end:** on a phone using mobile data, complete a scan and see the dashboard.
- **Cost:** check the OCI cost dashboard daily.
