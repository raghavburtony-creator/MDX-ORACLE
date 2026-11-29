# Spray calculation

> **Part of:** [Architecture spec](README.md) · **Sections:** A13–A13.6 · **Implements:** [D-11](../decisions/rules.md), [D-06](../decisions/scope.md) · **Read with:** [advice-rules.md](advice-rules.md) (A7, `dose_per_tank`), [testing.md](testing.md) (A14)

**At a glance**

- **What it is:** How the amount per sprayer tank is worked out (A13).
- **In plain words:** FAREI gives a dose per litre; the app multiplies it by the tank size. Partner products get their own amount and baits get an instruction, not a number.
- **Related files:** [advice-rules.md (A7)](advice-rules.md) · [testing.md (A14)](testing.md) · [recommendations.md (P5.1)](../research/recommendations.md) · [slides.md (P7.1)](../research/slides.md)

```mermaid
flowchart LR
  D["FAREI dose per litre"] --> M["x tank litres"]
  M --> A["Amount per tank (build now)"]
  A -.-> W["Whole field: next step, not in the prototype"]
  X["Treatments that do not fit the formula"] --> R["Handled separately, A13.3"]
```

## A13 Spray calculation

How the app works out amounts. Updated 28 Nov 2026. Source: [FAREI Guide Agricole 2019 PDF](https://farei.mu/farei2021/wp-content/uploads/2024/08/Guide_Agricole_2019.pdf) (printed page + 7 = PDF page).

**Words used**
- **Sprayer / tank:** the container the farmer carries and sprays from. One "tank" is one filling.
- **Dose:** how much product goes into each litre of water.
- **Calibration:** a test with plain water that shows how much water this farmer uses on an area.

### A13.1 Amount per tank (build now)

**Amount per tank = dose per litre × tank litres**

| Example | Result |
|---|---|
| Azoxystrobine on tomato early blight, 1.0 mL per litre, 16 L tank (p.436) | **16 mL** |
| 0.25 g per litre, 20 L tank | **5 g** |

FAREI works it out the same way (p.38): 0.5 g per litre × 20 L = 10 g.

The dose always comes from the database (typed from FAREI), never from AI.

**Mixing (p.29):** half fill the sprayer with water, add the product, top up. Never prepare more than needed.

### A13.2 Whole field (next step, not in the prototype)

The water needed depends on the farmer and the sprayer, so it must come from the farmer's own water test (p.34-39). The app never assumes it. Without a test or field size, show the amount per tank only.

**Step 1: water per hectare (10,000 m²)**

| Test | Crops | Formula |
|---|---|---|
| Square: spray a 25 m² patch | Cabbage; lettuce* | litres used × 10,000 ÷ 25 |
| Row: spray both sides of a measured row | Tomato; chilli* | litres used × 10,000 ÷ (row length × plant width in test) × plant width now ÷ row spacing |

\* FAREI names cabbage and tomato. Using these tests for lettuce and chilli is **our choice**.

**Step 2:** field water = water per hectare × field m² ÷ 10,000
**Step 3:** product = field water × dose per litre
**Step 4:** tanks = field water ÷ tank litres (full tanks, then one smaller tank)

#### Example: square test
1.4 L used on 25 m² → 560 L per hectare. Field 4,000 m², dose 0.5 g per litre, 20 L tank.
- Water: **224 L**. Product: **112 g**.
- **11 tanks** with 10 g each, then **4 L with 2 g**.

#### Example: row test
0.5 L used on a 50 m row, plants 0.2 m wide → 500. Plants now 30 cm, rows 80 cm apart → **187.5 L per hectare** (FAREI prints 187; its example is potato). Field 4,000 m², 0.5 g per litre, 20 L tank.
- Water: **75 L**. Product: **37.5 g**.
- **3 tanks** with 10 g each, then **15 L with 7.5 g**.

#### Rules
- Units: 1 arpent = 4,220.87 m², 1 perche = 42.2087 m² (p.viii). The calibration page rounds the arpent to 4,220.
- No rounding during the calculation; show up to 2 decimals.
- Tomato row spacing can be pre-filled as 100 cm (p.426), editable.
- Refuse zero or negative values, and plants wider than the row spacing.

### A13.3 Treatments that don't fit the formula

| Case | Example | The app shows |
|---|---|---|
| Two products mixed | Difénoconazole 0.5 mL + Complement Super 0.5 mL per litre | Both amounts |
| Two products taking turns | Fungus Leaf Control and PF Control 83, early blight, every 7-14 days (p.435) | Each its own amount and the note; never mixed |
| Poured at the soil (drench) | Cutworm, fire ant | Per litre and per tank only |
| Dry bait | Slug pellets, 5 g per m² placed near plants | FAREI's instruction, no calculation |
| Weedkiller | Stated per hectare with 640 L of water | Left out |

### A13.4 Error in the guide
Printed p.39 says **10 mL** of weedkiller per 20 L tank. FAREI's own numbers give 1.2 L × 20 ÷ 224 = **about 107 mL**. Don't copy that line or use it as a test.

### A13.5 Test cases

| Input | Expected |
|---|---|
| 1.0 mL/L, 16 L tank | 16 mL |
| Square: 1.4 L; 4,000 m²; 0.5 g/L; 20 L | 224 L; 112 g; 11 × 10 g, then 4 L with 2 g |
| Row: 0.5 L, 50 m, 20 cm; now 30 cm, rows 80 cm; 4,000 m²; 0.5 g/L; 20 L | 187.5 L/ha; 75 L; 37.5 g; 3 × 10 g, then 15 L with 7.5 g |
| 560 L/ha, 1 arpent | 236.37 L |
| 500 L/ha, 10,000 m², 20 L | 25 full tanks, none left over |
| 560 L/ha, 100 m², 20 L | one part tank of 5.6 L |

### A13.6 For the build (whole field, later)
- Functions: `calibrate_area(litres_used, test_area_m2)`; `calibrate_rows(litres_used, row_length_m, test_width_cm, plant_width_cm, row_cm)`; `tanks_for_field` returns field water, full tanks and last-tank litres.
- `treatments` needs `application_method` (spray, drench, bait) and `partner_name`, `partner_dose_value`, `partner_dose_unit` for mixed pairs. The last two points matter for the per-tank prototype too.
