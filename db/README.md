# Database scripts and call contract

Creates the app's tables in `cropdb`, loads the data and holds the rules (`advice_pkg`). How `cropdb` was set up: [SETUP.md](SETUP.md). Table design: [database.md (A6)](../docs/architecture/database.md#a6-database-design). Rules: [advice-rules.md (A7)](../docs/architecture/advice-rules.md#a7-plsql-package-advice_pkg).

## Warnings

- **`01_tables.sql` deletes all table data** if run again. Never re-run it on `cropdb`.
- **Every run of `03_seed_tomato.sql` empties the symptom search.** Run `04_embeddings.sql` straight after it, or `match_symptoms` raises error -20007.
- **The loader handles tomato only**, the prototype's one crop ([D-40](../docs/decisions/scope.md#d-40-the-prototype-supports-tomato-only)). `make_seed.py` deletes only tomato treatments and symptoms before inserting every row in the CSVs, so another crop's rows would be duplicated on a second run. Some tests and the output file name are tomato-only too.
- `trade_names` and `substance_status` are **emptied and refilled** on every load. Rows typed straight into Oracle would be lost.
- **Verification comes from the CSVs.** A row is `VERIFIED` only if a person checked it ([data/README.md](../data/README.md#source-and-verification-columns)); marking it in Oracle is lost at the next load.
- Never write a password in a file in this repo.
- **Model-download grants are temporary.** After `04_embeddings.sql` succeeds, run `00c_revoke_model_grants.sql` as `ADMIN`; do not leave `DB_DEVELOPER_ROLE`, `DBMS_CLOUD` or `DATA_PUMP_DIR` access on the backend account.

## Run order

In the Oracle website, open `cropdb` → **Database actions** → **SQL**. Paste a whole script and press **Run script** (F5), not the single-statement button. Script Output keeps earlier results until you clear it.

| Step | Script | Signed in as | When |
|---|---|---|---|
| 1 | `00_app_user.sql` | `ADMIN` | Once per database. Replace `<password>` in the worksheet first |
| 2 | `01_tables.sql` | `CROPAPP` | To create the tables. **Running it again deletes all their rows** |
| 3a | `05_partner_ingredient.sql` | `CROPAPP` | Only for a database whose tables were made before `partner_active_ingredient` existed: adds that column, before step 4. Skip on a new database |
| 3b | `07_provenance.sql` | `CROPAPP` | Only for a database whose tables were made before the `sources` table existed (#58): adds it and the verification columns, before step 4. Safe to run again. Skip on a new database |
| 3c | `07_farm.sql` | Historical only | Retired by D-45. Do not run for new installations.
| 3d | `08_reports.sql` | `CROPAPP` | After the core tables and #58 provenance upgrade: creates farmer reports, review history and `review_pkg` (#65). Safe to run again. Then run `check_reports.sql` |
| 3e | `09_my_reports.sql` | `CROPAPP` | After step 3d: adds `farmer_reports.client_submission_id` (safe retry) and `report_replies` (#78). Safe to run again. Then run `check_my_reports.sql`: expect 5 PASS lines. [Run on `cropdb` on 1 December 2026](#farmer-reports-65) |
| 3f | `15_env.sql` | `CROPAPP` | Additive Open-Meteo environmental observation cache (#70); safe to rerun. Then run `check_env.sql`: expect 5 PASS lines |
| 3g | `16_farmer_notices.sql` | `CROPAPP` | Additive source-backed notices (#168); safe to rerun after `07_provenance.sql`. No records are seeded. |
| 4 | `03_seed_tomato.sql` | `CROPAPP` | Loads the sources, tomato data and legal lists. Safe to run again. All or nothing |
| 4a | `10_scans_fk.sql` | `CROPAPP` | Existing databases only: after step 4, prints any scan rows that would violate the new rules, then adds the two problem foreign keys and water check. Safe to run again. Skip on a new database built from the updated `01_tables.sql` |
| 5 | `check_tables.sql` | `CROPAPP` | After steps 2 and 4 (and 4a on an existing database). Every line should say PASS (24) |
| 6 | `check_seed.sql` | `CROPAPP` | After step 4. Every line should say PASS (12) |
| 7 | `02_advice_pkg.sql` | `CROPAPP` | Safety rules, amount per tank, product check, symptom search. The last query should show no rows. Run again after step 2 |
| 8 | `check_advice.sql` | `CROPAPP` | After steps 4 and 7. Every line should say PASS (47), including paraquat = RESTRICTED and lindane = BANNED. Its test rows are rolled back |
| 9 | `00b_model_grants.sql` | `ADMIN` | Temporary: only when the model must be downloaded/loaded. Then sign `CROPAPP` out and in again |
| 10 | `04_embeddings.sql` | `CROPAPP` | Loads the text model (about 133 MB, first run only) and fills the embeddings. **Run again after every step 4** |
| 10a | `00c_revoke_model_grants.sql` | `ADMIN` | Immediately after step 10 succeeds. Removes the temporary elevated grants from `CROPAPP` |
| 11 | `check_symptoms.sql` | `CROPAPP` | After steps 7, 10 and 10a. The first lines should say PASS; then 20 test sentences, target 16 in the top 3 |
| 12 | `06_seed_residue.sql` | `CROPAPP` | After step 4 (the samples point at its sources). Empties and refills the two residue tables. Safe to run again. All or nothing. No embeddings needed |
| 13 | `check_residue.sql` | `CROPAPP` | After steps 7 and 12. Every PASS/FAIL line should say PASS (9); the list at the end is information |
| 13a | `check_provenance.sql` | `CROPAPP` | After steps 7 and 12. Every line should say PASS (19), including paraquat's MCAF source and UNVERIFIED status. Its test row is rolled back |
| 14 | `check_rebuild.sql` | `CROPAPP` | Last (it counts the data loaded by steps 4 and 12). Row counts only, nothing is changed. Every PASS/FAIL line should say PASS (9); `scans` is information |

On our `cropdb` (30 November, after the [#18 reload](#reload-of-both-databases-30-november-2026-18)): 12 of 12 in step 6, 47 of 47 in step 8, 18 of 20 in step 11, 19 of 19 in step 13a and 9 of 9 in step 14. The previous 18-line `check_tables.sql` run (before #35) was last recorded after the [#58 upgrade](#upgrade-of-cropdb-30-november-2026-58); after applying `10_scans_fk.sql`, re-run step 5 and record its 24 checks. Step 13's residue check (9 of 9) was also not repeated. Passing checks mean the data loaded and the rules work, **not** that every typed value is correct.

## Farmer reports (#65)

Run `08_reports.sql` as `CROPAPP` after the core tables and the #58 provenance upgrade. It creates the report and review tables plus `review_pkg`; it does not create an OCI bucket or store photos in Oracle. Run `check_reports.sql` and expect 2 PASS lines. Production photo storage requires a separately provisioned private OCI Object Storage bucket and the VM instance principal; no bucket is created by this migration.

Run on `cropdb` as `CROPAPP` in Database Actions on 1 December 2026, finishing about 07:40 Mauritius time (#78). Before the run, none of the three report tables existed, and neither did `farms`: `07_farm.sql` had not been run there, and `08_reports.sql` does not use it.

| Script | Result |
|---|---|
| `08_reports.sql` | 2 tables, 3 indexes and `review_pkg` (specification and body) created, no error |
| `check_reports.sql` | 2 of 2 PASS |
| `09_my_reports.sql` | Column added, `report_replies` and 2 indexes created, no error |
| `check_my_reports.sql` | 4 of 4 PASS on 1 Dec (before the no-key case); the script now expects 5 PASS, rerun it on `cropdb` |
| Two reports without a key from one farmer (typed in the worksheet, rolled back) | Both accepted; stored time zone offset `+00:00` |
| Rows afterwards in `farmer_reports`, `report_reviews`, `report_replies` | 0, 0, 0 |

## Read-only dashboard account (#67)

`ANALYTICS_RO` is the schema the public APEX residue page runs as ([D-39](../docs/decisions/rules.md#d-39-the-one-page-residue-dashboard-is-public)). It can read the three Ministry `v_apex_*` views and holds nothing else. Run after `06_seed_residue.sql`, in this order:

| Script | Signed in as | Expected |
|---|---|---|
| `12_roles.sql` | `ADMIN` | Once per database. Replace `<password>` in the worksheet only, then select the whole script. The user and three synonyms are created |
| [`00_dashboard_views.sql`](../apex/00_dashboard_views.sql) | `CROPAPP` | Creates the views |
| [`check_dashboard_views.sql`](../apex/check_dashboard_views.sql) | `CROPAPP` | Every query shows no rows |
| `12b_roles_grants.sql` | `CROPAPP` | Three grants succeed |
| `check_roles.sql` | `ADMIN` | Every line says PASS (7) |

The rest of #67 (officer roles and tokens) is not built here.

### Run on both databases (1 December 2026, #67)

Run in Database Actions, about 02:00 to 02:50 Mauritius time, on `cropdbscratch` first and then on `cropdb`.

| Check | `cropdbscratch` | `cropdb` |
|---|---|---|
| `12_roles.sql` | User and 3 synonyms. The first run created only the user, so the 3 synonym statements were then run on their own | User and 3 synonyms |
| `00_dashboard_views.sql` | 4 views created | 4 views created |
| `check_dashboard_views.sql` | 4 queries, no rows | 4 queries, no rows |
| `v_apex_residue_monthly`, as samples / nothing found / above limit / not recommended: Oct 2025 29/21/1/4, May 2026 34/16/1/14, Jun 2026 44/15/6/20 | Matched | Matched |
| `12b_roles_grants.sql` | 3 grants | 3 grants |
| `check_roles.sql` | 7 of 7 PASS | 7 of 7 PASS |
| Grants on `CROPAPP` objects to `PUBLIC` (`dba_tab_privs`, as `ADMIN`) | None | None |

**APEX test, on `cropdbscratch` only** (APEX 26.1.6). In Administration Services, **Create Workspace** used the existing database user `ANALYTICS_RO` and a separate user name for the workspace administrator. The form showed no privilege option (**Advanced** holds only the workspace ID).

- `check_roles.sql` run again afterwards: 7 of 7 PASS.
- Afterwards a database user with the administrator's name existed, with no direct system privilege, role or object grant.
- Signing in as the workspace administrator worked. In **SQL Commands**, with schema `ANALYTICS_RO`, `v_apex_residue_monthly` returned the 3 expected rows, and `SELECT COUNT(*) FROM cropapp.residue_samples` failed with ORA-00942.
- The workspace and the administrator's database user are still on `cropdbscratch`. No script creates them.

**Not tested:** a public APEX app page, and #67's test case 1 (`DELETE` refused). No APEX workspace was created on `cropdb`.

## Upgrading a database made before #58

For `cropdb`, or any database that holds data without the `sources` table. Nothing is deleted by `07`, but step 4 empties and refills the tomato, trade name and legal tables, and step 11 the residue tables.

1. Run steps **3b, 4, 6, 8, 9 and 9a** in that order, then the checks: steps 3, 5, 7, 10, 12, 12a and 13.
2. The symptom search is down between steps 4 and 9.
3. After the model has been loaded, keep the grants removed. If a later rebuild must download the model again, re-run step 8 as `ADMIN`, sign `CROPAPP` out and in, run step 9, then immediately run step 9a again. If the model is already registered, do not re-grant `DBMS_CLOUD` just to rebuild its embeddings. The model-download recovery path is documented below.
4. To undo the new product-check rule, run the previous `02_advice_pkg.sql` again. The added columns can stay.
5. **Upgrade the database no later than the backend.** The #58 backend shows no product as Recommended, and every row as "Status not confirmed", while the database lacks these scripts. For the same reason, undoing step 4 also hides every Recommended.

## If the model link stops working

The normal route in `04_embeddings.sql` downloads the ONNX file directly from Oracle's public Object Storage link. If that link is unavailable on a new database, use the augmented ZIP linked by Oracle's [SQL Quick Start](https://docs.oracle.com/en/database/oracle/oracle-database/26/vecse/sql-quick-start-using-vector-embedding-model-uploaded-database.html). That guide explicitly says to unzip `all-MiniLM-L12-v2_augmented.zip` and shows the two archive entries. (The guide spells the file name with hyphens; the link in `04_embeddings.sql` uses underscores. The script uses the link that was checked.) The model is also listed in Oracle's [Import Pretrained Models in ONNX Format](https://docs.oracle.com/en/database/oracle/oracle-database/26/vecse/import-pretrained-models-onnx-format-vector-generation-database.html) catalogue (384 dimensions; 116.92 MB).

1. Sign in to Database Actions as `CROPAPP` and check whether the model is already registered:

   ```sql
   SELECT model_name, algorithm, mining_function
     FROM user_mining_models
    WHERE model_name = 'ALL_MINILM_L12_V2';
   ```

2. Before running the fallback, confirm that `CROPAPP` can execute the current `APEX_ZIP` directory-entry API. This in-memory round-trip creates a tiny ZIP, lists it, extracts the file, and frees the temporary LOBs; it does not download the model or change database data:

   ```sql
   SET SERVEROUTPUT ON
   DECLARE
     l_probe_content  BLOB;
     l_zip            BLOB;
     l_extracted      BLOB;
     l_entries        APEX_ZIP.t_dir_entries;
     l_payload        RAW(100) := UTL_RAW.CAST_TO_RAW('APEX_ZIP permission check');
   BEGIN
     DBMS_LOB.CREATETEMPORARY(l_probe_content, TRUE);
     DBMS_LOB.WRITEAPPEND(l_probe_content, UTL_RAW.LENGTH(l_payload), l_payload);
     DBMS_LOB.CREATETEMPORARY(l_zip, TRUE);

     APEX_ZIP.ADD_FILE(
       p_zipped_blob => l_zip,
       p_file_name   => 'probe.txt',
       p_content     => l_probe_content
     );
     APEX_ZIP.FINISH(p_zipped_blob => l_zip);
     l_entries := APEX_ZIP.GET_DIR_ENTRIES(p_zipped_blob => l_zip);

     IF NOT l_entries.EXISTS('probe.txt') THEN
       RAISE_APPLICATION_ERROR(-20010, 'APEX_ZIP did not list the probe file.');
     END IF;

     l_extracted := APEX_ZIP.GET_FILE_CONTENT(
       p_zipped_blob => l_zip,
       p_dir_entry   => l_entries('probe.txt')
     );
     IF l_extracted IS NULL OR DBMS_LOB.GETLENGTH(l_extracted) = 0 THEN
       RAISE_APPLICATION_ERROR(-20011, 'APEX_ZIP did not extract the probe file.');
     END IF;
     DBMS_OUTPUT.PUT_LINE('APEX_ZIP is callable and its current extraction API works.');

     IF DBMS_LOB.ISTEMPORARY(l_extracted) = 1 THEN DBMS_LOB.FREETEMPORARY(l_extracted); END IF;
     IF DBMS_LOB.ISTEMPORARY(l_zip) = 1 THEN DBMS_LOB.FREETEMPORARY(l_zip); END IF;
     IF DBMS_LOB.ISTEMPORARY(l_probe_content) = 1 THEN DBMS_LOB.FREETEMPORARY(l_probe_content); END IF;
   EXCEPTION
     WHEN OTHERS THEN
       IF l_extracted IS NOT NULL AND DBMS_LOB.ISTEMPORARY(l_extracted) = 1 THEN DBMS_LOB.FREETEMPORARY(l_extracted); END IF;
       IF l_zip IS NOT NULL AND DBMS_LOB.ISTEMPORARY(l_zip) = 1 THEN DBMS_LOB.FREETEMPORARY(l_zip); END IF;
       IF l_probe_content IS NOT NULL AND DBMS_LOB.ISTEMPORARY(l_probe_content) = 1 THEN DBMS_LOB.FREETEMPORARY(l_probe_content); END IF;
       RAISE;
   END;
   /
   ```

   If the block fails with an insufficient-privileges error, stop. As `ADMIN`, identify the package owner and whether it is executable by `PUBLIC` or `CROPAPP`:

   ```sql
   SELECT owner
     FROM all_synonyms
    WHERE owner = 'PUBLIC' AND synonym_name = 'APEX_ZIP';

   SELECT owner, grantee, privilege
     FROM all_tab_privs
    WHERE table_name = 'APEX_ZIP'
      AND grantee IN ('PUBLIC', 'CROPAPP');
   ```

   Have the database administrator grant `EXECUTE` on the actual APEX package to `CROPAPP` if needed, then sign out and back in and repeat the test. **This privilege has not been confirmed on `cropdb` or a second database; do not assume the fallback is ready until the test succeeds.**

   In `db/04_embeddings.sql`, copy only the executable PL/SQL between the `/*` and `*/` delimiters of the commented **ZIP fallback** block (do not copy either delimiter), then run it separately in the SQL worksheet. When using Run Script (F5), include the final `/` on its own line. It downloads Oracle's `all_MiniLM_L12_v2_augmented.zip` through the public pre-authenticated link exposed by the Quick Start guide, finds the root ONNX file using `APEX_ZIP.GET_DIR_ENTRIES`, extracts it with the current `GET_FILE_CONTENT(p_dir_entry => ...)` overload, and loads the BLOB with `DBMS_VECTOR.LOAD_ONNX_MODEL`. It does not use the deprecated `p_file_name` overload. No local database-server shell, personal OCI key or project-owned Object Storage bucket is needed.

   Oracle's [APEX 26.1 APEX_ZIP reference](https://docs.oracle.com/en/database/oracle/apex/26.1/aeapi/APEX_ZIP.GET_DIR_ENTRIES-Function.html) documents the directory-entry API; use this instead of deprecated `GET_FILE_CONTENT(p_file_name => ...)`. The [DBMS_VECTOR reference](https://docs.oracle.com/en/database/oracle/oracle-database/26/arpls/dbms_vector1.html) documents the BLOB overload for single-file ONNX models up to 2 GB. It cannot load models that depend on external initializer files, and loading can still fail if the database has insufficient PGA memory.

3. Re-run all of `04_embeddings.sql`. Its first block detects the now-loaded model and skips the direct download; the remaining block rebuilds every `symptoms.embedding` value. Then run `check_symptoms.sql`.

4. Verify the model's 384-dimensional output (the registration query is the same as step 1):

   ```sql
   SELECT VECTOR_DIMENSION_COUNT(
            VECTOR_EMBEDDING(ALL_MINILM_L12_V2 USING 'tomato' AS data)
          ) AS dimensions
     FROM dual;
   ```

**Fallback test status (30 Nov 2026): NOT TESTED.** The ZIP route has not been run on a second Always Free Autonomous Database. The recorded `cropdb` baseline from 29 Nov is 18 of 20 in `check_symptoms.sql`, using the original direct ONNX link; it is not evidence that the ZIP fallback has been tested. Re-run the check after using the fallback and record the actual output.

## Changing the tomato data

1. Edit the CSV file in [data/](../data/README.md). If you change a `VERIFIED` row, set it back to `UNVERIFIED` and empty `verified_by` and `verified_at`.
2. `python db/make_seed.py` (writes `03_seed_tomato.sql` and `06_seed_residue.sql`; never edit those files by hand).
3. `python -m pytest db/tests`
4. Run steps 4 **and 9** in Oracle, then steps 5, 7, 10 and 12a. If row counts change, update `check_seed.sql` and `check_rebuild.sql` first. If the number of verified rows changes, update `check_provenance.sql` and `db/tests/test_provenance.py`.

## Changing the residue results

Edit `residue_samples.csv` and `residue_detections.csv` in [data/](../data/README.md); a new report also needs a row in `sources.csv`, loaded by steps 4 and 9, and a higher source count in `check_seed.sql`, `check_rebuild.sql`, `check_provenance.sql` and `db/tests/test_provenance.py`. Run `python db/make_seed.py` and `python -m pytest db/tests`, then run steps 11, 12 and 12a. If a month's counts change, update its `count_month` line in `check_residue.sql` first; if a table's row count changes, update `check_rebuild.sql` too.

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
| `source_id`, `source_title` | The document the row was typed from (the page is `source_page`) |
| `verification_status` | `VERIFIED`, `UNDER_REVIEW`, `SUPERSEDED`, `UNVERIFIED` or `UNKNOWN`. Only `VERIFIED` means a person checked the row. It never hides a row: label the others ([D-32](../docs/decisions/rules.md#d-32-every-authoritative-record-has-provenance-and-verification)) |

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
| `list_name` | The legal list or product-page restriction source for the first three statuses |
| `source_id`, `source_title` | The legal-list or MCAF product-page source for the first three statuses, otherwise the document of the best-checked treatment; empty when neither exists |
| `verification_status` | Of that list row or treatment; `UNKNOWN` when neither exists |

- One row per name and chemical; spellings that differ only in capitals, accents, spaces or punctuation share a row. Show every row.
- Rows on a legal list come first (banned, then phase-out, then restricted). `RECOMMENDED` and `UNKNOWN` rows follow **in name order**. To show one overall status, apply [D-17](../docs/decisions/rules.md#d-17-check-my-product-the-legal-status-wins): Banned > Phasing out > Restricted > Recommended > Unknown.
- Nothing matched: one row with status `UNKNOWN`. Fewer than 3 characters: no rows.
- `RECOMMENDED` only means a `VERIFIED` treatment row (tomato) has the chemical ([D-38](../docs/decisions/rules.md#d-38-check-my-product-recommends-only-checked-rows)). A chemical found only in unchecked rows is `UNKNOWN`, with that row's status. The match is by chemical, so any brand holding a checked chemical reads `RECOMMENDED`. A legal list wins even if its row is unchecked. `UNKNOWN` does not mean safe.
- `Paraquat Dichloride` is `RESTRICTED` from the MCAF Paraquat 276 SL product page: MCAF labels the product `RESTRICTED PESTICIDE` and says an MSIRI permit is required. This product-specific source is not a complete register. The data row remains `UNVERIFIED`; the legal status still takes precedence over whether a person has verified it.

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

- The app calls `POST /api/scans` once after the farmer's photo choice: "This one", "None of these" or "Not sure" ([Q-08](../docs/decisions/rules.md#q-08-when-a-scan-is-saved)).
- `scan_id` and `created_at` fill themselves. The backend explicitly sets `demo_flag = 'Y'`; the table has no default.
- `crop_id` must exist in `crops` (only `tomato` is loaded). `chosen_problem_id` and `photo_guess` may be null; otherwise each must match `problems.problem_id`. The database enforces both foreign keys and refuses an unknown id with ORA-02291. "None of these" and "Not sure" store a null `chosen_problem_id`.
- `model_name`, `photo_guess` and `photo_confidence` describe the model's output. `water_nearby` is null at this choice point because the farmer answers the water question later; when supplied, it accepts only `yes`, `no` or `not_sure` (otherwise ORA-02290). Null remains allowed.
- The insert uses bind variables and does not include `photo_object_name`; photo bytes or a photo URL are never stored. An insert failure is logged without database details and returns a non-blocking `saved: false` response.
- In mock mode, the endpoint returns `{"saved": false, "mock": true}` and writes no database row.

### Live smoke test

`backend/tests/test_live_db.py` checks that the backend really talks to `cropdb`: the TLS connection, the three queries above, the routes that use them and the errors -20001, -20006 and -20007. It only reads.

1. Copy `env.example` to `.env` at the repo root and set `DB_USER`, `DB_PASSWORD` and `DB_DSN`. Never commit `.env`. The database access list must allow your IP ([D-26](../docs/decisions/accounts.md#d-26-the-backend-connects-as-cropapp-database-access-is-limited-to-the-server)).
2. Load the data first (steps 4, 7 and 10 of the run order). From the repo root, with Python 3.12 and `pip install -r backend/requirements.txt`, run:

   ```sh
   python -m pytest backend/tests/test_live_db.py -v --tb=short
   ```

- Without `DB_DSN` (in `.env` or the environment) the module is **skipped**, so CI stays green. With `.env` filled in, `python -m pytest backend/tests` runs it too.
- Before pasting the output into a PR, remove any connection string, host name, IP or password. Keep `--tb=short`: the long traceback can print the settings.
- -20007 is raised on purpose by a small block in the database, because a real one needs the embeddings removed.
- The two paraquat tests expect `RESTRICTED`, from the MCAF product-page row loaded in step 4. Against data loaded before #18 they fail.
- The database must have the #58 scripts. Against an older one, the two query tests fail because the new columns are missing.

## Symptom search results (29 Nov, tomato)

Right problem in the top 3 for **18 of 20** test sentences, first for 11. The test sentences were written after reading the stored descriptions, so real farmers may do worse.
- Missed: "lots of little white bugs hiding below the leaves and the leaves feel sticky" (whitefly) and "lots of small grey spots with a dark border and little black points on the lower leaves" (Septoria leaf spot).
- There is no "not sure" cut-off: right and wrong first answers have overlapping distances (a wrong one scored 0.21, a right one 0.50).

## Signing in as CROPAPP

Sign out of Database Actions, then sign in with user name `cropapp` and the password chosen in step 1. If the page still signs in as `ADMIN`, open the Database Actions link in a private window and change `/admin/` in the address to `/cropapp/`.

## Not done yet

The APEX dashboard. The restricted list holds one MCAF product (Paraquat Dichloride), not a complete register. The residue results are typed for three months; a person has checked only the results above the limit ([data/README.md](../data/README.md#residue-results)).

## Rebuilding in a new database (issue #45)

Use this only on a **new, empty database**. It is a rebuild, not a restore into the existing `cropdb`: `01_tables.sql` drops tables and all their rows. Keep the old database untouched until the new one has passed every check.

1. Create a new Always Free Autonomous AI Database with the settings in [SETUP.md](SETUP.md#settings), under a new name. Set an `ADMIN` password and keep it and the connection details private. Never put passwords, wallet files or DSNs in Git.
2. Run `00_app_user.sql` as `ADMIN`, replacing `<password>` in the worksheet only. The password needs a number (the script lists the rules); a refused password also makes the two statements after it fail, so fix it and run the whole script again. Then [sign in as `CROPAPP`](#signing-in-as-cropapp).
3. Check that you are on the new database. The next script deletes tables, so `database_name` must end in the **new** database's name. For a database called `newdbname` it looks like `<prefix>_NEWDBNAME`. A name ending in `_CROPDB` is the demo database: stop.

   ```sql
   SELECT USER, SYS_CONTEXT('USERENV', 'CON_NAME') AS database_name FROM dual;
   ```

4. Run `01_tables.sql` once. On an empty database it prints "dropped" for each table; the updated script creates the scan constraints directly.
5. Skip `05_partner_ingredient.sql` and `07_provenance.sql`: they are only for older schemas.
6. Run `03_seed_tomato.sql`, then `check_tables.sql` (24 PASS) and `check_seed.sql` (12 PASS). The eight photo labels in `ml/models/labels.json` are checked against `problems`. The expected counts are sources 7, crops 1, problems 17, treatments 91, symptoms 33, trade_names 89 and substance_status 110.
7. Run `02_advice_pkg.sql` (the last query shows no rows), then `check_advice.sql` (47 PASS).
8. Run `00b_model_grants.sql` as `ADMIN` (three grants); sign out and back in as `CROPAPP`.
9. Run `04_embeddings.sql` (the model is downloaded on the first run; 33 of 33 embeddings), then `check_symptoms.sql` (at least 16 of 20).
10. Run `06_seed_residue.sql`, then `check_residue.sql` (9 PASS) and `check_provenance.sql` (19 PASS). The expected residue data is 107 samples across the three checked months and 133 detections.
11. Run `check_rebuild.sql` for a single read-only count summary across the application tables (9 PASS).

Run scripts in Database Actions using **Run script (F5)**. Do not run `01_tables.sql` against a database that contains data: it drops all ten tables. If any check fails, stop and investigate rather than continuing or hand-editing generated seed SQL.

### What a rebuild does not bring back

- **`scans` rows.** The repository seeds the reference data and residue reports only, so a fresh database starts with an empty `scans` table. If scan history must be kept, export it separately from the source database using an approved, access-controlled process and load it only after the schema is created. Do not commit an export containing photos, personal data or other operational records.
- **Rows typed straight into Oracle** (see [Warnings](#warnings)).
- **Extra database users.** `cropdb` also has a team member's own database user, which no script creates.
- **Network access.** The access list and the mTLS setting are set in the Oracle console. `cropdb` has an access list: on 30 November it refused a teammate whose public address had changed ("403 IP Address Rejected") until the new address was added.
- **Passwords and connection settings.** Choose new passwords and update `.env` wherever the backend runs.
- **An APEX app.** No deployable application export is checked in yet. The first residue-dashboard views and region queries are in [apex/](../apex/README.md); create the public one-page application (D-39) in the APEX workspace and export it there after #67 provisions the read-only parsing schema and view grants.

### Rebuild test (30 November 2026)

One run, into an empty Always Free database (`cropdbscratch`) in the same account and region as `cropdb`, from the scripts in this folder.

| | |
|---|---|
| Database version | Oracle AI Database 26ai, 23.26.4.1.0 (the same on `cropdb`) |
| Start (database created) | 14:26:51 Mauritius time (10:26:51 UTC) |
| End (`check_rebuild.sql` run) | 14:53:20 Mauritius time (10:53:20 UTC) |
| Time taken | **26 min 29 s**, including pauses to check each output and one password retry. Reconnecting the app is not included |

**Done by hand:** created the database in the console; chose both passwords (the first `CROPAPP` one had no number and was refused); signed in as `ADMIN` and as `CROPAPP`; opened and ran each script; signed `CROPAPP` out and in after the grants. `05_partner_ingredient.sql` was skipped. No script needed a change.

| Check | Result |
|---|---|
| `check_tables.sql` | 13 of 13 PASS |
| `check_seed.sql` | 11 of 11 PASS |
| `02_advice_pkg.sql` | Compiled, no errors |
| `check_advice.sql` | 46 of 46 PASS |
| `04_embeddings.sql` | Model loaded from the direct link in 17 s; 33 of 33 embeddings |
| `check_symptoms.sql` | 8 setup checks PASS; 18 of 20 in the top 3, the [same two missed](#symptom-search-results-29-nov-tomato) |
| `check_residue.sql` | 9 of 9 PASS |

| Table (`check_rebuild.sql`) | `cropdbscratch` | `cropdb` |
|---|---|---|
| `crops` | 1 | 1 |
| `problems` | 17 | 17 |
| `treatments` | 91 | 91 |
| `symptoms` | 33 | 33 |
| `trade_names` | 89 | 89 |
| `substance_status` | 109 | 109 |
| `residue_samples` | 107 | 107 |
| `residue_detections` | 133 | 133 |
| `scans` | 0 | 0 |

Both databases also listed the same 12 valid objects (the nine tables, the `advice_pkg` package and its body, and Database Actions' own history table) and the model `ALL_MINILM_L12_V2`. Row contents and package source were not compared between the two. The [ZIP model fallback](#if-the-model-link-stops-working) was not used or tested.

**Spare database.** `cropdbscratch` is kept as a spare until after the pitch on 4 December 2026. Don't delete it. It has had the same [#58 upgrade](#upgrade-test-30-november-2026-58) and [#18 reload](#reload-of-both-databases-30-november-2026-18) as `cropdb`. It gets no new scans, and later data or rule changes must be run on it too. It is in the same Oracle account as `cropdb`, so it doesn't help if the account has a problem. Before the backend can use it, its network access must be set up like `cropdb`'s (access list, mTLS not required) and `.env` updated. **Switching to it has not been tested.** Check on 3 December that it is still running.

### Upgrade test (30 November 2026, #58)

The [upgrade steps](#upgrading-a-database-made-before-58) run on `cropdbscratch`, which held the 30 November data, in Database Actions as `CROPAPP`.

| Script | Result |
|---|---|
| `07_provenance.sql`, twice | First run added the table, the columns and the four `VERIFIED` rules; the second changed nothing |
| `03_seed_tomato.sql`, `06_seed_residue.sql` | Completed with no error |
| `04_embeddings.sql` | Model already loaded; 33 of 33 embeddings |
| `02_advice_pkg.sql` | Compiled, no errors |
| `check_tables.sql`, `check_seed.sql`, `check_advice.sql` | 18 of 18, 12 of 12, 46 of 46 PASS |
| `check_symptoms.sql` | 18 of 20 in the top 3, the same two missed |
| `check_residue.sql`, `check_provenance.sql`, `check_rebuild.sql` | 9 of 9, 18 of 18, 9 of 9 PASS |

This test did not cover `cropdb`, which was [upgraded later the same day](#upgrade-of-cropdb-30-november-2026-58).

### Upgrade of `cropdb` (30 November 2026, #58)

Run in Database Actions as `CROPAPP`, from about 20:30 Mauritius time, in the order of the [upgrade steps](#upgrading-a-database-made-before-58). Before it, the row counts of the eight loaded tables matched the 30 November load, and `scans` was empty.

| Script | Result |
|---|---|
| `07_provenance.sql`, once | Added the table, the columns and the four `VERIFIED` rules |
| `03_seed_tomato.sql`, `06_seed_residue.sql` | Completed with no error |
| `04_embeddings.sql` | Model already loaded; 33 of 33 embeddings; no `DBMS_CLOUD` error |
| `02_advice_pkg.sql` | Compiled, no errors |
| `check_tables.sql`, `check_seed.sql`, `check_advice.sql` | 18 of 18, 12 of 12, 46 of 46 PASS |
| `check_symptoms.sql` | 18 of 20 in the top 3, the same two missed |
| `check_residue.sql`, `check_provenance.sql`, `check_rebuild.sql` | 9 of 9, 18 of 18, 9 of 9 PASS |
| [Live smoke test](#live-smoke-test), from a laptop after the upgrade | 9 of 9 passed. Before the upgrade, its two column tests failed |

**Still untested:** a fresh build from `01_tables.sql` with the new columns, and `04_embeddings.sql` on a database where #20 has removed the model rights. The app on the server was not part of this check.

### Reload of both databases (30 November 2026, #18)

Run in Database Actions as `CROPAPP`, first on `cropdbscratch`, then on `cropdb`, finishing about 22:45 Mauritius time. `treatment_records` did not exist on either, so no row pointed at the treatments that the seed replaces. The results were the same on both.

| Script | Result |
|---|---|
| `03_seed_tomato.sql` | Completed with no error |
| `04_embeddings.sql` | Model already loaded; 33 of 33 embeddings |
| `check_seed.sql`, `check_advice.sql` | 12 of 12, 47 of 47 PASS (paraquat `RESTRICTED`, Lindane `BANNED`) |
| `check_provenance.sql`, `check_rebuild.sql` | 19 of 19, 9 of 9 PASS; `scans` empty |
| `check_symptoms.sql` | 18 of 20 in the top 3, the same two missed |
| [Live smoke test](#live-smoke-test), from a laptop, once, against the database set in `.env` | 9 of 9 passed |

`02_advice_pkg.sql` and `06_seed_residue.sql` did not change and were not run; `check_tables.sql` and `check_residue.sql` were not repeated. The app on the server was not part of this check.


### Spare check, residue reload and freeze (1 December 2026)

Run in Database Actions on 1 December 2026, first on `cropdbscratch`, then on `cropdb`.

**Spare check (`cropdbscratch` only), before the public residue page.**

- All loaded tables had the expected row counts. No scan, farmer report or demo row.
- No stored credential, no file in `DATA_PUMP_DIR`, and no password statement found in the saved SQL history of `ADMIN` and `CROPAPP`.
- `ANALYTICS_RO` can read the three Ministry views and holds nothing else. No table or view is REST-enabled.
- The other items the check listed (backup catalogue tables and grants, database links, one APEX REST module) were judged to be Oracle's own.
- `CROPAPP` still held the temporary model-download rights, so `00c_revoke_model_grants.sql`'s three revokes were run as `ADMIN`. The dashboard views returned the same monthly figures afterwards.
- No APEX application existed yet. The check must be run again once the dashboard application is built, before its link is shared.

**Residue reload.** `06_seed_residue.sql`, with data unchanged since 30 November (about 08:10 on the spare and 08:16 on `cropdb`, Mauritius time).

| Check | `cropdbscratch` | `cropdb` |
|---|---|---|
| Fingerprint before and after the reload: `residue_samples` 107 rows, 199832395394; `residue_detections` 133 rows, 286714313085 | Matched | Matched |
| `check_residue.sql` | 9 of 9 PASS | 9 of 9 PASS |
| `check_provenance.sql` | 19 of 19 PASS | 19 of 19 PASS |
| `apex/check_dashboard_views.sql` | 4 queries, no rows | 4 queries, no rows |
| `check_rebuild.sql` | 9 of 9 PASS, no scans | 9 of 9 PASS, no scans |
| Symptom embeddings | 33 of 33 | 33 of 33 |

The fingerprint is, per table, the sum over all rows of the first 8 hex digits of the SHA-256 of the row's values. Both databases gave the numbers computed from the CSV files on `dev` (`f59a171`).

**`review_pkg`.** Its body was invalid on both databases after the report tables were changed. `ALTER PACKAGE review_pkg COMPILE BODY` made it valid, with no errors.

**Residue data is frozen until after the pitch on 4 December 2026.** Don't change `data/residue_samples.csv`, `data/residue_detections.csv` or `db/06_seed_residue.sql`, and don't run `06_seed_residue.sql` or `01_tables.sql` on either database. Nothing in the database enforces this.

## Environmental observations (#70)

Run `15_env.sql` as `CROPAPP` to create the additive `env_observations` cache, then run `check_env.sql`; every line should say PASS (5). Locality is plain text by design (D-42); this migration creates no locality IDs, geometry or coordinates. The backend writes Open-Meteo current observations using bind variables. Cached rows carry source, metric, unit, quality and locality precision. The weather route returns 503 when location configuration is missing, the provider fails, or the observation is older than three hours. The read-only history endpoint returns cached observations only.

Configure `WEATHER_LOCALITY`, `WEATHER_LATITUDE` and `WEATHER_LONGITUDE` in the server environment. These are deployment settings, not committed defaults. Coordinates must be supplied by the deployment owner; the application never guesses them. Open-Meteo attribution is shown in the farmer card. Weather is labelled Context and never supplies cause, product, dose or spray advice.


## Farmer notices (#168)

Run `16_farmer_notices.sql` as `CROPAPP` after the #58 provenance upgrade. It creates only the additive `farmer_notices` table; every row references an existing `sources.source_id`. Publisher, source title, publication date, source link and verification are read from `sources`, never duplicated. No production notices are inserted. The API returns an empty list until real sourced notices are entered.



## Retiring My Crops, My Fields and NASA rainfall (Issue #180)

For an existing database that previously ran `07_farm.sql` or the NASA extension in `15_env.sql`, back up any farmer-owned farm, field, crop-profile and history records that must be retained, then run `17_remove_farmer_field_features.sql` as `CROPAPP`. It removes those feature-only tables, NASA GPM cache rows and NASA-only metadata columns. Then run `check_removed_farmer_features.sql`; all four PASS checks should pass, followed by the Open-Meteo row count. It deliberately keeps `env_observations` and its Open-Meteo weather rows. Do not run `07_farm.sql` again. New installations should skip the historical `07_farm.sql` and use the current `15_env.sql` weather-cache schema.
