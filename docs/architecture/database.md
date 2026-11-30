# Database design

> **Part of:** [Architecture spec](README.md) · **Sections:** A6–A6.1 · **Implements:** [D-08](../decisions/stack.md), [D-11](../decisions/rules.md) · **Read with:** [advice-rules.md](advice-rules.md) (A7), [uml/04](../uml/04-er-database.md)

**At a glance**

- **What it is:** The nine tables and the rules for typing FAREI data (A6).
- **In plain words:** Everything the app recommends comes from these tables, typed from the FAREI PDF with page numbers; legal lists, residue results and saved scans live here too.
- **Related files:** [uml/04 ER](../uml/04-er-database.md) · [advice-rules.md (A7)](advice-rules.md) · [recommendations.md (P5)](../research/recommendations.md) · [labels.json](../../ml/models/labels.json) · [decisions: rules (D-11)](../decisions/rules.md)

```mermaid
flowchart LR
  CR["crops"] --> PR["problems"]
  PR --> SY["symptoms + embedding"]
  PR --> TR["treatments"]
  TR -.-> TN["trade_names"]
  TR -.-> SS["substance_status"]
  RS["residue_samples"] --> RD["residue_detections"]
  SC["scans"] -.-> PR
```

## A6 Database design

Page numbers are stored only where the column list shows them: `crops.farei_page` and `treatments.source_page`. `problems` rows come from FAREI p.425-437 (tomato) and `trade_names` from p.446-450, with no page column. `problems.problem_id` is **text** and must match the photo AI's names.

| Table | Key columns | Filled from |
|---|---|---|
| `crops` | crop_id, name_en, name_fr, farei_page | FAREI PDF |
| `problems` | problem_id, crop_id, name_en, name_fr, kind (insect, mite, mollusc, fungus, bacteria, virus, physiological, healthy), sprayable (Y/N), non_chem_advice, risk_start_week, risk_end_week | FAREI crop chapters |
| `symptoms` | symptom_id, problem_id, description_en, description_fr, embedding VECTOR | Written in our own words from university, government and Pacific fact sheets (link per row in `data/symptoms.csv`; FAREI p.451-473 has only photo captions; [Q-18](../decisions/rules.md#q-18-where-the-symptom-sentences-come-from)); embedded after every load |
| `treatments` | treatment_id, problem_id, product_name, active_ingredient, active_ingredient_2, formulation, product_type (biological, chemical), organic_certified, dose_value, dose_unit (g/L or mL/L), application_method (SPRAY, DRENCH, BAIT), partner_name, partner_dose_value, partner_dose_unit, partner_active_ingredient, instruction_text, interval_min_days, interval_max_days, reentry_hours, phi_days, chemical_family, notes (e.g. "not above 28 °C"), source_page | FAREI tables (tomato: 91 rows) |
| `trade_names` | trade_name, active_ingredient, chemical_family | FAREI p.446-450 |
| `substance_status` | active_ingredient, status (BANNED, PHASE_OUT, RESTRICTED), list_name, list_date | Banned list (73), phase-out list (about 25), MCAF restricted |
| `residue_samples` | sample_id, report_month, sample_source (farm, auction, wholesale, supermarket, retailer, import), crop, locality | PRO monthly reports, copied from the PDFs: one row per sample, including samples with nothing found |
| `residue_detections` | sample_id, pesticide, amount_mgkg, mrl_mgkg, above_limit (Y/N), not_recommended (Y/N) | Same reports: one row per pesticide found |
| `scans` | scan_id, created_at, crop_id, photo_object_name, chosen_problem_id, model_name, photo_guess, photo_confidence, water_nearby, demo_flag (no district question in the prototype) | App |

**Rules for typing the data**
- **Chemical names in English**, spelled as on the legal lists (e.g. Acetamiprid, not Acétamipride), so the legal check can match them. The check ignores capitals, accents, spaces and punctuation, not spelling.
- **Two chemicals in one product** (e.g. cymoxanil + mancozeb, p.436): fill `active_ingredient` and `active_ingredient_2`.
- **Partner product** (mixed in by the farmer): fill `partner_active_ingredient` only if FAREI names it. Empty does not mean safe.
- **`product_name`:** needed when different products share an ingredient but have different doses (Dipel 2.0 g, Biocure 1.0 g, p.429).
- **Dose, re-entry hours and harvest wait** are required, except for baits, because FAREI gives none for slug and ant baits (p.169, p.369-370). Put the bait instruction in `instruction_text`. An empty waiting time never means zero.
- **Intervals** such as "7-14 days" (p.434) go in `interval_min_days` and `interval_max_days`. For "Alterner" (alternate two products), say so in `notes`.
- **Residue flags:** copy "above the limit" and "not recommended" from the report; don't work them out from the numbers.
- **Residue rows:** `sample_id` is typed by us as the report month plus a 3-digit number counting through that month's tables (`202606017` is the 17th sample of the June 2026 report), so ids stay the same on every reload. `report_month` is typed `YYYY-MM` and stored as the first day of that month. An empty `mrl_mgkg` stays empty. Loaded by `db/06_seed_residue.sql`, checked by `db/check_residue.sql`.
- **One brand name can belong to two products** ("Match", p.446 and p.447): `check_product` shows every match.
- **`model_name`:** which photo model answered, because the model may be replaced.

### A6.1 Pest problem names (add to `problems`; they use typed symptoms)

- Tomato (p.429-433): `tomato_cutworm`, `tomato_leaf_miner`, `tomato_aphid`, `tomato_whitefly`, `tomato_thrips`, `tomato_mealybug`, `tomato_fruit_caterpillar`, `tomato_spider_mites`
- Cabbage (p.168-170): `cabbage_cutworm`, `cabbage_stem_miner`, `cabbage_leaf_miner`, `cabbage_leaf_caterpillar`, `cabbage_slugs_snails`
- Chilli (p.367-370): `chilli_fire_ant`, `chilli_leaf_miner`, `chilli_mites`, `chilli_thrips`, `chilli_aphid`

The 16 photo AI names are in `ml/README.md`. `tomato_target_spot` is also in the data: only the ready-made model in `ml/diagnose.py` returns it, so it is not in `ml/models/labels.json`. Acetamiprid and lufénuron stay in the table so the app can show them as hidden.
