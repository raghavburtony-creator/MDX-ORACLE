# Database scripts and call contract

Creates the app's tables in `cropdb`, loads the data and holds the rules (`advice_pkg`). How `cropdb` was set up: [SETUP.md](SETUP.md). Table design: [database.md (A6)](../docs/architecture/database.md#a6-database-design). Rules: [advice-rules.md (A7)](../docs/architecture/advice-rules.md#a7-plsql-package-advice_pkg).

## Warnings

- **`01_tables.sql` deletes all table data** if run again. Never re-run it on `cropdb`.
- **Every run of `03_seed_tomato.sql` empties the symptom search.** Run `04_embeddings.sql` straight after it, or `match_symptoms` raises error -20007.
- **The loader handles tomato only.** `make_seed.py` deletes only tomato treatments and symptoms before inserting every row in the CSVs, so chilli or cabbage rows would be duplicated on a second run. Some tests and the output file name are tomato-only too.
- `trade_names` and `substance_status` are **emptied and refilled** on every load. Rows typed straight into Oracle would be lost.
- Never write a password in a file in this repo.

## Run order

In the Oracle website, open `cropdb` → **Database actions** → **SQL**. Paste a whole script and press **Run script** (F5), not the single-statement button. Script Output keeps earlier results until you clear it.

| Step | Script | Signed in as | When |
|---|---|---|---|
| 1 | `00_app_user.sql` | `ADMIN` | Once per database. Replace `<password>` in the worksheet first |
| 2 | `01_tables.sql` | `CROPAPP` | To create the tables. **Running it again deletes all their rows** |
| 3 | `check_tables.sql` | `CROPAPP` | After step 2. Every line should say PASS (13) |
| 3a | `05_partner_ingredient.sql` | `CROPAPP` | Only for a database whose tables were made before `partner_active_ingredient` existed: adds that column, before step 4. Skip on a new database |
| 4 | `03_seed_tomato.sql` | `CROPAPP` | Loads tomato data and legal lists. Safe to run again. All or nothing |
| 5 | `check_seed.sql` | `CROPAPP` | After step 4. Every line should say PASS (11) |
| 6 | `02_advice_pkg.sql` | `CROPAPP` | Safety rules, amount per tank, product check, symptom search. The last query should show no rows. Run again after step 2 |
| 7 | `check_advice.sql` | `CROPAPP` | After steps 4 and 6. Every line should say PASS (46). Its test rows are rolled back |
| 8 | `00b_model_grants.sql` | `ADMIN` | Once per database. Then sign `CROPAPP` out and in again |
| 9 | `04_embeddings.sql` | `CROPAPP` | Loads the text model (about 133 MB, first run only) and fills the embeddings. **Run again after every step 4** |
| 10 | `check_symptoms.sql` | `CROPAPP` | After steps 6 and 9. The first lines should say PASS; then 20 test sentences, target 16 in the top 3 |

On our `cropdb` (29 November): 13 of 13, 11 of 11, 46 of 46, and 18 of 20 in step 10. Passing checks mean the data loaded and the rules work, **not** that every typed value is correct.

`04_embeddings.sql` downloads the model from an Oracle Object Storage link written in the script. If that link stops working on a new database, Oracle's page [Import Pretrained Models in ONNX Format](https://docs.oracle.com/en/database/oracle/oracle-database/26/vecse/import-pretrained-models-onnx-format-vector-generation-database.html) links the same model as a `.zip` (unzip it and change the script to match; not tried by us).

## Changing the tomato data

1. Edit the CSV file in [data/](../data/README.md).
2. `python db/make_seed.py` (writes `03_seed_tomato.sql`; never edit that file by hand).
3. `python -m pytest db/tests`
4. Run steps 4 **and 9** in Oracle, then steps 5, 7 and 10. If row counts change, update `check_seed.sql` first.

## Call contract for the backend

The backend connects as `cropapp` ([D-26](../docs/decisions/accounts.md#d-26-the-backend-connects-as-cropapp-database-access-is-limited-to-the-server)). The functions return table rows, not JSON ([Q-02](../docs/decisions/stack.md#q-02-suggested-tools-for-the-build)). Read from the code in `02_advice_pkg.sql`; called from `backend/db.py` with exactly these queries (only the signatures and columns are relied on).

```sql
SELECT * FROM TABLE(advice_pkg.allowed_treatments(:problem_id, :days, :water, :litres)) ORDER BY sort_order;
SELECT * FROM TABLE(advice_pkg.check_product(:typed));
SELECT * FROM TABLE(advice_pkg.match_symptoms(:crop_id, :typed)) ORDER BY match_rank;
```

Always keep the `ORDER BY`.

### `allowed_treatments`

| Parameter | Accepted values |
|---|---|
| `problem_id` | A `problems.problem_id`, e.g. `tomato_early_blight` |
| `days` | Days to harvest, 0 or more. Send the lower end of the farmer's choice: 0, 1, 3, 7 or 14 ([D-14](../docs/decisions/rules.md#d-14-days-to-harvest-use-the-lower-end-14-counts-as-14)) |
| `water` | `yes`, `no` or `not_sure` (lower case) |
| `litres` | Optional tank size, more than 0. The database accepts any positive number: the app must enforce "whole number from 1 to 50" for "Other" ([Q-06](../docs/decisions/rules.md#q-06-what-other-tank-size-accepts)) |

**Every** treatment of the problem comes back: shown rows first, then hidden ones. Within each group, if water is `yes` or `not_sure`, biological rows come before chemical ones; otherwise the order is the one the rows were typed in.

| Column | Meaning |
|---|---|
| `sort_order` | 1, 2, 3 … ([Q-04](../docs/decisions/rules.md#q-04-how-the-best-product-is-chosen)) |
| `treatment_id` | Id of the row. It changes when the data is reloaded |
| `product_name`, `active_ingredient`, `active_ingredient_2`, `formulation` | `product_name` and the second ingredient can be empty |
| `product_type` | `biological` or `chemical` |
| `organic_certified` | `Y`, `N` or empty |
| `application_method` | `SPRAY`, `DRENCH` or `BAIT` |
| `dose_value`, `dose_unit` | Per litre of water; unit `g/L` or `mL/L`. Can be empty for a bait |
| `partner_name`, `partner_dose_value`, `partner_dose_unit` | A second product mixed in. Empty if none |
| `instruction_text` | FAREI's instruction (required for baits) |
| `interval_min_days`, `interval_max_days` | "Repeat every N-M days" ([Q-11](../docs/decisions/rules.md#q-11-spray-intervals-and-alterner)) |
| `reentry_hours`, `phi_days` | Hours before people go back in; days to wait before harvest |
| `chemical_family`, `notes`, `source_page` | **Show `notes`** (e.g. two products used taking turns). `source_page` is the printed FAREI page |
| `legal_status` | `BANNED`, `PHASE_OUT`, `RESTRICTED` or empty: the worst of the two active ingredients and the partner's ingredient (see "How names are matched"). A row can be hidden or flagged **only because of its partner**: the columns don't say which ingredient it was, so don't tell the farmer it was `active_ingredient` |
| `hide_reason` | Empty = show. Otherwise, first that applies: `BANNED`, `PHASE_OUT`, `HARVEST_WAIT` (`phi_days` greater than `days`) |
| `restricted_flag` | `Y` or `N`. Being restricted never hides a row; show it with the warning ([Q-09](../docs/decisions/rules.md#q-09-what-the-restricted-warning-says)) |
| `amount_per_tank`, `amount_unit` | Dose × litres; unit `g` or `mL`. Empty if hidden, bait or no tank size. Not rounded: show up to 2 decimals |
| `partner_amount_per_tank`, `partner_amount_unit` | The same for the partner product. Show both amounts |

- No rows: the problem has no treatment in the data (virus, healthy, leaf mould, Septoria, target spot).
- Rows but all hidden: "No safe option in our data. Contact FAREI." With 0 days, see [Q-05](../docs/decisions/rules.md#q-05-what-0-days-to-harvest-shows).
- Say **"being phased out"** for `PHASE_OUT`, never "banned".

### How names are matched

A treatment's chemical matches a legal list when the two names have the same letters and digits: capitals, accents, spaces and punctuation are ignored (`advice_pkg.norm_name`; the backend doesn't need to call it). It does **not** catch:

- another spelling, such as the French "Acétamipride" with its extra e (`python -m pytest db/tests` flags close names, and names that contain a listed one, in the typed data);
- list entries that name a group: "Arsenic and compounds", "Mercury compounds", "Thallium and compounds" and "Choline, potassium and sodium salts of maleic hydrazide ...". A single compound or salt doesn't match them;
- one part of a longer list name: "HCH" alone doesn't match "Hexachlorocyclohexane (HCH)" (the same for EDB, DBCP and TEPP). No loaded treatment uses these;
- a partner product whose ingredient is empty (Complement Super: FAREI doesn't name it). Empty does not mean safe.

### `check_product`

Takes a typed brand, product or chemical name (first 200 characters). The typed words must appear as whole words in a stored name; capitals, accents and punctuation don't matter. Partner product names and partner ingredients are not searched.

| Column | Meaning |
|---|---|
| `matched_name` | The stored name that matched (or the typed text when nothing matched) |
| `match_type` | `ingredient`, `trade name`, `product name`, or empty when nothing matched |
| `active_ingredient` | Empty when nothing matched |
| `status` | `BANNED`, `PHASE_OUT`, `RESTRICTED`, `RECOMMENDED` or `UNKNOWN` |
| `list_name` | The legal list, for the first three statuses |

- One row per name and chemical; spellings that differ only in capitals, accents, spaces or punctuation share a row. Show every row.
- Rows on a legal list come first (banned, then phase-out, then restricted). `RECOMMENDED` and `UNKNOWN` rows follow **in name order**. To show one overall status, apply [D-17](../docs/decisions/rules.md#d-17-check-my-product-the-legal-status-wins): Banned > Phasing out > Restricted > Recommended > Unknown.
- Nothing matched: one row with status `UNKNOWN`. Fewer than 3 characters: no rows.
- `RECOMMENDED` only means the chemical is in the loaded treatments (tomato). `UNKNOWN` does not mean safe.
- No restricted list is loaded yet, so nothing real is `RESTRICTED` (paraquat shows `UNKNOWN`).

### `match_symptoms`

Takes a `crop_id` and the typed text in English (first 500 characters). Returns up to 3 problems.

| Column | Meaning |
|---|---|
| `match_rank` | 1 is the closest |
| `problem_id`, `name_en`, `kind` | The problem |
| `best_sentence` | The stored description that matched. Show it |
| `distance` | Cosine distance: smaller is closer. No "not sure" cut-off |

It suggests something even for unrelated text, so always offer "None of these". Fewer than 3 letters: no rows. On error -20007, show the tap-the-problem list.

### `dose_per_tank` and `dose_unit_per_tank`

`advice_pkg.dose_per_tank(treatment_id, litres)` returns dose × litres; `advice_pkg.dose_unit_per_tank(treatment_id)` returns `g` or `mL`. Both give empty for a bait. They only calculate: they do **not** check the legal lists or the harvest wait. The app can use the amounts from `allowed_treatments` instead.

### Errors

| Error | Meaning |
|---|---|
| -20001 | Unknown problem |
| -20002 | Days to harvest missing or below 0 |
| -20003 | Water answer missing or not `yes`, `no`, `not_sure` |
| -20004 | Tank size 0 or less (`dose_per_tank` also refuses a missing size) |
| -20005 | Unknown treatment |
| -20006 | Unknown crop |
| -20007 | Symptom search not set up (model missing, or no embeddings for the crop) |

`04_embeddings.sql` has one more, -20008: the model does not give 384 numbers.

### Saving a scan (`scans` table)

- `scan_id` and `created_at` fill themselves.
- Set `demo_flag = 'Y'` yourself: there is no default ([Q-08](../docs/decisions/rules.md#q-08-when-a-scan-is-saved)).
- `crop_id` must exist in `crops` (only `tomato` is loaded). `chosen_problem_id` and `photo_guess` are not checked against `problems`.
- `water_nearby` takes any text up to 10 characters: use `yes`, `no`, `not_sure`.

### Live smoke test

`backend/tests/test_live_db.py` checks that the backend really talks to `cropdb`: the TLS connection, the three queries above, the routes that use them and the errors -20001, -20006 and -20007. It only reads.

1. Copy `env.example` to `.env` at the repo root and set `DB_USER`, `DB_PASSWORD` and `DB_DSN`. Never commit `.env`. The database access list must allow your IP ([D-26](../docs/decisions/accounts.md#d-26-the-backend-connects-as-cropapp-database-access-is-limited-to-the-server)).
2. Load the data first (steps 4, 6 and 9 of the run order). From the repo root, with Python 3.12 and `pip install -r backend/requirements.txt`, run:

   ```sh
   python -m pytest backend/tests/test_live_db.py -v --tb=short
   ```

- Without `DB_DSN` (in `.env` or the environment) the module is **skipped**, so CI stays green. With `.env` filled in, `python -m pytest backend/tests` runs it too.
- Before pasting the output into a PR, remove any connection string, host name, IP or password. Keep `--tb=short`: the long traceback can print the settings.
- -20007 is raised on purpose by a small block in the database, because a real one needs the embeddings removed.
- The paraquat case expects `UNKNOWN`; change it when the restricted list is loaded (#18).

## Symptom search results (29 Nov, tomato)

Right problem in the top 3 for **18 of 20** test sentences, first for 11. The test sentences were written after reading the stored descriptions, so real farmers may do worse.
- Missed: "lots of little white bugs hiding below the leaves and the leaves feel sticky" (whitefly) and "lots of small grey spots with a dark border and little black points on the lower leaves" (Septoria leaf spot).
- There is no "not sure" cut-off: right and wrong first answers have overlapping distances (a wrong one scored 0.21, a right one 0.50).

## Signing in as CROPAPP

Sign out of Database Actions, then sign in with user name `cropapp` and the password chosen in step 1. If the page still signs in as `ADMIN`, open the Database Actions link in a private window and change `/admin/` in the address to `/cropapp/`.

## Not done yet

Chilli and cabbage data, the restricted list, residue results and the APEX dashboard.
