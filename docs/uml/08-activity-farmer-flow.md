# 08 Activity: the farmer flow

> **Illustrates:** [A3](../architecture/user-flow.md#a3-final-user-flow). The spec wins if they differ; its text diagram is the source.

**At a glance**

- **What it is:** Activity diagram: the whole farmer flow.
- **In plain words:** Every path from choosing a crop to a result, advice, or "Contact FAREI".
- **Related files:** [user-flow.md (A3)](../architecture/user-flow.md) · [screens.md (A9)](../architecture/screens.md)
- **Diagram:** this page is the diagram (below).

> **Current versus planned:** on `dev`, the photo response has confidence scores only and uses the 75% warning. The state labels in this flow are D-34's target, implemented by #60; farmer-facing copy is owned by #72.

```mermaid
flowchart TD
  A[Choose crop: tomato, chilli, cabbage] --> A1{Checked problem data exists?}
  A1 -->|no| A2[Disabled: Coming soon]
  A1 -->|yes| B{What do you see?}
  B -->|Spots on leaves| M{Photo or typing?}
  M -->|photo| C[Take or upload a photo]
  M -->|typing| D
  B -->|Insects or holes| D[Type what you see]
  C --> C1{Photo returned suggestions?}
  C1 -->|no| D
  C1 -->|yes| E{"Current: top-1 at least 75%? Target #60: D-34 state + margin"}
  E -->|yes / SUPPORTED target| G
  E -->|no / LOW_CONFIDENCE or AMBIGUOUS target| N["Not sure warning"]
  C --> U["UNSUPPORTED target (#60)"]
  U --> U1["We can't recognise this photo (#72)"]
  U1 --> D
  N -->|Try another photo| C
  N -->|Describe it instead| D
  N -->|compare the suggestions| G
  D --> D1{Backend says fallback: tap_list?}
  D1 -->|yes| L
  D1 -->|no, matches returned| G[Confirm: up to 3 problems]
  G -->|None of these, after a photo| D
  G -->|None of these, after typing| L[Tap-the-problem list]
  L -->|picks a problem| H
  L -->|Not sure| X
  G -->|Not sure| X[Contact FAREI, no pesticide]
  G -->|This one| H{Is there a spray for it?}
  H -->|healthy| V1[Show "No spray needed" locally; no API request]
  H -->|virus| V2[Skip taps; request database non-chemical advice]
  V2 -->|advice available| V3[Show database advice only; no spray]
  V2 -->|empty or request fails| V4[Show "Contact FAREI for non-chemical steps" + Start again]
  H -->|no FAREI treatment| X2[Show "No FAREI treatment listed. Contact FAREI." locally; no API request]
  H -->|yes| T[Three taps: tank 16, 20 or other; harvest range; water yes, no or not sure]
  T --> A8[POST /api/recommend: problem, litres, lower harvest day, water value]
  A8 --> K[Database checks: legal filter, harvest wait, water]
  K -->|nothing left| X3["No safe option in our data. Contact FAREI."]
  K -->|something left| R[Result: treatment, amount per tank, waiting times, safety, FAREI page]
```
