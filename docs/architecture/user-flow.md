# Final user flow

> **Part of:** [Architecture spec](README.md) · **Sections:** A3 · **Implements:** [D-05](../decisions/scope.md), [D-12 to D-18, D-34, D-35](../decisions/rules.md) · **Read with:** [photo-ai.md](photo-ai.md) (A4), [screens.md](screens.md) (A9), [advice-rules.md](advice-rules.md) (A7), [security.md](security.md) (A12), [expansion.md](expansion.md) (A21), [uml/05](../uml/05-sequence-photo.md), [uml/08](../uml/08-activity-farmer-flow.md)

**At a glance**

- **What it is:** The official farmer flow (A3), including the four-tab shell and the report-follow-up loop.
- **In plain words:** The Report tab keeps the existing FAREI treatment flow; Home, My Reports and Help add context and follow-up, not a second chemical workflow.
- **Related files:** [screens.md (A9)](screens.md) · [advice-rules.md (A7)](advice-rules.md) · [security.md (A12)](security.md) · [expansion.md (A21)](expansion.md) · [uml/08 activity](../uml/08-activity-farmer-flow.md) · [decisions: rules](../decisions/rules.md) · [README How it works](../../README.md)

```mermaid
flowchart LR
  TABS["Home · Report · My Reports · Help"] --> HOME["Home: context and latest report"]
  TABS --> REPORT["Report: existing A3 crop-to-result flow"]
  TABS --> MINE["My Reports: status and timeline"]
  TABS --> HELP["Help: verified information and support"]
  REPORT --> RESULT["FAREI result or advice only"]
  RESULT --> SEND["Optional farmer-confirmed report"]
  SEND --> MINE
  MINE -->|NEEDS_INFO only| REPLY["Reply on the same report"]
  REPLY --> MINE
```

## A3 Final user flow

**Farmer opens app → shows or describes the problem → confirms it → taps 3 answers → gets the treatment.**

```
1. CHOOSE CROP
   [Tomato]    [Chilli]    [Cabbage]
                              |
2. WHAT DO YOU SEE?           |
          +-------------------+-------------------+
          |                                       |
   Spots on leaves                         Insects or holes
          |                                       |
   Take or upload a photo (or type)        Type what you see
   PHOTO AI suggests                       TEXT AI finds matches
          |                                       |
   Current prototype: top-1 at least 75% sure?                             |
     |          |                                 |
    yes         no: "NOT SURE" warning            |
     |              [Try another photo] --> back to photo
     |              [Describe it instead] ------->|
     |              or compare the suggestions    |
     |               |                            |
     +---------------+--------+-------------------+
                              |
3. CONFIRM    up to 3 problems, each with example photo + description
                              |
          +-------------------+-------------------+
          |                   |                   |
     "This one"        "None of these"       "Not sure"
          |              type again          Contact FAREI
          |                                  NO PESTICIDE
          |
   Is there a spray for it?
          |
          +-- virus or healthy ------------> Advice only, NO SPRAY
          +-- no FAREI treatment ----------> Contact FAREI
          |
         yes
          |
4. THREE TAPS
   Tank:               [16 L]  [20 L]  [Other]
   Days to harvest:    [0]  [1-2]  [3-6]  [7-13]  [14+]
   Water within 16 m
   (about 20 steps)?   [Yes]  [No]  [Not sure]
          |
5. DATABASE CHECKS
   - hides banned and phased-out products, and says why
   - hides products that need a longer wait before harvest
   - water "yes" or "not sure": biological first + water warning
          |
   Anything left? -- no ---> "No safe option in our data. Contact FAREI."
          |
         yes
          |
6. RESULT
   Treatment, amount per tank, waiting times, safety advice, FAREI page

ALSO IN THE APP
   Farmer tabs: Home | Report | My Reports | Help
   My Reports: own reports, status timeline, reply only for NEEDS_INFO
   Farmer:   Check my product --> Banned / Phasing out / Restricted /
                                  Recommended / Unknown
   Officer:  APEX dashboard ----> Ministry residue test results

WHO BUILDS WHAT (roles in roles.md, A16)
   Screens     what the farmer sees in steps 1 to 6
   Backend     connects the screens, photo AI and database
   Photo AI    step 2, photos (model trained)
   Database    text AI, step 5, amounts, check my product
   Cloud       server, deployment, APEX dashboard
```

### Farmer app shell and report follow-up (D-35; target in #77–#82)

The planned farmer PWA has four bottom tabs:

- **Home:** a report action, latest report or empty state, and slots for weather and notices.
- **Report:** the existing flow below, unchanged. The farmer confirms the problem before any optional report is submitted.
- **My Reports:** the farmer's own reports, with status history and an officer reply; a reply form appears only while the status is NEEDS_INFO.
- **Help:** verified crop information, approved documents, FAQs and support. UNKNOWN or UNVERIFIED material is never presented as official.

The prototype has no account, phone number or OTP sign-in. Issue #77 creates a 128-bit random key on first open, stores it in IndexedDB and exchanges it for a FARMER token. The backend stores an owner hash and filters farmer records by that identity. A new phone or cleared browser data creates a new key; reports from the old key cannot be recovered in this prototype. This is a planned contract, not a claim that #77 is already implemented.

The report loop is: farmer-confirmed report submission (#72) → owner-scoped list and detail with a status timeline (#78) → reply on that same report only when NEEDS_INFO → officer review continues under #65 and #73. The status names and farmer-facing wording are fixed in [A9](screens.md#a9-farmer-screens). The app says “Sent” only after the server confirms creation; a local draft is not a sent report (#81).

**Gap analysis: farmer-app plan to tickets**

| Plan capability | Existing issue or child ticket |
|---|---|
| Report screen, AI state/source wording and optional report submission | #72; it uses the report schema and review flow in #65, with saved scans from #13 |
| Installable PWA, camera and network/offline shell | #38 |
| Photo upload compression | #40 |
| Report records, status transitions and officer review | #65 |
| Device-held farmer identity and owner-scoped access | #77 |
| Idempotent report creation, My Reports list/detail, timeline and reply API | #78 |
| Four-tab shell, Home entry point and EN/FR wording files | #79 |
| My Reports list/detail, NEEDS_INFO reply form, update badge and optional web-push note | #80 |
| Offline text drafts and send-when-ready queue | #81 |
| Home context, notices, Help, My crops and dated notes | #82, reusing weather #70, sources/knowledge #58 and #64, and crop profiles/fields #61 |
| Locality views and map | #62 |
| Officer report-review pages | #73 |
| End-to-end integration tests | #74 |

These tickets describe the planned build order and ownership; they do not mean those features are already deployed. The farmer-app additions add no new chemical workflow: product choice, legal filtering, dose per tank and waiting times stay in the existing FAREI result flow (D-11, D-12, D-35).

### Photo-state extension (planned under #60 and #72; not in the current code)

The current `ml/diagnose.py` returns ranked suggestions with confidence only; it does not return a `state`, detect unsupported leaf photos, or apply a top-1/top-2 margin. The current farmer flow uses the existing 75% warning.

D-34 defines the later response: SUPPORTED requires top-1 confidence ≥0.75 and a top-1/top-2 margin ≥0.15; AMBIGUOUS means margin <0.15 (takes precedence when both conditions are low); LOW_CONFIDENCE means top-1 <0.75 when the margin is not below 0.15; UNSUPPORTED means a non-leaf image or crop outside the model. These thresholds are assumptions, not proven cut-offs.

Issue #60 adds the model/API states and held-out evaluation. Issue #72 updates the screens: “Possible issue” for candidates, “Not sure” for LOW_CONFIDENCE and AMBIGUOUS, and “We can't recognise this photo” for UNSUPPORTED. Do not describe those states as implemented until the child issues land.

**Rules**
- AI only suggests the problem. The farmer confirms. The database chooses products and amounts.
- **No questions when there is nothing to calculate:** for a virus, a healthy plant or a problem with no FAREI treatment, go straight from confirm to the advice.
- **75%:** below it, the screen says "Not sure. Add a closer photo or describe the symptoms" and still lists the suggestions. The farmer can take or upload another photo, describe the problem, or compare the suggestions and pick one; "Not sure" leads to FAREI with no pesticide. On 69 tomato test photos, answers at 75% or more were right 24 of 30 times; below it, 12 of 39.
- **Days to harvest:** use the lower end of the range (3-6 counts as 3). Hide products whose pre-harvest wait is longer.
- **Water (yes or not sure):** biological options first, and "Leave an unsprayed strip next to the water. Don't mix or fill your sprayer near it. River reserves are 3 to 16 m on each bank." The 16 m trigger is **our cautious choice**, based on the widest river reserve ([Forestry Service](https://forestry.govmu.org/Pages/River-reserves.aspx), Forests and Reserves Act 1983; page read, Act not read). It is not a legal spraying distance, and the Code of Practice gives none.
- **No crop age question:** see "What we are building".
- **Legal filter:** banned and phased-out products are removed, and the screen says so ("Acetamiprid hidden: being phased out"). Restricted ones carry "Restricted: a permit is needed to buy or use this. Check with FAREI before use." (Q-09)
- **Harvest wait:** a hidden product says how long it needs: "Hidden: needs N days before harvest" (Q-10). With 0 days and nothing left: "Harvest first. Nothing in our data is safe to spray this close to harvest. Contact FAREI." (Q-05)
- **"Other" tank:** a whole number of litres from 1 to 50; anything else asks again (Q-06).
- **"None of these" after typing:** opens the tap-the-problem list for the crop; its "Not sure" leads to FAREI with no pesticide (Q-07).
- **Intervals and taking turns:** show "Repeat every N-M days" when FAREI gives it, and the row's notes for products used in turn ("Alterner", Q-11).
- **Saved scans:** one row after the farmer's choice, demo data, no photo kept (Q-08).

**Results with no pesticide**

| Case | App shows |
|---|---|
| Virus | Non-chemical advice (for tomato, also manage whitefly) |
| Healthy | No spray needed |
| No FAREI treatment (tomato leaf mold, Septoria, target spot) | "No FAREI treatment listed. Contact FAREI." Never another problem's spray |
| Nothing passes the legal or harvest filter | "No safe option in our data. Contact FAREI." |

**Treatments applied differently:** mixed pairs show both amounts; drench shows amount per litre and per tank; dry bait shows FAREI's instruction without a calculation; weedkillers are left out.

**Also:** "Check my product" (type a name, see Banned, Phasing out, Restricted, Recommended or Unknown) and the officer dashboard.

**Not in the prototype:** see "Not building now" at the top.

**Fallbacks:** if text search isn't working by Tuesday 1 Dec, use a tap-the-problem list. If a crop's photo results are unreliable, offer typing only for it.
