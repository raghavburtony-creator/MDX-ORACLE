# What the app recommends, and the dose and legal data

> **Part of:** [Research](README.md) · **Sections:** P5–P5.1 · **Implements:** [D-11, D-15](../decisions/rules.md) · **Read with:** [../architecture/advice-rules.md](../architecture/advice-rules.md) (A7), [../architecture/calculation.md](../architecture/calculation.md) (A13)

**At a glance**

- **What it is:** What the app recommends, and where the dose and legal data come from (P5).
- **In plain words:** Doses from the FAREI PDF, legal status from the banned and phase-out lists; the database combines them.
- **Related files:** [advice-rules.md (A7)](../architecture/advice-rules.md) · [calculation.md (A13)](../architecture/calculation.md) · [database.md (A6)](../architecture/database.md)

```mermaid
flowchart LR
  F["FAREI PDF: dose per litre, waits"] --> T["treatments"]
  L["Banned 73 + phase-out lists"] --> S["substance_status"]
  T --> A["advice_pkg"]
  S --> A
```

## P5 What the app recommends, and how

The app doesn't invent advice. It finds **FAREI's official recommendation** for the crop and problem, then filters it.

**In scope:** insects (insecticides) and plant diseases (fungicides), since both show in photos of leaves and fruit. **Out of scope:** weeds (herbicides). **Prevention:** show FAREI's non-chemical tips (remove infected leaves, crop rotation), never "spray healthy plants".

**How a treatment is chosen**
1. **Crop and problem** from the photo, confirmed by the farmer (e.g. tomato, early blight).
2. **FAREI treatments** for that exact crop and problem.
3. **Legal filter:** remove banned and phased-out products, and flag restricted ones.
4. **Water nearby** (yes or not sure): organic option first.
5. **Harvest date:** the farmer says when they will harvest. Drop products whose pre-harvest wait is longer.
6. **Dose** for the farmer's sprayer, with spray interval and safety gear.
7. If nothing passes: "No safe option in our data. Contact FAREI."

**Extra checks from FAREI's rules** (see Agriculture basics)
- Insects or mites: recommend only if the pest is actually present, never as prevention.
- No spray cure (virus, bacterial wilt, blossom end rot): show the FAREI advice instead of a product.
- Next step, not in the prototype: if the farmer used a product from the same family last time, suggest a different family.

**Expert check:** no agriculture expert is available, so FAREI's guide is the expert source. A second teammate checks every data row against its PDF page.

### P5.1 Dosage data and calculation

**Sources found**
| Source | What it gives |
|---|---|
| [Guide Agricole 2019 PDF](https://farei.mu/farei2021/wp-content/uploads/2024/08/Guide_Agricole_2019.pdf) | **Main source.** 47 vegetable crops in French. Per pest or disease: active ingredient, **dose per litre of water**, re-entry interval (hours), **pre-harvest interval (days)**, organic options. Trade-name list on p.446-450. |
| [FAREI Guide Agricole 2019, web version](https://farei.mu/apmis/guide/index.html) | Same guide online, but some pest tables have copy errors (see below). Don't use it for data. |
| [Dangerous Chemicals Control Act 2004](https://faolex.fao.org/docs/pdf/mat62529.pdf) and [banned list up to 2015](https://health.uct.ac.za/sites/default/files/media/documents/mauritius_-_banned_pesticides_in_mauritius_as_per_the_dangerous_chemicals_control_act_2004_2015__0.pdf) | Banned and controlled chemicals, for the warning |

**Examples:** see the tomato table in Agriculture basics (taken from the PDF).

**Problems found**
- On the tomato, chilli, potato and cabbage web pages, the pest tables are identical and mention groundnut diseases. They look copied by mistake. **Take every row from the PDF**, checking it page by page.
- The guide is from 2019, so some products may since have been banned or deregistered. Cross-check each one against the banned list.
- No official public list of all registered products was found (a Ministry booklet of recommended substances may exist, see Lead to follow). The demo will state: "Source: FAREI Guide Agricole 2019. Check with FAREI before use."
- FAREI says the information is indicative. Credit FAREI on screen and in the README.

**How the dose calculation works**

*The prototype shows the amount per tank only. Whole-field totals are a next step; see [calculation.md](../architecture/calculation.md) (A13).*

The FAREI guide gives the dose **per litre of water**. Farmers mix in a sprayer tank, so the app works per tank.

| Input | From |
|---|---|
| Crop and problem | Photo diagnosis, confirmed by the farmer |
| Dose per litre, spray interval, pre-harvest days, re-entry hours | `treatments` table, typed from the FAREI PDF with page number |
| Sprayer tank size | Farmer picks (e.g. 16 L backpack sprayer) |
| Field size (next step, not in the prototype) | Farmer enters in arpents, perches or m² |

Calculations, in one PL/SQL function:
1. **Amount per tank** = dose per litre × tank litres. Example: Azoxystrobine 250 SC for early blight on tomato, 1.0 mL/L × 16 L = **16 mL per tank** (FAREI p.436).
2. **Area conversion** (FAREI table, p.viii): 1 arpent = 4,220.87 m², 1 perche = 42.2087 m², 1 hectare = 2.3693 arpents.
3. **Water volume per area** comes from **calibrating the sprayer** (FAREI p.34-39), because it depends on the person and the sprayer. A calibration helper is a next step, not in the prototype:
   - Field crops (cabbage, onion, carrot): spray plain water on a 25 m² patch and enter the litres used. Example: 1.4 L on 25 m² = **560 L per hectare**.
   - Row crops (tomato, potato, beans): spray a measured row, then adjust by canopy width ÷ row spacing. FAREI's potato example: 500 L/ha × 30 cm ÷ 80 cm = **187 L per hectare** (187.5).
4. **Number of tanks** = (litres per hectare × hectares) ÷ tank litres, following FAREI's worked example on p.38-39. If the farmer skips calibration, the app shows only the per-tank amount. **Never guess the water volume.**
5. **Timing:** "Spray again after X days at the earliest", "Do not harvest for Y days" and "Keep people out for Z hours".

The function rounds sensibly, refuses unknown combinations, and every result screen shows the source ("FAREI Guide Agricole 2019, p. N").

Checking it:
- A teammate works out 10 examples by hand from the PDF, and the function must give the same answers.
- Units are stored explicitly (g/L or mL/L), so grams and millilitres are never mixed up.

**How the legal check works**

**Lists found and read** (both published on the [SAPReF resources page](https://health.uct.ac.za/environmental-health-projects/sapref-resources), University of Cape Town)

| List | Contents | Date |
|---|---|---|
| [Banned pesticides in Mauritius, Dangerous Chemicals Control Act 2004](https://health.uct.ac.za/sites/default/files/media/documents/mauritius_-_banned_pesticides_in_mauritius_as_per_the_dangerous_chemicals_control_act_2004_2015__0.pdf) | **73 banned agricultural chemicals**, e.g. DDT, endosulfan, lindane, methamidophos, monocrotophos, phorate, zineb, captafol, carbosulfan | File created 2017 |
| [Agricultural chemicals being phased out by the DCCB](https://health.uct.ac.za/sites/default/files/media/documents/mauritus_hhp_list_of_agricultural_chemicals_being_phased_out_by_the_dccb_0.pdf) | **About 25 chemicals being phased out**, incl. chlorpyrifos, imidacloprid, acetamiprid, thiamethoxam, dimethoate, carbofuran, fipronil, methomyl, profenofos, atrazine | File created Sept 2023 |

The phase-out list has typos and repeats (e.g. "Imadachloprid", "Friponil", methiocarb listed twice), so clean names to their correct spelling when typing them in.

**Other sources**
- **Restricted products:** MCAF's [pesticide catalogue](https://mcafcoop.com/product-category/pesticides/) lists about 60 products. Its [Paraquat 276 SL product page](https://mcafcoop.com/product/paraquat-276-sl/), published 21 May 2024, identifies Paraquat Dichloride 276 g/L, labels it `RESTRICTED PESTICIDE` and says an MSIRI permit is required. That product-specific page is the source for the restricted seed row; it is not a comprehensive register of restricted chemicals.
- **Recommended uses and doses:** FAREI Guide Agricole 2019.
- **No single official list of all registered products** was found. Registration is handled by the Dangerous Chemicals Control Board, and the Use of Pesticides Act 2018 set up a Pesticides Regulatory Office.
- **New rules:** four regulations under the Use of Pesticides Act, including mixing and application rules and pesticide-user certification, were sent for finalisation in October 2026 and are targeted for December 2026 ([article](https://mauritiusranking.com/four-new-pesticide-regulations-introduced-to-tighten-rules-in-mauritius/)). They are not yet in force, but are useful in the pitch: "our app is ready to follow the new rules".

**Statuses in the app**

| Status | Rule | Shown to farmer |
|---|---|---|
| **Banned** | On the 73-chemical banned list | Red: "Banned in Mauritius. Do not use." |
| **Being phased out** | On the DCCB phase-out list | Orange: "Being phased out. Use this alternative instead." |
| **Restricted** | Needs a permit (e.g. paraquat) | Orange: "Permit needed" |
| **Recommended** | In the FAREI guide, in a row a person has checked ([D-38](../decisions/rules.md#d-38-check-my-product-recommends-only-checked-rows)), and on neither list above | Green, with the dose |
| **Unknown** | Not in our data, or only in rows no person has checked | Grey, "Unknown does not mean safe", then "We could not find it on our lists", or, when the reply names a source, "It is in our data but not yet checked by a person" |

**Steps**
1. Type both lists into a `substance_status` table: active ingredient, status, list name, date.
2. Check every FAREI treatment's active ingredient against it. The 2019 guide may recommend chemicals that are now being phased out, such as imidacloprid or chlorpyrifos. Those are not recommended; the app offers a FAREI alternative for the same problem.
3. Add a **"Check my product"** screen: the farmer types the active ingredient from the bottle label and gets the status. A chemical that only an unchecked row names reads Unknown, "in our data but not yet checked", never "not on our lists" and never safe ([D-38](../decisions/rules.md#d-38-check-my-product-recommends-only-checked-rows), [A9](../architecture/screens.md#a9-farmer-screens)).
4. The app recommends only green products, and shows the organic option first when water is nearby.
5. Every result shows its source and date.

**Pitch point:** some of the most common insecticides are on the phase-out list, so a 2019-era recommendation can already be out of date. The app combines the dose guide with the newer lists.

**Scope:** this is a prototype, so cover **3 crops**: tomato, chilli and cabbage. These all appear in the Ministry's residue findings. That's about 4-5 problems and 15-20 rows per crop, all checked against the PDF. Start with tomato and add one crop at a time. See "Prototype scope" in [overview.md](../architecture/overview.md#a11-prototype-scope-what-we-actually-build-by-4-dec) (A1.1).
