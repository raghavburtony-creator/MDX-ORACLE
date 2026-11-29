# Official Pesticides Code of Practice

> **Part of:** [Research](README.md) · **Sections:** P3 · **Implements:** [D-18](../decisions/rules.md) · **Read with:** [agriculture.md](agriculture.md) (P2)

**At a glance**

- **What it is:** What the official Pesticides Code of Practice says (P3).
- **In plain words:** It gives no spraying distance in metres, so the app's 16 m warning is our own cautious trigger, never a legal distance.
- **Related files:** [agriculture.md (P2)](agriculture.md) · [decisions: rules (D-18)](../decisions/rules.md) · [user-flow.md (A3)](../architecture/user-flow.md)

```mermaid
flowchart LR
  C["Code of Practice"] --> N["No buffer distance in metres"]
  N --> D["D-18: 16 m is our cautious trigger"]
  D --> A["Water question in the three taps"]
```

## P3 Official Pesticides Code of Practice (Ministry rules, read in full)

Issued by the **Pesticides Regulatory Office, Ministry of Agro Industry and Food Security** ([PDF](https://agriculture.govmu.org/Documents/Report/Pesticides%20Code%20of%20Practice%20(1).pdf), 25 pages, undated, written after the Use of Pesticides Act came into force in Sept 2018). It mostly agrees with FAREI (rinse water differs, see rule 8 above) and adds these points:

| Rule (section) | What the app does |
|---|---|
| Use pesticides only when needed and no other control works; non-chemical methods first (3.1-3.3) | Shows non-chemical advice first |
| Use only approved pesticides and follow the label (4.11) | Legal filter; "label overrides the app" note |
| Residues above the legal limit break the Food Act and the Use of Pesticides Act (1.8) | Pitch: correct dose and waiting time keep farmers legal |
| Professional users must by law be trained; contact FAREI for training (2.1-2.2) | Link to FAREI training on the safety screen |
| **Keep an untreated buffer zone** next to waterways, ponds, wetlands and ditches (4.12, 4.15, 4.16). **No distance in metres is given.** | Water warning says "leave an unsprayed strip next to the water"; no invented distance |
| Don't mix, fill or load near waterways, ditches, drains or boreholes (4.2, 4.16) | Part of the water warning |
| Don't spray when the weather will carry spray away (4.8) | Covered by FAREI's safety steps on the result; no separate weather reminder |
| Rinse containers 3 times, each with 10-20% of the container volume, and pour the rinse water into the sprayer (4.3, 5.4) | After-spraying checklist |
| Put rinsed containers in the Ministry's **pesticide cages** in each locality (5.4) | After-spraying checklist |
| Mixing two products: add in this order: water-soluble bags, granules (WG), powders (WP), suspensions (SC), emulsions (EC), then adjuvants (4.4) | Shown only if two products are mixed |
| Bees: tell beekeepers, take care when crops flower, spray in the evening (4.9, 4.12) | Not in the prototype |
| Extra care near homes, schools, hospitals and organic farms; warn neighbours and put up a notice (3.11, 4.11) | Reminder on every result |
| **Keep a record of every treatment:** date and time, pesticide, notices given, how well it worked (6.2) | Next step, not in the prototype: a spray diary |
| Keep emergency numbers displayed (3.7); see a doctor after exposure (3.5, 4.10) | Emergency numbers on the safety screen |
| Laws listed: Food Act 1998, Environment Protection Act 2002, Dangerous Chemicals Control Act 2004, Occupational Health and Safety Act 2015, Use of Pesticides Act 2018 (1.7) | README and slide 1 |

PRO contact (on the cover): Réduit, tel. 401 2800.
