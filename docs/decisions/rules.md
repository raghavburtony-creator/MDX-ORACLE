# Decisions: app rules

> **Part of:** [Decision log](README.md) · **Entries:** D-11 to D-18, D-31 to D-35, D-37 to D-39, D-43, Q-03 to Q-13, Q-18 to Q-20 · **Details in:** [user-flow.md](../architecture/user-flow.md) (A3), [photo-ai.md](../architecture/photo-ai.md) (A4), [advice-rules.md](../architecture/advice-rules.md) (A7), [screens.md](../architecture/screens.md) (A9), [security.md](../architecture/security.md) (A12), [expansion.md](../architecture/expansion.md) (A21)

**At a glance**

- **What it is:** App rules D-11 to D-18, D-31 to D-35, D-37 and D-38, plus farmer-flow, identity, report-status and source/verification guardrails.
- **In plain words:** Doses still come only from FAREI and AI never chooses treatment; the farmer app adds four tabs and report follow-up without changing the treatment flow.
- **Related files:** [user-flow.md (A3)](../architecture/user-flow.md) · [advice-rules.md (A7)](../architecture/advice-rules.md) · [screens.md (A9)](../architecture/screens.md) · [calculation.md (A13)](../architecture/calculation.md) · [index](README.md)

```mermaid
flowchart LR
  D["D-11 to D-18, D-31 to D-35, D-37 to D-39, Q-03 to Q-13"] --> A3["A3 flow"]
  D --> A5["A5 symptom search"]
  D --> A7["A7 advice_pkg"]
  D --> A9["A9 screens"]
  D --> A4["A4 photo AI"]
  D --> A12["A12 identity and privacy"]
  D --> A13["A13 dose"]
```

### D-11 Doses come only from the FAREI PDF

**Status:** Accepted. Dose per litre, re-entry hours and pre-harvest days come only from the FAREI Guide Agricole 2019 PDF, never from AI. The FAREI web version has copy errors, so don't use it. Printed page + 7 = PDF page. Detail: [A6](../architecture/database.md), [P5.1](../research/recommendations.md#p51-dosage-data-and-calculation).

### D-12 AI only suggests; the farmer confirms; the database chooses

**Status:** Accepted. Detail: [A3](../architecture/user-flow.md#a3-final-user-flow).

### D-13 Below 75% sure, the app warns "Not sure"

**Status:** Accepted, 28 Nov 2026. The suggestions are still listed. Which score the 75% uses is Q-03. Amended by D-34: the implemented platform response also requires a top-1/top-2 margin and explicit photo states. Detail: [A3](../architecture/user-flow.md#a3-final-user-flow), [A4](../architecture/photo-ai.md#a4-photo-ai).

### D-14 Days to harvest: use the lower end; 14+ counts as 14

**Status:** Decided, 28 Nov 2026 (the user). 3-6 counts as 3. "14+" counts as 14, so products with a longer wait are hidden. Detail: [A7.1](../architecture/advice-rules.md#a71-rules-decided-on-28-nov).

### D-15 Legal filter: hide banned and phased-out, warn on restricted

**Status:** Decided, 28 Nov 2026 (the user). Banned and phased-out products are hidden, and the screen says why. Restricted products are **shown with a "Restricted" warning**. The wording is Q-09. Detail: [A7.1](../architecture/advice-rules.md#a71-rules-decided-on-28-nov).

### D-16 Show one product, the rest behind "More options"

**Status:** Decided, 28 Nov 2026 (the user). How the order is chosen is Q-04. Detail: [A7.1](../architecture/advice-rules.md#a71-rules-decided-on-28-nov).

### D-17 Check my product: the legal status wins

**Status:** Decided, 28 Nov 2026 (the user). Banned > Phasing out > Restricted > Recommended > Unknown. A product FAREI recommends that is being phased out (e.g. acetamiprid) shows "Phasing out". Amended by D-38: "Recommended" needs a checked row. Detail: [A7.1](../architecture/advice-rules.md#a71-rules-decided-on-28-nov).

### D-18 16 m is our cautious trigger, not a legal distance

**Status:** Accepted. The Code of Practice gives no buffer distance in metres; never invent one. 16 m is the widest river reserve (3, 8, 16 m, Forestry Service); never call it a legal spraying distance. Detail: [A3](../architecture/user-flow.md#a3-final-user-flow), [P3](../research/code-of-practice.md).

### Q-03 Which score the 75% rule uses

**Status:** Decided, 29 Nov 2026 (the user). The 75% rule uses the raw score returned by `diagnose()`, not rescaled within the crop: the tested choice (24 of 30 right at 75% or more on the 28 Nov model, `ml/score_photos.py`; 10 of those 69 photos were later found in its training photos, and the 1 Dec model scores 24 of 29).

### Q-04 How the best product is chosen

**Status:** Decided, 29 Nov 2026 (the user). The order is the one `allowed_treatments` returns (`sort_order`, set in `db/02_advice_pkg.sql`); the screen shows the first row that isn't hidden and puts the rest behind "More options" (D-16).

### Q-05 What "0 days to harvest" shows

**Status:** Decided, 29 Nov 2026 (the user). The same rules apply with 0 days. If every product is hidden, the screen says: "Harvest first. Nothing in our data is safe to spray this close to harvest. Contact FAREI."

### Q-06 What "Other" tank size accepts

**Status:** Decided, 29 Nov 2026 (the user). "Other" accepts a whole number of litres from 1 to 50; anything else asks again.

### Q-07 What "None of these" does on the typing path

**Status:** Decided, 29 Nov 2026 (the user). On the typing path, "None of these" opens the tap-the-problem list for the chosen crop. Its "Not sure" leads to "Contact FAREI", with no pesticide. No loop.

### Q-08 When a scan is saved

**Status:** Decided, 29 Nov 2026 (the user). One scan is saved after the farmer's choice: "This one", "None of these" or "Not sure". `chosen_problem_id` is empty for the last two. `demo_flag` is `Y`; no photo is stored (Q-01).

### Q-09 What the "Restricted" warning says

**Status:** Decided, 29 Nov 2026 (the user). The warning reads: "Restricted: a permit is needed to buy or use this. Check with FAREI before use." ([P5.1](../research/recommendations.md#p51-dosage-data-and-calculation) proposed "Permit needed").

### Q-10 Show "you could use X if harvest is N days away"?

**Status:** Decided, 29 Nov 2026 (the user). No extra suggestion. A product hidden for its wait shows the reason with the number of days: "Hidden: needs N days before harvest".

### Q-11 Spray intervals and "Alterner"

**Status:** Decided, 29 Nov 2026 (the user). Show the interval when FAREI gives one ("Repeat every 7-14 days"). "Alterner" shows through the row's `notes`, e.g. Fungus Leaf Control and PF Control 83 taking turns (p.435).

### Q-12 Photos that aren't leaves, and pests chosen under "Spots on leaves"

**Status:** Decided, 29 Nov 2026 (the user). The non-leaf part is superseded by D-37: a leaf-photo gate (#106) is built but switched off for the 4 December prototype. Pests go through "Insects or holes" (typing). D-34 and #60 implement the four-state response and thresholds, but until the gate is enabled the current model has no validated non-leaf detector: `UNSUPPORTED` is returned for crops outside the model or empty model results, not reliably for unrelated photos. The photo hint and 75% warning remain; #72 supplies the farmer-facing wording.

### Q-13 How officers log in to APEX

**Status:** Decided, 29 Nov 2026 (the user). Superseded by D-31. The former prototype dashboard was public; the expanded APEX officer application requires authenticated role-based access. Detail: [A10](../architecture/dashboard.md#a10-officer-dashboard-apex), [A21.11](../architecture/expansion.md#a2111-security-roles-and-production-behaviour).

### D-31 Authenticated officer roles replace the public APEX page

**Status:** Decided, 30 Nov 2026 (repo owner). Supersedes Q-13. Amended by D-39: the one-page residue dashboard (#21) is public. Amended by D-41: the seven-page officer app is dropped; the roles still apply to the officer-only API routes. APEX and officer-only API routes require authentication with the roles OFFICER, DATA_REVIEWER or ADMIN. FARMER is a separate app role; a farmer token cannot access officer routes. An administrator issues officer accounts. Detail: [A10](../architecture/dashboard.md#a10-officer-dashboard-apex), [A21.11](../architecture/expansion.md#a2111-security-roles-and-production-behaviour).

### D-32 Every authoritative record has provenance and verification

**Status:** Decided, 30 Nov 2026 (repo owner). Add a source reference and verification status to authoritative records. Use VERIFIED, UNDER_REVIEW, SUPERSEDED, UNVERIFIED and UNKNOWN. UNKNOWN and UNVERIFIED never mean safe, approved or recommended. Detail: [A21.1](../architecture/expansion.md#a211-provenance-and-verification), [A6](../architecture/database.md#a6-database-design).

### D-34 Photo diagnosis uses confidence, margin and explicit states

**Status:** Decided, 30 Nov 2026 (repo owner). Amends D-13 and extends Q-12 for the platform photo flow. Extended by D-37 (leaf-photo gate, off for the 4 December prototype). The planned response in #60 has one state on every photo diagnosis:
- `SUPPORTED`: top-1 confidence is at least 0.75 **and** top-1 minus top-2 confidence is at least 0.15.
- `AMBIGUOUS`: the top-1/top-2 margin is below 0.15. This takes precedence if the score is also below 0.75.
- `LOW_CONFIDENCE`: top-1 is below 0.75 and the margin is not below 0.15.
- `UNSUPPORTED`: the image is not a leaf photo or its crop is outside the model.

The 0.75 and 0.15 thresholds are assumptions, not validated universal cut-offs. #60 owns the model/API state and held-out evaluation; #72 owns farmer-facing state wording. The state/API implementation is now present, but held-out metrics and reliable non-leaf rejection remain unverified; keep #60 open until its remaining acceptance criteria are met. Detail: [A3](../architecture/user-flow.md#a3-final-user-flow), [A4](../architecture/photo-ai.md#a4-photo-ai), [A9](../architecture/screens.md#a9-farmer-screens), [A21.12](../architecture/expansion.md#a2112-photo-ai-states-and-evaluation).

### D-37 The prototype checks that a photo is a leaf before diagnosis

**Status:** Decided, 30 Nov 2026 (repo owner). **Amended 1 Dec 2026 (repo owner, suggested by Bhantoo): the 4 December prototype ships without the leaf-photo gate.** `LEAF_GATE_ENABLED` stays off, because the team has no non-leaf photos and the dataset, validation-chosen cut-off, held-out results and VM measurements cannot be finished before the Wed 2 Dec feature freeze. The pitch states this gap. A non-leaf photo can therefore still get a confident wrong problem; `UNSUPPORTED` is returned only for a crop outside the model or an empty model result (D-34). The demo uses real tomato leaf photos tested beforehand. The gate code, the switch and #106's acceptance criteria stay as designed; the gate is enabled only after #106's criteria are met. Supersedes the non-leaf part of Q-12; extends D-34. The design adds a separate leaf-photo gate before the crop model (#106, parent #104). A photo the gate rejects returns `UNSUPPORTED` and the crop model is not called; high crop-model confidence never counts as proof of a leaf. The gate is a frozen zero-shot CLIP image model with fixed leaf and non-leaf prompts (method from a public repo, no code copied), or a small MobileNet if CLIP is too slow on the VM. Its cut-off is chosen on validation photos only and reported once on held-out photos, with false-accept and false-reject rates per crop; claims stay within what the held-out set shows. The gate integration and `LEAF_GATE_ENABLED` switch are part of #106 (default off); the gate is enabled for the demo only if held-out results pass #106's acceptance criteria. When enabled, a missing model fails closed in production (D-33). The gate does not detect crops outside the model; that stays with D-34. The pest route in Q-12 ("Insects or holes", typing) is unchanged. Detail: [A4](../architecture/photo-ai.md#a4-photo-ai), [A21.12](../architecture/expansion.md#a2112-photo-ai-states-and-evaluation).

### D-35 Farmer app adds report follow-up, not a new chemical workflow

**Status:** Decided, 30 Nov 2026 (repo owner). The farmer app has four tabs: Home, Report, My Reports and Help. Report reuses A3's existing crop → problem → confirmation → three taps (only when a FAREI spray treatment exists) → result/advice flow. The other tabs add context, help and report follow-up only; they never add another pesticide, dose, mixing or application workflow. The existing A7 amount-per-tank result remains exactly as A1 and A7 specify. The prototype uses no accounts or phone-number sign-in. Under #77, the phone creates a 128-bit random key on first open, keeps it in IndexedDB and exchanges it for a FARMER token; report ownership is stored as a hash. Raw keys and tokens are never logged. A new phone or cleared browser data creates a new key; reports are not recoverable in the prototype. Use only #65's statuses and the farmer wording in A9; “Checked by an officer” is reserved for VERIFIED. A reply is allowed only while a report is NEEDS_INFO and stays on the same report (#78). “Sent” appears only after the server confirms the report, never for a local draft (#81). Detail: [A3](../architecture/user-flow.md#a3-final-user-flow), [A9](../architecture/screens.md#a9-farmer-screens), [A12](../architecture/security.md#a12-security-and-privacy), [A21.13](../architecture/expansion.md#a2113-farmer-app-shell-and-report-follow-up).

### D-38 Check my product recommends only checked rows

**Status:** Decided, 30 Nov 2026 (Bhantoo). Amends D-17. "Check my product" answers "Recommended" only when a treatment row marked VERIFIED has the chemical; a chemical found only in unchecked rows answers "Unknown", with that row's verification status. The legal lists win as before and block **whatever their own verification status**. Treatment advice still shows unchecked rows, each carrying its status ([#58](https://github.com/raghavburtony-creator/MDX-ORACLE/issues/58)). The match is by chemical, so a brand holding a checked chemical reads "Recommended" although `trade_names` rows have no status of their own. Detail: [A7.1](../architecture/advice-rules.md#a71-rules-decided-on-28-nov), [A21.1](../architecture/expansion.md#a211-provenance-and-verification).

### D-39 The one-page residue dashboard is public

**Status:** Decided, 30 Nov 2026 (suggested by Bhantoo, accepted by Raghav). Amends D-31 for the one-page residue dashboard of #21 only. That page needs no sign-in and shows Ministry residue results only: the monthly chart, the pesticide/crop chart and the alphabetical locality table. The optional DEMO DATA region (`v_apex_demo_reports`) is not on the public page. The APEX parsing schema is `analytics_ro` (#67), never `CROPAPP`, with SELECT only on the three Ministry `v_apex_*` views; until it exists the app stays private. Amended by D-41, 1 Dec 2026: this is the only dashboard; the seven-page officer app (#73) is dropped. D-31 still applies to the officer-only API routes and farmer-versus-officer separation. Detail: [A10](../architecture/dashboard.md#a10-officer-dashboard-apex).


### D-43 Farmers see every officer note on their own report

**Status:** Decided, 1 Dec 2026 (repo owner; suggested by Bhantoo on PR #137). For the 4 December build, the My Reports timeline shows every `report_reviews.notes` value to the farmer who owns the report. Officers therefore write notes for the farmer and never put internal remarks in that field. A separate `farmer_note` column is not built (D-42). Detail: [A8](../architecture/endpoints.md), [A9](../architecture/screens.md#a9-farmer-screens).

### Q-18 Where the symptom sentences come from

**Status:** Decided, 29 Nov 2026 (Bhantoo). The symptom sentences are written in our own words from the sources linked in `data/symptoms.csv`, because FAREI p.451-473 has only photo captions. Doses still come only from FAREI (D-11). Detail: [A5](../architecture/text-ai.md), [A6](../architecture/database.md#a6-database-design).

### Q-19 Typed symptoms for a crop with no data yet

**Status:** Decided, 29 Nov 2026 (the user). When the database has no symptom data for the chosen crop (`advice_pkg` error -20006; only tomato is loaded so far), `/api/symptoms` answers 200 with no matches and `"fallback": "tap_list"`, the same as when the search isn't set up (-20007). The farmer sees the tap-the-problem list, never an error. This replaces the 422 in issue #8's test case 6, so the screens need one fallback path, not two. Detail: [A8](../architecture/endpoints.md).

### Q-20 Where the no-pesticide advice text comes from

**Status:** Decided, 29 Nov 2026 (the user). `allowed_treatments` returns no advice text, so the backend reads the reply's `advice` from `problems.non_chem_advice`: FAREI text typed in `data/problems.csv`, with its page. It is never written by AI (D-11). For a virus, healthy leaf or a problem with no FAREI pesticide, the result screen shows this text instead of products. Detail: [A8](../architecture/endpoints.md).