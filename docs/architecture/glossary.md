# Glossary

> **Part of:** [Architecture spec](README.md) · **Sections:** A19 · **Read with:** [../research/agriculture.md](../research/agriculture.md) (P2), [calculation.md](calculation.md) (A13, "Words used")

**At a glance**

- **What it is:** Key terms used across the docs (A19).
- **In plain words:** Plain explanations of the farming and pesticide words, such as pre-harvest interval and re-entry time.
- **Related files:** [agriculture.md (P2)](../research/agriculture.md) · [calculation.md (A13)](calculation.md)

```mermaid
flowchart LR
  F["FAREI guide"] --> T["Terms: dose per litre, harvest wait, re-entry hours"]
  T --> A["Used by the app and the docs"]
```

## A19 Key terms

| Term (French in guide) | Meaning |
|---|---|
| Matière active (active ingredient) | The chemical that does the work, e.g. Mancozeb. Banned lists use these names. |
| Nom commercial (trade name) | Brand on the bottle, e.g. "Dithane M45" contains Mancozeb. One ingredient, many brands (p.28). |
| Formulation | Code after the name: EC, SC, WP, WG, WDG, SP, CS = liquid or powder type. Liquids are dosed in mL, powders in g. |
| Dosage par litre d'eau | Amount of product per litre of water. This is FAREI's main dose unit. |
| Bouillie | The spray mix (water + product). |
| Délai avant récolte (pre-harvest interval) | Days to wait after spraying before harvesting. |
| Délai de ré-entrée (re-entry interval) | Hours before people can safely enter the field. |
| Intervalle d'application | Minimum days between two sprays (diseases). |
| Groupe (chemical family) | Products in the same family work the same way. Rotating families prevents resistance (p.446-450). |
| Produit biologique | Natural or biological product, e.g. neem, Bt. Marked * if certified organic. |
| Lutte intégrée (integrated pest management) | Use cultural, biological and physical methods first; chemicals as last resort (p.14). |
| Pesticide residue | The small amount of pesticide left on produce. The Ministry's test reports say which pesticides were found and how much. |
| LMR (maximum residue limit) | Legal maximum pesticide left on food, set under the Use of Pesticides Act 2018. |
| Farmer report | A farmer-confirmed evidence record with a private photo, crop/problem, description and location precision. It starts as `NEW` and is reviewed by an authenticated officer. |
| Report review | An officer decision recorded with reviewer, timestamp, previous status, decision and notes. `review_pkg` enforces the allowed status transitions. |
| Location precision | The declared accuracy of a report location. This report endpoint accepts `LOCALITY` or `UNKNOWN`; it does not collect GPS coordinates. |
