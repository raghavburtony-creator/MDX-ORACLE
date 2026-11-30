# Farmer screens

> **Part of:** [Architecture spec](README.md) · **Sections:** A9 · **Implements:** [D-05](../decisions/scope.md), [D-13, D-16](../decisions/rules.md) · **Read with:** [user-flow.md](user-flow.md) (A3), [endpoints.md](endpoints.md) (A8)

**At a glance**

- **What it is:** The farmer screens (A9).
- **In plain words:** Four screens, phone first: crop and problem, three taps, the result with all safety lines, and Check my product.
- **Related files:** [user-flow.md (A3)](user-flow.md) · [endpoints.md (A8)](endpoints.md) · [uml/08 activity](../uml/08-activity-farmer-flow.md) · [agriculture.md (P2.6 safety)](../research/agriculture.md) · [decisions: rules](../decisions/rules.md)

```mermaid
flowchart LR
  S1["1 Crop and problem"] --> S2["2 Three taps"]
  S2 --> S3["3 Result: product, amount, waits, safety, source"]
  S4["4 Check my product"]
```

## A9 Farmer screens

1. Crop and problem:
   - Choose a crop. A crop without checked rows in `data/problems.csv` is disabled with "Coming soon".
   - "Spots on leaves" offers camera, upload or typing; "Insects or holes" opens typing. Photo hint: one leaf, close up, plain background.
   - Confirm shows up to three suggestions with descriptions and credited example photos where available. Below 75% it keeps the suggestions visible with the "Not sure" warning.
   - "None of these" after a photo opens typing; after typing, or when the backend replies `fallback: tap_list`, it opens the crop's tap-the-problem list. "Not sure" always shows Contact FAREI and no pesticide.
2. Three taps: tank size (16 L, 20 L, or "Other": 1 to 50 litres), days to harvest, water within 16 m.
3. Result: treatment cards (intervals and "taking turns" notes shown), hidden products with the reason ("Hidden: needs N days before harvest", "being phased out"), the restricted warning, amount per tank, "spray until evenly wet, not dripping" and "refill and add the same amount for a bigger field", waiting times, safety steps (p.29-31), source page, and "Source: FAREI Guide Agricole 2019. Check with FAREI before use. The product label overrides the app."
4. Check my product.

Emergency numbers (SAMU 114 or 999: confirm before the demo) and the PRO contact appear on the result screen. English only.

Example photos must be our own or openly licensed with credit, never FAREI's.
