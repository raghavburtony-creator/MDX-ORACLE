# Farmer screens

> **Part of:** [Architecture spec](README.md) · **Sections:** A9 · **Implements:** [D-05](../decisions/scope.md), [D-13, D-16, D-34](../decisions/rules.md) · **Read with:** [user-flow.md](user-flow.md) (A3), [photo-ai.md](photo-ai.md) (A4), [endpoints.md](endpoints.md) (A8), [uml/08](../uml/08-activity-farmer-flow.md)

**At a glance**

- **What it is:** The farmer screens (A9).
- **In plain words:** Four phone-first prototype screens; confidence-state, source-verification and report changes are planned in #72.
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

### Planned trust-state and report changes (#60 and #72)

The current prototype screens use the 75% “Not sure” warning and do not receive a photo `state`. Once #60 adds the state field, #72 updates the farmer screens as follows:

- SUPPORTED candidate: use the heading **“Possible issue”**; never say “definite” or “definitely”.
- LOW_CONFIDENCE or AMBIGUOUS: show **“Not sure”** and keep up to three candidates available for farmer confirmation.
- UNSUPPORTED: show **“We can't recognise this photo”** and offer typing instead.
- Every treatment result shows its source and whether it has been checked, e.g. “Source: FAREI Guide Agricole 2019, p.N · Checked / Not yet checked”.
- The optional “Send report to an officer” flow sends a farmer-confirmed report to `/api/farmer-reports` with locality-level location only; no GPS by default.

These are target behaviours owned by #72, not claims about the current prototype.

Emergency numbers (SAMU 114 or 999: confirm before the demo) and the PRO contact appear on the result screen. English only.

Example photos must be our own or openly licensed with credit, never FAREI's.
