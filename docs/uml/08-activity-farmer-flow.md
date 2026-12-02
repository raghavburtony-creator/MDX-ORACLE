# 08 Activity: the farmer flow

> **Illustrates:** [A3](../architecture/user-flow.md#a3-final-user-flow) and D-35. The spec wins if they differ; its text diagram is the source.

**At a glance**

- **What it is:** Activity diagram: the whole farmer flow.
- **In plain words:** The four-tab shell, the existing crop-to-result flow, and how a farmer follows a submitted report.
- **Related files:** [user-flow.md (A3)](../architecture/user-flow.md) · [screens.md (A9)](../architecture/screens.md)
- **Diagram:** this page is the diagram (below).

> **Current versus planned:** on `dev`: the installable PWA shell (#38), the four-tab shell (#79), the result screen (#11), Check my product (#12), photo states and farmer-facing trust wording (#60, #72), report submission (#72), the farmer key (#77), My Reports routes and screens (#78, #80), Home weather (#82 part 1; its `/api/weather` route is #70), My Crops profiles and dated notes (#167), My Fields overview and neutral field history (#169), and the local draft store (#81 part 1). Also on this branch: the Check your photo step, Help topics, the latest report on Home, and a text-only local copy when a report is not sent (D-43 work). Not built: a send-when-ready queue (#81 part 2), and the notices and remaining Help content from #82. The leaf-photo gate remains off for the 4 December prototype (D-37).

```mermaid
flowchart TD
  APP["Four tabs: Home, Report, My Reports, Help"] --> TAB{Choose a tab}
  TAB -->|Report| A["Choose crop: tomato (chilli and cabbage: Not in this demo)"]
  TAB -->|Home| HOME["Home: report button, latest report and context"]
  TAB -->|My Reports| LIST["List this farmer reports"]
  TAB -->|Help| HELP["Verified information and support"]
  HOME -->|My Crops| MC["My Crops: this farmer's crop profiles and dated notes"]
  HOME -->|My Fields| MF["My Fields: this farmer's farms and fields"]
  MF --> FD["Field detail: crop cycles, observations, activities and harvests"]
  FD -->|Back| MF
  MC -->|Start report for this crop| B
  HOME -->|Report a crop problem| A
  A -->|Check my product| CP["Check my product: type a product name, see its legal status. Back returns to the crop list"]
  A --> A1{Checked problem data exists?}
  A1 -->|no| A2["Disabled: Not in this demo — tomato only"]
  A1 -->|yes| B{What do you see?}
  B -->|Spots on leaves| M{Photo or typing?}
  M -->|photo| C[Take or upload a photo]
  M -->|typing| D
  B -->|Insects or holes| D[Type what you see]
  C --> PV{"Check your photo"}
  PV -->|Retake| C
  PV -->|Use this photo| C1{Photo returned suggestions?}
  C1 -->|no| D
  C1 -->|yes| E{"D-34 photo state"}
  E -->|SUPPORTED| SP["Possible issue: compare up to 3 suggestions"]
  SP --> G
  E -->|LOW_CONFIDENCE or AMBIGUOUS| N["Not sure: compare up to 3 suggestions"]
  N --> G
  C --> U["UNSUPPORTED"]
  U --> U1["We cannot recognise this photo"]
  U1 --> D
  N -->|Try another photo| C
  N -->|Describe it instead| D
  N -->|compare the suggestions| G
  D --> D1{"Backend says fallback: tap_list?"}
  D1 -->|yes| L
  D1 -->|no, matches returned| G["Confirm: up to 3 problems"]
  G -->|None of these, after a photo| D
  G -->|None of these, after typing| L["Tap-the-problem list"]
  L -->|picks a problem| H
  L -->|Not sure| X
  G -->|Not sure| X["Contact FAREI, no pesticide"]
  G -->|This one| PC{"Is this the problem on your plant?"}
  PC -->|No, show the other options| G
  PC -->|I'm not sure| X
  PC -->|Yes| H{Is there a spray for it?}
  H -->|healthy| V1["Show 'No spray needed' locally without an API request"]
  H -->|virus| V2["Request database non-chemical advice without treatment inputs"]
  V2 -->|advice available| V3["Show database advice only, no spray"]
  V2 -->|empty or request fails| V4["Show Contact FAREI fallback and Start again"]
  H -->|no FAREI treatment| X2["Show no-FAREI-treatment message locally"]
  H -->|yes| T["Three taps: tank, harvest range, water"]
  T --> A8["POST /api/recommend: problem, litres, lower harvest day, water value"]
  A8 --> K["Database checks: legal filter, harvest wait, water"]
  K -->|no rows| X4["No-pesticide advice"]
  K -->|all rows hidden| X3["No safe option in our data. Contact FAREI."]
  K -->|something left| R["Treatment result: one product, More options, hidden reasons, amount per tank, waits (missing = ask FAREI), safety, FAREI page"]
  X --> OUTCOME["Result or advice"]
  V1 --> OUTCOME
  V3 --> OUTCOME
  V4 --> OUTCOME
  X2 --> OUTCOME
  X4 --> OUTCOME
  R --> OUTCOME
  X3 --> OUTCOME
  OUTCOME --> SEND{Send a farmer-confirmed report?}
  SEND -->|no| DONE["Return to the app"]
  SEND -->|yes| POST["Report form: description + reattached photo + optional locality (no GPS)"]
  POST -->|201/200 confirmed| SENT["Sent for review + report reference"]
  SENT --> LIST
  LIST --> DETAIL["Detail: current status, timeline and officer reply"]
  DETAIL --> NEEDS{Status is NEEDS_INFO?}
  NEEDS -->|yes| REPLY["Reply on the same report"]
  REPLY --> LIST
  NEEDS -->|no| DONE
```
