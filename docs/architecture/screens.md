# Farmer screens

> **Part of:** [Architecture spec](README.md) · **Sections:** A9 · **Implements:** [D-05, D-29, D-36](../decisions/scope.md), [D-13, D-16, D-34, D-35](../decisions/rules.md) · **Read with:** [user-flow.md](user-flow.md) (A3), [photo-ai.md](photo-ai.md) (A4), [endpoints.md](endpoints.md) (A8), [security.md](security.md) (A12), [expansion.md](expansion.md) (A21), [uml/08](../uml/08-activity-farmer-flow.md)

**At a glance**

- **What it is:** The farmer screens (A9), including the four-tab shell, My Crops and My Fields Home child screens, and the existing crop-report flow.
- **In plain words:** Report keeps the FAREI treatment flow; Home, My Crops, My Fields, My Reports and Help add context and report follow-up without a new chemical workflow.
- **Related files:** [user-flow.md (A3)](user-flow.md) · [endpoints.md (A8)](endpoints.md) · [uml/08 activity](../uml/08-activity-farmer-flow.md) · [agriculture.md (P2.6 safety)](../research/agriculture.md) · [decisions: rules](../decisions/rules.md)

```mermaid
flowchart LR
  TABS["Home · Report · My Reports · Help"] --> REPORT["Report: crop to FAREI result"]
  TABS --> HOME["Home: latest report and context"]
  HOME --> FIELDS["My Fields: farms, fields and neutral history"]
  TABS --> MINE["My Reports: status and timeline"]
  TABS --> HELP["Help: verified information"]
  REPORT --> MINE
  MINE -->|NEEDS_INFO| REPLY["Reply on same report"]
  REPLY --> MINE
  I["Install hint or installed PWA"] --> TABS
  O["No signal: no advice shown"] -.-> REPORT
```

## A9 Farmer screens

**Current shell (#79) and Home presentation:** the four bottom tabs remain Home, Report, My Reports and Help. Home uses a compact deep-green welcome header, with a raised white weather card overlapping its lower edge, followed by separate white latest-report and notices cards on a soft neutral background. Green is an accent rather than a full-screen fill. The visual treatment changes only the presentation: it adds no farm measurements, field records or sample content. The weather card calls only `GET /api/weather` through the FastAPI backend, uses `cache: "no-store"`, shows the source and last-updated time, and labels weather as background information. It presents the current temperature as the main reading, with precipitation, humidity and wind as supporting metrics, up to three future forecast points, source attribution and last-updated time. A failed, unavailable or malformed response displays **“Weather unavailable”**; no old reading is reused. Help has short topics (taking a photo, describing, what suggestions mean, reading the treatment, safety from FAREI p.29-31, when unsure) and the emergency numbers; it adds no new advice. Home and Help share the source-backed `GET /api/notices` feed, showing notice content and source metadata/verification, with crop and locality only when supplied. Expired and superseded notices are excluded; no rows gives an honest empty state and request failure gives an unavailable state. UNKNOWN and UNVERIFIED sources are never called official. Home shows the newest report from `GET /api/farmer-reports/mine` and a notice when reports are saved on the phone but not sent, and My Reports shows the farmer's own reports from #78 (see the My Reports screens below); no sample report, weather reading or notice is fabricated. The Report tab opens the existing flow above without changing its treatment logic.

**Language (D-36, D-43):** the header offers English and Kreol Morisien; the choice is saved on the device. French is hidden, and a saved French choice resets to English at startup. Kreol strings (`frontend/src/i18n/mfe.ts`) are first-pass and TO REVIEW; every safety, dose, waiting-time, water, legal-status and source line shows the English original beneath the Kreol text, and the English is authoritative. Numbers, units, product names, FAREI pages and API text are never translated in the frontend.

1. Crop and problem:
   - Before the crop choices, show a small install hint while the app is running in a browser. Hide it in standalone mode. Android may show the install prompt; iPhone instructions use Share, then Add to Home Screen.
   - Choose a crop. A crop without checked rows in `data/problems.csv` is disabled with "Not in this demo — tomato only" (D-40).
   - "Spots on leaves" offers camera, upload or typing. A photo opens **Check your photo** (Retake / Use this photo) before it is sent; "Insects or holes" opens typing. Photo hint: one leaf, close up, plain background. Before upload, photos exceeding 1024 px on the longest side or 500 KB are resized without cropping and encoded as JPEG at quality 0.85; files within both limits remain unchanged. If the browser cannot decode or encode a photo, the original is sent for the server's normal validation response.
   - The report journey shows **Step N of 4** with a progress bar (words carry the meaning): Step 1 crop (visual crop cards), Step 2 problem type, photo (camera first, gallery second, describe third, with a good/avoid photo guide), typing and Check your photo, Step 3 the suggestions, Step 4 **Is this the problem on your plant?** (Yes, that's the problem / No, show the other options / I'm not sure). Only Yes continues to the taps; I'm not sure shows Contact FAREI. The `POST /api/scans` write happens at this final answer. The safety-taps screen has no step label.
   - Confirm shows up to three suggestions with descriptions and credited example photos where available. Below 75% it keeps the suggestions visible with the "Not sure" warning. After a photo diagnosis, "This one", "None of these" or "Not sure" triggers one best-effort `POST /api/scans` write; the last two store a null confirmed problem. The photo itself is never saved.
   - "None of these" after a photo opens typing; after typing, or when the backend replies `fallback: tap_list`, it opens the crop's tap-the-problem list. "Not sure" always shows Contact FAREI and no pesticide.
2. Three taps:
   - This screen opens only for a confirmed problem with a FAREI spray treatment. Healthy plants show "No spray needed." locally; problems with no FAREI treatment show "No FAREI treatment listed. Contact FAREI." locally. Neither makes an API request. Virus problems skip the taps but request authoritative non-chemical advice from `POST /api/recommend` using neutral required fields only; if advice is empty or the request fails, show "Contact FAREI for non-chemical steps." with "Start again."
   - Tank size is 16 L, 20 L, or "Other". Other accepts a whole number from 1 to 50 litres and asks again for anything else.
   - Days to harvest are labelled **Today**, **1–2 days**, **3–6 days**, **7–13 days** or **14 days or more**. The screen sends the same lower-end values as before: 0, 1, 3, 7 or 14.
   - Water within 16 m (about 20 steps) is Yes, No or Not sure. It sends `yes`, `no` or `not_sure`; the screen states that 16 m is a cautious trigger, not a legal spraying distance.
   - After all three answers, the screen sends `problem_id`, `tank_litres`, `days_to_harvest` and `water_nearby` to `POST /api/recommend` in the A8 shape.
3. Result (`frontend/src/screens/result.ts`, #11): built from the rows of `POST /api/recommend` in `sort_order`, in the farmer order **What to do** (product card with **How much** and **When**), **Safety** (water and pest warnings, then the steps), **Why** (the database advice), then emergency and source.
   - **One product card** (the first shown row) with its amount per tank, its interval ("Repeat every 7-14 days") and its `notes` (products used taking turns, e.g. Fungus Leaf Control and PF Control 83, p.435). Any other shown rows sit behind "More options" (D-16).
   - **Amount per tank** to at most 2 decimals, with the partner product's amount for mixed pairs. Under every amount: "Spray until the leaves are evenly wet; stop before they drip" and "For a bigger field, refill and add the same amount each time". A row with no amount (bait) shows FAREI's instruction text instead; the screen never calculates one.
   - **Waiting times:** re-entry hours and days before harvest. An empty re-entry or harvest waiting-time value shows **“Not in our data. Ask FAREI before spraying”**, never 0.
   - **Hidden products** are listed with the reason: "Hidden: needs N days before harvest", "Hidden: being phased out" (never "banned" or "illegal" for phase-out), "Hidden: on the banned list". A restricted row stays visible with "Restricted: a permit is needed to buy or use this. Check with FAREI before use."
   - **Water** (yes or not sure): the unsprayed-strip line and "16 m is a cautious trigger, not a legal spraying distance".
   - **Pests** (insect, mite): "Spray only when the pests are present. Do not repeat the same product or chemical family (FAREI p.428)."
   - **Nothing to spray:** rows but all hidden shows "No safe option in our data. Contact FAREI." (with 0 days: "Harvest first. Nothing in our data is safe to spray this close to harvest. Contact FAREI.", Q-05); no rows shows the database's no-pesticide advice, or "No FAREI treatment listed. Contact FAREI.".
   - **Always:** safety steps (FAREI p.29-31, [P2.6](../research/agriculture.md)), SAMU 114 or 999 (marked "still to be confirmed" until `EMERGENCY_NUMBERS_VERIFIED` is set), "Source: FAREI Guide Agricole 2019. Check with FAREI before use. The product label overrides the app." and the FAREI page on each card. A reply with `mock: true` shows "Demo data. Not real advice." (D-33). "None of these" and "Not sure" stay on the confirm screen and never lead here.
4. Check my product (`frontend/src/screens/check-product.ts`, #12): reached from "Check my product" under the crop list; "Back" returns there. It is not a step of the main flow, but it belongs to the Report tab (the Report tab stays active) and, like the crop list, shows the offline screen when there is no signal.
   - A labelled search box sends the typed name to `GET /api/check-product?q=`. Empty shows "Type a product or chemical name."; under 3 letters shows "Type at least 3 letters." and sends nothing.
   - **Every row** of the reply is shown (one per name and chemical), worst status first: Banned, Phasing out, Restricted, Recommended, Unknown. Each has a status chip, a plain explanation, the matched name, the chemical, how it matched and the legal list's name. A status the screen does not know is shown as Unknown. Values are escaped.
   - **Wording:** Banned "On the banned list. Do not buy or use it."; Phasing out "Being phased out. Do not buy it." (never "banned" or "illegal", Q-09); Restricted uses the Q-09 line; Recommended "In our tomato data" and nothing more, and only when the reply's `verification` is VERIFIED ([D-38](../decisions/rules.md#d-38-check-my-product-recommends-only-checked-rows); any other state is shown as Unknown); Unknown "Unknown does not mean safe", then "We could not find it on our lists" only when the reply has no `source`, or "It is in our data but not yet checked by a person" when it has one (#110). Banned, Phasing out and Restricted never show the check state. No dose or waiting time is shown here.
   - **No match** ("No match in our lists. This does not mean it is safe.") and **request errors** ("We could not check this product. Do not assume it is safe.") never read as safe. The page ends with the FAREI source line, and a reply with `mock: true` shows "Demo data. Not real advice." (D-33). The frontend mock client follows `backend/mocks.py`: Lindane is Banned, any other name is Unknown (including paraquat: the mock has no restricted list, though the database shows it as Restricted), under 3 characters gives no rows.

### Farmer app shell and report follow-up (D-35; shell in #79, report follow-up under #77–#82)

The four tabs are **Home**, **Report**, **My Reports** and **Help**. The shell and Home empty/placeholder states are implemented by #79. My Reports is built by #80 on the #78 routes; Help remains a placeholder until #82 supplies reviewed content. The tabs wrap the existing A3 flow; they are not four different ways to choose a pesticide.

| Tab | Farmer-facing purpose | Ticket |
|---|---|---|
| Home | “Report a crop problem”, latest report or an empty state, network status, sourced weather, notices and a My Crops shortcut | #79, #82, #167 |
| Report | Existing crop → problem → confirmation → safety taps (only when a FAREI spray treatment exists) → result/advice flow | #7, #10, #11, #72 |
| My Reports | List only the farmer's reports; show reference, crop, date, short description, status and last update; detail shows the status timeline and officer reply; a dot on the tab shows an update | #78, #80 |
| Help | Verified crop information, approved documents, FAQs, how to report and support contact | #82, using #58 (#64 closed, D-42: no knowledge corpus) |

**Farmer identity (#77):** no account, phone number or OTP. On first open the phone creates a 128-bit random key and keeps it in IndexedDB. The backend exchanges the key for a FARMER token and stores only its hash for report ownership. A new phone or cleared browser data creates a new key; reports under the old key cannot be recovered in this prototype. Do not log the key or token. Built: the session route, token check and key storage on the phone (#77), the owner hash on report submission (#65), and the owner-filtered list, detail and reply (#78).

**Only #65 report statuses are used.** Display the status as text (not colour alone):

| Stored status | Farmer wording |
|---|---|
| NEW | Sent |
| UNDER_REVIEW | An officer is looking at it |
| NEEDS_INFO | The officer needs more details |
| VERIFIED | Checked by an officer |
| REJECTED | The officer could not confirm it |
| RESOLVED | Closed |

“Checked by an officer” is shown only for VERIFIED; an AI candidate is never described as an officer decision. The reply form appears only while the report is NEEDS_INFO with an open officer request, goes away once the farmer has answered, and submits to the same report (#78, #80). “Sent” appears only after the server confirms report creation with 201/200; a local draft remains “Not sent yet” (#81).

**My Reports screens (#80).** *List* (`#/my-reports`): one row per report with reference, crop, sent date, short description, status in words and last update. States: loading, an honest empty state, and a **failure shown as an error with Try again, never as made-up rows**. A reply from a backend without a database carries `mock: true` and `demo: true`; the screen checks `demo` (D-33) and says "Demo data, not a real report." *Detail* (`#/my-reports/<reference>`, Back returns to the list): the confirmed problem, what the farmer wrote, the status timeline in time order (submission, each officer decision with its note, each farmer answer), and the officer's last note. The **reply form shows only while the status is NEEDS_INFO and the officer's request is open** (`open_request`), and it goes away once the farmer has answered; while it shows, the officer's note appears once, in the request banner; it sends to the same report, keeps the farmer's text if sending fails, never retries by itself, and on a 409 (the officer has moved on) reloads the report and says so. A status outside the six #65 names reads "Status not confirmed". Server text is always shown as text, never as HTML. **Tab dot:** the My Reports tab shows a dot, with the hidden words "New update", when a report's last update is later than the last update the farmer saw. The phone keeps that server time in local storage under `crop-helper-reports-seen` (reference and time only, no report text); the phone's own clock is never compared, and the farmer's own answer does not count as news. A report never opened counts as changed only if it was updated after it was sent, so a report just sent has no dot. The dot is checked at app start and on each tab change; a failed check shows no dot and no error.

**Web push (not built for the prototype, #80 part 3).** Push alerts would need a push service, server keys and a stored subscription per phone, which is more than the prototype needs: the tab dot above covers "something changed" while the app is open. If it is added later it must be opt-in, explain why before asking, and show one generic line such as "You have an update on a report". **A lock-screen notification never carries report text, the reference, the crop, or an officer's note.** The farmer opens the app to read anything.

The existing Report flow and its safety rules remain unchanged. Home, My Crops, My Fields, My Reports and Help add no pesticide selection, dose, mixing or application advice (D-35).

**My Crops (#167), opened from Home (not a fifth tab).** The Home shortcut opens `#/my-crops`; the four bottom tabs stay Home, Report, My Reports and Help. The screen lists only the farmer's saved crop profiles, showing the crop, optional nickname, farm/locality, date added and each general note with its Oracle-saved date and time. A new profile asks for a crop and optionally a nickname, locality and one of the farmer's own farms. The empty state appears only after the API returns an empty list; loading and request failures are separate states, with Try again on a failed list. A note is free text up to 2,000 characters; it is shown as text, never HTML, and the saved timestamp comes from the API. The screen adds no GPS, crop diagnosis, treatment, activity tracking or assumed measurements. “Start a report for this crop” sets the existing report flow's crop and opens its existing problem-type screen; all later diagnosis, confirmation and safety steps are unchanged. Interface strings are available in English and Kreol Morisien; French remains unavailable (D-36).



**My Fields (#169), opened from Home (not a fifth tab).** The Home shortcut opens `#/my-fields`; an individual field opens `#/my-fields/<field_id>`. The four bottom tabs remain Home, Report, My Reports and Help. The overview loads only the signed-in farmer's farms and each farm's fields through the existing owner-scoped APIs. A farmer can register a farm and add a field under one of their own farms. The detail screen shows field and farm context only when supplied, then crop-cycle records, general observations, activities and harvests in newest-first chronological order. Treatment records are deliberately omitted. Empty history, loading, unavailable/error and retry states are distinct; no locality, date, measurement or coordinate is invented. Requests use the existing `createFarmerFetch()` and FARMER token; the API's 404 ownership response is preserved. The interface is available in English and Kreol Morisien; French remains unavailable (D-36).

**Local report drafts (#81, #166):** the report form autosaves the farmer's description and locality choice to the existing IndexedDB draft store. Home lists saved drafts and offers an explicit **Resume** action. Resuming restores the crop, confirmed problem (for drafts created after #166), text and locality; older Part 1 drafts without a saved problem require the farmer to complete a fresh problem check before returning to the restored form. The farmer must attach the photo again because photo bytes and `File` objects are never stored. Draft states are local only: Draft (offline), Ready (online), Sending and Needs attention. Reconnecting only changes the local state and message; it never sends a report. The Send action uses the same stable `submission_id` as the server `Idempotency-Key`, so a retry after a lost response returns the same report instead of creating a duplicate. The draft is removed only after the server confirms a report reference with 201/200; until then it remains **Not sent yet**.

**Offline:** the installed app shell opens to **“No signal. Advice needs the internet so it is always up to date.”** with a Try again button. Losing the network replaces any visible result, and the service worker never handles or stores `/api/*` responses. The shell, styles, scripts and icons may be cached; agricultural advice may not.

The service worker activates a newly built shell as soon as its files are ready and removes the
previous version's shell cache. An already open page remains safe because advice is never cached;
the next navigation or app open uses the new shell.

**Dashboard link:** the footer shows **“Pesticide test results”** only when `VITE_APEX_OFFICER_URL` was set for the frontend build.

### Photo trust states and farmer reports (#60 and #72)

The confirmation screen consumes the photo model's D-34 state. **SUPPORTED** uses “Possible issue”; **LOW_CONFIDENCE** and **AMBIGUOUS** use “Not sure” and keep up to three suggestions for the farmer to compare; **UNSUPPORTED** says “We can't recognise this photo” and offers typing or another photo. An ambiguous state is shown even when the top score is above 75%. These thresholds are assumptions, not proof that an unrelated photo will be rejected: the leaf-photo gate remains switched off for the 4 December build (D-37).

Each treatment card shows its source title and printed page when supplied by the backend, plus its verification state. “Checked” is reserved for `VERIFIED`; `UNVERIFIED` and `UNDER_REVIEW` say “Not yet checked”; absent or unknown provenance says “Status not confirmed”. A missing source is shown as “Source not confirmed”, never inferred as verified.

The optional “Send report to an officer” form is available after a farmer has confirmed a problem, including no-spray advice outcomes (but not a healthy plant). It asks for a short description and a photo reattached by the farmer: the diagnosis photo is not retained by the browser flow. A locality is optional. The form sends `LOCALITY` only when the farmer enters a locality name; otherwise it sends `UNKNOWN`. It never requests GPS coordinates. The server confirms submission with 201/200 and returns a report reference before the screen says “Sent for review”; failed submissions keep the text and allow retry with the same idempotency key. The report then appears in My Reports.

Emergency numbers (SAMU 114 or 999: confirm before the demo) and the PRO contact appear on the result screen. In Kreol the safety and FAREI lines show the English original beneath them until a fluent reviewer checks the wording (D-43). French is not selectable (D-36).

Example photos must be our own or openly licensed with credit, never FAREI's.


### My Fields regional rainfall context (#171)

The My Fields screen adds a regional rainfall context card, separate from farm and field records. The card loads `GET /api/environment/context` and displays a daily rainfall calendar for 365 days, a monthly seasonal comparison using historical median and interquartile range, current-period anomalies where complete data exists, and an expandable text table as an accessible alternative. A zero-valued day is distinct from a missing observation. Delayed and unavailable states are explicit; unavailable NASA data is never replaced with Open-Meteo or fabricated values.

The metadata panel shows NASA GPM IMERG Early V07, daily mean precipitation rate (mm/day), approximately 0.1° (~10 km) grid resolution, estimated-data quality, latest observation, retrieval timestamp, latency target and coverage completeness. The configured location is the existing deployment reference point only. The card repeatedly states that this is regional satellite context, not a field measurement or a treatment recommendation. No map, spatial overlay, field polygon, farmer GPS or SMAP soil-moisture display is added.
