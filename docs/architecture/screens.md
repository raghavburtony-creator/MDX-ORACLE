# Farmer screens

> **Part of:** [Architecture spec](README.md) · **Sections:** A9 · **Implements:** [D-05](../decisions/scope.md), [D-13, D-16, D-34](../decisions/rules.md) · **Read with:** [user-flow.md](user-flow.md) (A3), [photo-ai.md](photo-ai.md) (A4), [endpoints.md](endpoints.md) (A8), [uml/08](../uml/08-activity-farmer-flow.md)

**At a glance**

- **What it is:** The farmer screens (A9).
- **In plain words:** Four phone-first prototype screens; confidence-state, source-verification and report changes are planned in #72.
- **Related files:** [user-flow.md (A3)](user-flow.md) · [endpoints.md (A8)](endpoints.md) · [uml/08 activity](../uml/08-activity-farmer-flow.md) · [agriculture.md (P2.6 safety)](../research/agriculture.md) · [decisions: rules](../decisions/rules.md)

```mermaid
flowchart LR
  I["Install hint or installed PWA"] --> S1["1 Crop and problem"]
  S1 --> S2["2 Three taps"]
  S2 --> S3["3 Result: product, amount, waits, safety, source"]
  S4["4 Check my product"]
  O["No signal: no advice shown"] -.-> S1
```

## A9 Farmer screens

1. Crop and problem:
   - Before the crop choices, show a small install hint while the app is running in a browser. Hide it in standalone mode. Android may show the install prompt; iPhone instructions use Share, then Add to Home Screen.
   - Choose a crop. A crop without checked rows in `data/problems.csv` is disabled with "Coming soon".
   - "Spots on leaves" offers camera, upload or typing; "Insects or holes" opens typing. Photo hint: one leaf, close up, plain background.
   - Confirm shows up to three suggestions with descriptions and credited example photos where available. Below 75% it keeps the suggestions visible with the "Not sure" warning.
   - "None of these" after a photo opens typing; after typing, or when the backend replies `fallback: tap_list`, it opens the crop's tap-the-problem list. "Not sure" always shows Contact FAREI and no pesticide.
2. Three taps:
   - This screen opens only for a confirmed problem with a FAREI spray treatment. Healthy plants show "No spray needed." locally; problems with no FAREI treatment show "No FAREI treatment listed. Contact FAREI." locally. Neither makes an API request. Virus problems skip the taps but request authoritative non-chemical advice from `POST /api/recommend` using neutral required fields only; if advice is empty or the request fails, show "Contact FAREI for non-chemical steps." with "Start again."
   - Tank size is 16 L, 20 L, or "Other". Other accepts a whole number from 1 to 50 litres and asks again for anything else.
   - Days to harvest are 0, 1-2, 3-6, 7-13 or 14+. The screen sends the lower end: 0, 1, 3, 7 or 14.
   - Water within 16 m (about 20 steps) is Yes, No or Not sure. It sends `yes`, `no` or `not_sure`; the screen states that 16 m is a cautious trigger, not a legal spraying distance.
   - After all three answers, the screen sends `problem_id`, `tank_litres`, `days_to_harvest` and `water_nearby` to `POST /api/recommend` in the A8 shape.
3. Result: treatment cards (intervals and "taking turns" notes shown), hidden products with the reason ("Hidden: needs N days before harvest", "being phased out"), the restricted warning, amount per tank, "spray until evenly wet, not dripping" and "refill and add the same amount for a bigger field", waiting times, safety steps (p.29-31), source page, and "Source: FAREI Guide Agricole 2019. Check with FAREI before use. The product label overrides the app."
4. Check my product.

**Offline:** the installed app shell opens to **“No signal. Advice needs the internet so it is always up to date.”** with a Try again button. Losing the network replaces any visible result, and the service worker never handles or stores `/api/*` responses. The shell, styles, scripts and icons may be cached; agricultural advice may not.

The service worker activates a newly built shell as soon as its files are ready and removes the
previous version's shell cache. An already open page remains safe because advice is never cached;
the next navigation or app open uses the new shell.

**Officer link:** the footer shows **“For officers: residue results”** only when `VITE_APEX_OFFICER_URL` was set for the frontend build.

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
