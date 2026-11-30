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
2. Three taps:
   - This screen opens only for a confirmed problem with a FAREI spray treatment. Virus, healthy and no-treatment problems skip it and go directly to the `advice` returned by `POST /api/recommend`; the required tank, harvest and water fields use neutral placeholders only to fetch `problems.non_chem_advice`, never to calculate or display a treatment.
   - Tank size is 16 L, 20 L, or "Other". Other accepts a whole number from 1 to 50 litres and asks again for anything else.
   - Days to harvest are 0, 1-2, 3-6, 7-13 or 14+. The screen sends the lower end: 0, 1, 3, 7 or 14.
   - Water within 16 m (about 20 steps) is Yes, No or Not sure. It sends `yes`, `no` or `not_sure`; the screen states that 16 m is a cautious trigger, not a legal spraying distance.
   - After all three answers, the screen sends `problem_id`, `tank_litres`, `days_to_harvest` and `water_nearby` to `POST /api/recommend` in the A8 shape.
3. Result: treatment cards (intervals and "taking turns" notes shown), hidden products with the reason ("Hidden: needs N days before harvest", "being phased out"), the restricted warning, amount per tank, "spray until evenly wet, not dripping" and "refill and add the same amount for a bigger field", waiting times, safety steps (p.29-31), source page, and "Source: FAREI Guide Agricole 2019. Check with FAREI before use. The product label overrides the app."
4. Check my product.

Emergency numbers (SAMU 114 or 999: confirm before the demo) and the PRO contact appear on the result screen. English only.

Example photos must be our own or openly licensed with credit, never FAREI's.
