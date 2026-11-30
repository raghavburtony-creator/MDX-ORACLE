# Advice rules in the database (`advice_pkg`)

> **Part of:** [Architecture spec](README.md) · **Sections:** A7–A7.1 · **Implements:** [D-11, D-14 to D-17](../decisions/rules.md) · **Read with:** [database.md](database.md) (A6), [user-flow.md](user-flow.md) (A3), [calculation.md](calculation.md) (A13), [uml/07](../uml/07-sequence-recommend.md)

**At a glance**

- **What it is:** The PL/SQL package `advice_pkg`: legal filter, harvest wait, water order, amount per tank, product check (A7).
- **In plain words:** Given a problem and the three tap answers, the database returns every treatment with a reason if it is hidden and the amount per tank if it is shown. AI never takes part in this.
- **Related files:** [database.md (A6)](database.md) · [calculation.md (A13)](calculation.md) · [user-flow.md (A3)](user-flow.md) · [uml/07 recommend](../uml/07-sequence-recommend.md) · [uml/09 check product](../uml/09-sequence-check-product.md) · [testing.md (A14)](testing.md)

```mermaid
flowchart LR
  I["problem, days, water, litres"] --> A["allowed_treatments"]
  A --> L{"Banned or phased out?"}
  L -->|yes| H["hide_reason"]
  L -->|no| W{"Wait before harvest too long?"}
  W -->|yes| H
  W -->|no| O["Shown: biological first near water, amount per tank"]
```

## A7 PL/SQL package `advice_pkg`

**PL/SQL package `advice_pkg`**
- `match_symptoms(crop_id, text)` returns up to 3 problems of the crop with `match_rank`, `best_sentence` and `distance`, using cosine `VECTOR_DISTANCE` to each problem's closest description. It needs `db/04_embeddings.sql`, run again after every data reload.
- `allowed_treatments(problem_id, days_to_harvest, water_nearby, tank_litres optional)` returns every treatment of the problem: shown ones first, hidden ones with the reason, amounts only for shown ones. `water_nearby` is `yes`, `no` or `not_sure`:
  - checks `active_ingredient`, `active_ingredient_2` and `partner_active_ingredient` against `substance_status`, comparing names without capitals, accents, spaces or punctuation (what this misses: [db/README.md](../../db/README.md#how-names-are-matched))
  - hides rows where any of them is BANNED or PHASE_OUT, flags RESTRICTED
  - hides rows where `phi_days` > days to harvest
  - puts biological first if water is nearby or not sure
- `dose_per_tank(treatment_id, tank_litres)` returns dose_value × tank_litres; `dose_unit_per_tank(treatment_id)` returns its unit.
- `check_product(text)` searches trade names, product names, ingredients and the legal lists, and returns one row per match with its status.

The columns, accepted values and errors are in [db/README.md](../../db/README.md#call-contract-for-the-backend).

Logic sits in the database so the backend stays thin, the APEX app can reuse it, and judges see Oracle doing the real work.

### A7.1 Rules decided on 28 Nov

| Rule | What the functions do | Decision |
|---|---|---|
| Restricted products | `allowed_treatments` keeps them, with `restricted_flag` = `Y`; the screen shows the warning "Restricted: a permit is needed to buy or use this. Check with FAREI before use." ([Q-09](../decisions/rules.md#q-09-what-the-restricted-warning-says)) | [D-15](../decisions/rules.md#d-15-legal-filter-hide-banned-and-phased-out-warn-on-restricted) |
| "14+" days to harvest | Counts as 14, so products with a longer wait before harvest are hidden | [D-14](../decisions/rules.md#d-14-days-to-harvest-use-the-lower-end-14-counts-as-14) |
| One product shown | `allowed_treatments` returns every allowed product in order; the screen shows the first and puts the rest behind "More options". The order is `sort_order` from `allowed_treatments` ([Q-04](../decisions/rules.md#q-04-how-the-best-product-is-chosen)) | [D-16](../decisions/rules.md#d-16-show-one-product-the-rest-behind-more-options) |
| Check my product | When a name matches more than one status, the legal status wins: Banned > Phasing out > Restricted > Recommended > Unknown | [D-17](../decisions/rules.md#d-17-check-my-product-the-legal-status-wins) |


### Result-screen display rules (#11)

The result screen preserves the row order returned by `allowed_treatments`: the first available row is expanded and later available rows sit behind **More options**. Rows with `hide_reason` are never shown as treatment options. A `HARVEST_WAIT` row says **“Hidden: needs N days before harvest”** using its FAREI `phi_days`; a `PHASE_OUT` row says **“Being phased out”**, never “banned”. A `BANNED` row is hidden with a generic restriction explanation. A restricted row stays available but carries the permit warning.

Amounts, partner-product amounts, intervals, notes, re-entry hours, pre-harvest days and printed source pages are displayed only when present in the returned database row. A missing waiting-time value is **“Unknown — not given by FAREI”**, never zero. The frontend does not calculate doses; the database's `amount_per_tank` and `partner_amount_per_tank` are the display values. Mock API replies are marked as demonstration-only and must not be used for real spraying.
