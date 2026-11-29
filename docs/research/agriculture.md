# Agriculture basics for the team

> **Part of:** [Research](README.md) · **Sections:** P2–P2.7 · **Read with:** [../architecture/glossary.md](../architecture/glossary.md) (A19, key terms), [code-of-practice.md](code-of-practice.md) (P3)

**At a glance**

- **What it is:** Farming basics for the team, from the FAREI guide (P2).
- **In plain words:** Pesticide types, what a crop chapter contains, the FAREI rules the app must follow, and the safety screen.
- **Related files:** [glossary.md (A19)](../architecture/glossary.md) · [code-of-practice.md (P3)](code-of-practice.md) · [database.md (A6)](../architecture/database.md) · [screens.md (A9)](../architecture/screens.md)

```mermaid
flowchart LR
  F["FAREI crop chapter"] --> P["Problems"]
  F --> T["Treatments: dose, waits"]
  F --> S["Safety steps p.29-31"]
  P --> DB["database tables"]
  T --> DB
  S --> UI["Result screen"]
```

## P2 Agriculture basics for the team

Everything here comes from the **FAREI Guide Agricole 2019 PDF** unless marked otherwise. Page numbers are the printed ones; in the PDF file, add 7 (e.g. printed p.27 is PDF page 34).

The key terms table is in the [glossary](../architecture/glossary.md) (A19).

### P2.1 Types of pesticide (p.27)
Insecticide (insects), acaricide (mites), fungicide (fungi), herbicide (weeds), nematicide (soil worms), rodenticide (rats), molluscicide (snails).

### P2.2 What a crop chapter contains (tomato, p.425-437)
- **Risk periods:** which pests and diseases appear at which month after planting. (The app does not ask the crop's age; see [overview.md](../architecture/overview.md#a1-what-we-are-building), A1.)
- **Biological products table:** pest, product, ingredient, dose per litre, re-entry hours, pre-harvest days.
- **Chemical products table:** same columns. Diseases also have the spray interval.
- **Problems with no spray cure:** viruses (ToMV, TYLCV: remove plants, control whitefly), bacterial wilt (crop rotation, clean water), blossom end rot (a water and calcium problem, not a disease) (p.436-437).

Example rows (tomato):
| Problem | Type | Ingredient | Dose/L | Re-entry | Pre-harvest |
|---|---|---|---|---|---|
| Fruit caterpillar | Biological | Bacillus thuringiensis (Dipel) | 2.0 g | 4 h | 1 day |
| Fruit caterpillar | Chemical | Indoxacarbe 30 WG | 0.25 g | 24 h | 3 days |
| Whitefly | Chemical | Flonicamide 50 WG | 0.2 g | 12 h | 2 days |
| Early blight | Chemical | Azoxystrobine 250 SC | 1.0 mL | 24 h | 3 days |

### P2.3 Rules from FAREI the app must follow
1. **No preventive spraying against insects or mites.** Treat only when pests are present (p.32, p.428). Some diseases may be treated preventively in risk periods (e.g. late blight schedule, p.435).
2. **Pesticides are a last resort** (p.32). Show non-chemical advice first.
3. **Exact dose only:** too low doesn't work and builds resistance; too high burns the crop and leaves residues (p.29, p.34).
4. **Don't repeat the same product or the same family** in consecutive treatments (p.33, p.428). Next step, not in the prototype: record the last spray and suggest a different family.
5. **Weather:** don't spray in wind, rain or heat; spray early morning or late afternoon (p.30, p.32-33). Sulphur: not above 28 °C (p.433).
6. **Protective gear:** raincoat, gloves, boots, goggles, mask (p.29-30).
7. **Mixing:** fill the sprayer half with water, add the product, then top up. Don't mix with fertilisers. Never prepare more than needed (p.29).
8. **After spraying:** wash equipment away from rivers; rinse containers 3 times, spray the rinse water on wild vegetation, pierce containers, never reuse them. Store pesticides outside the home, locked (p.30-31). **Rinse water differs:** the Ministry's Code of Practice (below) says to put it in the sprayer. The app follows the Ministry's code, which is newer.
9. **Harvest and entry:** respect pre-harvest and re-entry times, put up warning signs, warn neighbours (p.33).

### P2.4 Products that need cross-checking
The 2019 guide recommends some ingredients that are now on the 2023 DCCB phase-out list, e.g. **acétamipride** (aphids and whitefly on tomato) and **lufénuron** (fruit caterpillar). The app hides these and offers the other FAREI options for the same problem.

### P2.5 Other things worth knowing
- **Trade names:** p.446-450 maps trade names to ingredients and families (e.g. Karaté Zeon = lambda-cyhalothrin), so "Check my product" can accept brand names too.
- **Pest and disease photos:** p.451-473 show common Mauritian pests and diseases, with only photo captions as text, so our symptom sentences come from other fact sheets (links in `data/symptoms.csv`). Use the photos as test references, but credit FAREI and don't republish them.
- **Language:** the guide is French. The team translates rows when entering data, and keeps the French names so they match bottle labels.
- **MauriGAP:** a Mauritian good-farming certification mentioned in the preface. Worth one line in the pitch.
- **Disclaimer:** FAREI says its information is indicative (p.vii). Show a similar note in the app.

### P2.6 Safety screen
- Emergency: **SAMU 114** or **999** ([UK travel advice](https://gov.uk/foreign-travel-advice/mauritius/health)). No Mauritian poison centre was found. Confirm the numbers before the demo.
- Show gear, mixing and after-spraying steps from FAREI p.29-31 on every result.
- Bees: the guide's preface stresses protecting bees and pollinators, so spraying early morning or late afternoon also helps them.
- The product label always overrides the app (FAREI p.446).

### P2.7 Common problems by crop (for choosing the 3-5 demo crops)
- **Tomato:** most data in the guide; leaf miner, whitefly, fruit caterpillar, early and late blight, bacterial wilt, fruit fly ([FAREI annual report 2024-25](https://farei.mu/farei2021/wp-content/uploads/2026/06/AR_2024-2025_Final_Web.pdf)).
- **Cabbage:** diamondback moth (a major pest), leaf caterpillar, black rot.
- **Chilli, potato, onion:** check their chapters (p.364, p.392, p.321).
