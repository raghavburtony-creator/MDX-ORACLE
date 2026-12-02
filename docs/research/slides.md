# Description and slides

> **Part of:** [Research](README.md) · **Sections:** P7–P7.1 · **Read with:** [../organisers.md](../organisers.md) (slide structure), [evidence.md](evidence.md) (P4)

> **Out of date since 1 Dec 2026:** D-41 dropped the officer app (#73) and D-42 closed #56, #62–#64, #66, #68, #69, #74, #104 and #106. Issue counts and the platform plan below are a 30 Nov snapshot; don't quote them in the pitch.

**At a glance**

- **What it is:** The draft description and the 5 slides (P7).
- **In plain words:** The 200-word description and a slide-by-slide plan in the organisers' structure, using only claims we can back.
- **Related files:** [organisers.md](../organisers.md) · [evidence.md (P4)](evidence.md) · [calculation.md (A13)](../architecture/calculation.md)

```mermaid
flowchart LR
  E["Evidence P4"] --> S2["Slide 2 problem"]
  D["Working demo"] --> S3["Slide 3 solution + demo"]
  S1["Slide 1 overview"] --> S2
  S2 --> S3
  S3 --> S4["Slide 4 innovation + impact"]
  S4 --> S5["Slide 5 next steps"]
```

## P7 Draft description

> MDX-ORACLE is a Mauritius-focused crop decision-support prototype. A photo model suggests likely leaf problems, and Oracle AI Database Vector Search matches typed symptom descriptions. The farmer confirms the problem. Database rules—not generative AI—apply product-status and harvest-wait checks to FAREI-derived treatment rows and return the corresponding amount per sprayer tank. A product lookup checks a name against the loaded legal-status data. The current repository contains the photo-model and database/API paths; the complete phone journey, public deployment and APEX residue dashboard are still being finished and must not be described as live until each is tested. The goal is to make source-based crop guidance easier to use while reducing avoidable pesticide use.

Remove any feature from this text that is not working at submission.

### P7.1 5 slides (7 minutes)

Structure and timings are from the organisers' email (received 28 Nov). The contents are our proposal.

| Slide | Time | Must include | Our content |
|---|---|---|---|
| 1 Project overview | 0:45 | Title, track, institution, members and roles, SDGs, short description, opening statement | MDX-ORACLE; Middlesex University Mauritius; team name to confirm; food security and sustainable agriculture; SDG 2 + SDG 12 |
| 2 Problem | 1:00 | Problem, users and stakeholders, SIDS relevance, evidence | May + June 2026 PRO reports: 34/78 marked not recommended for that crop; 7/78 above the legal limit; flags may overlap and two months are not national prevalence |
| 3 Solution and demo | 1:00 + 2:30 demo | Simple explanation, architecture, Oracle technology and why, prototype link, live demo | Farmer confirms; AI names the problem; Oracle data + PL/SQL apply rules. Demo path: early-blight photo, typed whitefly symptoms, Lindane lookup, 16 L harvest-wait case |
| 4 Innovation and impact | 1:15 | Difference from existing apps, impact, SDG contribution, indicators, assumptions, validation | Photo model: 56/69 top 3; symptom search: 18/20 top 3; small curated tests, not farmer validation |
| 5 Open issue roadmap and close | 0:30 | Priorities, realistic next steps, partner support, take-home message | 50 tracked open issues across 23 MVP/readiness items, platform expansion #56 (18 children) and farmer PWA #75 (7 children); sequence MVP → trust gates → reporting/PWA → officer platform |

**Demo (2:30), only after the app and live database have passed the readiness checks:** early-blight tomato photo and farmer confirmation (0:50); typed whitefly sentence with whitefly first (0:40); Lindane product lookup showing `BANNED` (0:25); early blight, 16 L, 3 days, water `no`, showing Azoxystrobin 16 mL and Difenoconazole hidden for its 7-day wait (0:30); close on the source and reason (0:05). Use the phone app directly, as the organisers require. As checked on 30 Nov 2026, frontend PR [#54](https://github.com/raghavburtony-creator/MDX-ORACLE/pull/54) and deployment PR [#48](https://github.com/raghavburtony-creator/MDX-ORACLE/pull/48) were still open; the APEX dashboard was not ready for this demo. Do not present mock responses as live database results. The `/docs` API walk-through is only a rehearsal fallback, not a substitute for the required app demo.

**Explaining the dose** (use the same words in the pitch)

One line: "FAREI says how much to put in one litre. Our app calculates the amount for the farmer's sprayer, and only recommends sprays that are legal and safe for their harvest date."

"Safe for their harvest date" means FAREI's waiting time before harvest is respected. Don't say a spray is harmless. A spray the app doesn't offer is shown with the reason, e.g. "Needs 7 days before harvest".

Example: tomato early blight, 16 L sprayer (FAREI p.436):
- Azoxystrobine: 1 mL per litre × 16 L = **16 mL**. Keep people out for 24 hours; don't harvest for 3 days.
- Harvest in 3-6 days: azoxystrobine is shown; difénoconazole is hidden (it needs 7 days). The natural options (1-day wait, p.434-435) are also shown.
- Harvest in 1-2 days: both chemical sprays are hidden; only the natural options remain.

| If a judge asks | Answer |
|---|---|
| What about the field size? | Every tank gets the same amount. The farmer sprays until the leaves are wet and refills until the field is done. Counting tanks in advance needs FAREI's water test (p.34-39): our next step |
| What if they don't know how many tanks they need? | They mix one tank at a time; FAREI says never mix more than needed (p.29) |
| One farmer covers more ground with the same tank? | The rule is wet leaves, not dripping (p.35). The water test is how we would measure it, as a next step |
| Another sprayer size, or several people spraying? | Each mixes 1 mL per litre in their own sprayer: 20 L takes 20 mL |

These numbers are for this product only. Every product has its own dose in the database.

**Oracle technology and why not a simpler setup** (such as a small file database and our own code)

| Oracle part | Job | What it adds |
|---|---|---|
| Autonomous AI Database | All data and rules | Managed, one place for the web app and the dashboard |
| AI Vector Search with in-database embedding model | Matches typed symptoms by meaning | No separate vector store or outside AI service |
| PL/SQL | Legal filter and dose | Same rules for every app that uses the database |
| APEX | Planned residue dashboard | Not ready for the current live demo; show only after deployment and data checks |
| OCI Compute | Intended app host for the backend and photo AI | Deployment PR #48 was open on 30 Nov 2026; verify the public HTTPS link before claiming it is live |

**Indicators** (targets are proposals; report only measured results)
- Photo AI: right answer in the top 3 for 56 of 69 tomato test photos (measured on a laptop).
- Symptom search: right problem in the top 3 for 18 of 20 test sentences, first for 11 (target 16 in the top 3; measured 29 Nov on tomato, with sentences written by the team's AI assistant after reading the stored descriptions, not by farmers).
- Dose: every hand-worked test case matches FAREI (target).
- Safety: banned and phased-out products never recommended in tests (target).
- After a pilot: time to get an answer; share of residue samples with a non-recommended pesticide (long term).

**Assumptions:** farmers have a phone with internet and can read English; the 2019 guide is still current apart from the legal lists; farmers follow the advice.

**Validation:** automated tests; a second person checks the data against the PDF; then FAREI officers review the data and a small farmer pilot compares the app's advice with an officer's.

#### Open GitHub issue map (snapshot: 30 November 2026)

The tracker has **50 open issues**. The counts below include the two epic parent issues and classify the open items by delivery stream; they are not a claim that the work is completed.

| Workstream | Open issues | Coverage |
|---|---:|---|
| Competition MVP and readiness | 23 | #7, #10–13, #17–24, #34–38, #40, #43, #45–46, #55. Includes the farmer flow and crop/product data; VM/HTTPS and DB access; APEX; CI, smoke tests and rehearsal; reliability, backup and documentation. |
| Trusted platform (#56) | 19 (epic + 18 children) | #57–60 are the P0 gates: decisions/spec sync, provenance and verification, production hardening/no silent mocks, and explicit photo-AI states with held-out evaluation. #61–67 originally covered farm/field, spatial, staged ingestion, knowledge, report review, data quality and roles; the farmer-facing farm/field work is retired by #180. #68–74 add cited officer assistance, controlled analytics, weather context, farmOS adapter, farmer-screen trust/reporting, APEX officer pages and integration tests. |
| Farmer PWA (#75) | 8 (epic + 7 children) | #76–78 establish the flow decision, device identity and My Reports APIs with safe retries; #79–80 add Home/Report/My Reports/Help navigation and follow-up screens; #81–82 add offline text drafts, weather/notices and Help; My Crops was subsequently retired by #180. |

**Near-term delivery order:** finish and verify the phone MVP (#7, #10, #11); finish the live deployment and restrict DB access (#19, #20); complete the residue dashboard and data checks (#21, #22); publish the repo and pitch assets (#23, #24); prove the real backend-to-cropdb path (#34). Keep the laptop mock path as a clearly labelled fallback (#43), never as live data. Other MVP work includes #12–13, #17–18, #35–38, #40, #45–46 and #55; potato (#37) and some data/backup tasks are explicitly lower priority or conditional.

The platform expansion starts with #57 before its dependent P0 work (#58–60), then uses verified sources and production controls as prerequisites for its data, reporting and officer modules. The farmer PWA sequence is #76 → #77 → #78 → (#79 and #80) → #81 → #82. Do not promise dates or feature completion beyond the issue priorities and dependencies.

Six pull requests were open at this snapshot: #48, #49, #53, #54, #83 and #84. Open PRs are pending work, not merged features. Refresh the tracker before the actual pitch because issue and PR states can change.


#### 7-minute run-of-show

| Clock | Segment | Time |
|---|---|---:|
| 0:00–0:45 | Slide 1 — overview and opening statistic | 0:45 |
| 0:45–1:45 | Slide 2 — problem and sample caveat | 1:00 |
| 1:45–2:45 | Slide 3 — farmer confirmation and Oracle architecture | 1:00 |
| 2:45–5:15 | Live demo | 2:30 |
| 5:15–6:30 | Slide 4 — measured results and limits | 1:15 |
| 6:30–7:00 | Slide 5 — next steps and close | 0:30 |
| 7:00–10:00 | Questions | 3:00 |

**Opening line:** “In the May and June 2026 pesticide-residue reports, 34 of 78 samples were marked as containing a pesticide not recommended for that crop, and 7 were above the legal maximum residue limit.” Keep the two flags separate; they may overlap. This is a two-month sample, not a national prevalence estimate.

**Safety line:** “AI identifies a possible problem; the farmer confirms it; the database governs any treatment.” Never claim the model determines the pesticide or dose. Never call the 16 m question a legal buffer distance.

#### Demo readiness and backup recording

Before using the full phone flow, confirm the frontend is merged and deployed, GET /api/health reports `database: ok`, and each live API response carries `mock: false`. Confirm the early-blight photo, whitefly phrase, Lindane lookup and 16 L / 3-day recommendation against the actual database. If any response is mock or the UI/deployment is not available, do not present it as a live end-to-end farmer app.

For rehearsal only, #43 also has a laptop fallback at `http://127.0.0.1:8000/` with Wi-Fi off and `APP_ENV=development`; state clearly that typed symptoms and Lindane are fixtures and the photo is local model inference, not live Oracle/FAREI data (steps in [A14.2](../architecture/testing.md#a142-local-laptop-fallback-rehearsal-43)). This does not replace the required live phone demo.

Record the backup only after that exact app flow works. Suggested 2:30 sequence: crop choice and leaf photo; candidate list and farmer confirmation; tank, harvest and water choices; allowed product, amount and hidden-product reason; typed whitefly symptoms; Lindane status. Export an H.264 MP4, play it with Wi-Fi disabled, and keep a second local/USB copy. Keep credentials, private farmer data and .env out of the recording.

#### Judge questions to rehearse

| Question | Answer |
|---|---|
| Does AI choose the pesticide? | No. It suggests a problem; the farmer confirms; database rules and source rows govern treatment. |
| How accurate is the model? | On 69 tomato photos not found in its training photos, 56 were correct in the top three and 41 first. This is a small test set, not a farmer pilot or diagnosis guarantee. The photos are not from Mauritius, 59 of them were also used to choose the model, and no plant disease expert has checked their labels. |
| What happens with an uncertain photo? | The farmer can reject the suggestions and use typed symptoms or contact FAREI; no pesticide follows an unconfirmed guess. |
| How are legal changes handled? | Product-status data is kept separately and checked against the applicable legal lists; authorities must review and refresh it. |
| Does 16 m mean the legal spraying distance? | No. It is an input in this farmer flow, not a legal buffer-distance claim. |
| Can we prove lower residue levels? | Not yet. That needs a farmer pilot and longer-term comparison with official residue reports. |

#### Submission checklist

- Confirm the team name and member names/roles; replace placeholders in the deck.
- Keep the presentation to five slides and name it `TeamName_TeamLeaderFullName.pptx`.
- Send one submission per team with subject `Island Innovation Challenge 2026 – Team Name – Presentation Submission` to the three addresses in the organisers' original email. The addresses are not in this repository; do not guess them.
- Deadline: Thursday 3 December 2026, 23:00 Mauritius time (the handover recommends sending before midday).
- Record and test the backup video, and complete a timed seven-minute rehearsal plus three minutes of Q&A.

**Not done by this documentation change:** recording the video, running a live team rehearsal, confirming the team name, or emailing the organisers.

**Residue source notes:** [PRO May 2026 report](https://agriculture.govmu.org/Documents/Report/Pesticide%20Residue/Pesticide%20Residue%20Year%202026/Pestisice_residue_May_2026_updated_08_09_2026.pdf) · [PRO June 2026 report](https://agriculture.govmu.org/Documents/Report/Pesticide%20Residue/Pesticide%20Residue%20Year%202026/Pestiside%20Residue%20Analysis%20for%20June%202026%20.pdf) · [evidence.md P4.1](evidence.md).

#### Final presentation forecast — post-implementation target state

This section is the **future-state pitch brief**, not a statement that the open issues have shipped. The 30 Nov 2026 GitHub snapshot contains 50 open issues in three workstreams: 23 competition-MVP/readiness issues, 19 governed-platform issues (including epic #56), and 8 farmer-PWA issues (including epic #75). Six PRs were open at that snapshot. Recheck GitHub before the actual submission.

**Expected end-user experience if the tracked scope is completed and integrated**

1. A farmer opens an installable, phone-first PWA with Home, Report, My Reports and Help tabs, with English/French wording and an accessible 360 px layout.
2. They choose a crop, upload or take a leaf photo, or describe symptoms. The photo model returns an explicit state (SUPPORTED, LOW_CONFIDENCE, AMBIGUOUS or UNSUPPORTED); the farmer—not the model—confirms the issue.
3. Oracle data provenance and verification labels make the source and review status visible. Vector Search helps retrieve relevant knowledge; PL/SQL/database rules—not generative AI—govern product eligibility, harvest intervals and amounts from FAREI rows.
4. The farmer can check a product's status, create a report with locality-level location, and follow it. Offline text drafts can be saved and sent only after the farmer confirms; idempotency prevents duplicate reports. Photos are not silently retained in offline storage.
5. An authenticated officer uses governed APEX pages for national monitoring, residue exploration, locality-level maps, farmer-report review, knowledge, data quality and source registry. Review decisions and replies appear in the farmer's report timeline.
6. Weather is background context only, never a diagnosis or treatment recommendation. Notices show their source, verification and expiry; UNKNOWN or UNVERIFIED is never presented as official, safe or approved.

**What the final pitch should claim only after verification**

- A complete deployed farmer-to-officer loop: submit → officer review → farmer sees the updated status/reply.
- Production cannot silently serve mock advice; deployment, upload validation, rate limiting, CORS and authentication checks pass.
- Source and verification metadata is present on authoritative records and is visible to users.
- Photo AI states and held-out evaluation are implemented; publish the measured metrics and evaluation method, not a projected accuracy.
- APEX metrics drill down to the exact records counted; demo and official records are clearly distinguished.
- Integration tests pass against cropdb and the deployed system passes the live smoke test.

**Forecast of the final product**

If all 50 issues are completed, reviewed, merged, deployed and integrated, MDX-ORACLE becomes a connected agricultural decision-support and monitoring platform rather than a single crop-diagnosis demo: farmer guidance, provenance-backed recommendations, a traceable report/review loop, governed officer analytics, and offline-tolerant field reporting. This is a scope-based forecast, not a prediction of adoption, reduced pesticide residues, model accuracy or measured impact. Those outcomes require a farmer pilot, independent evaluation and longitudinal evidence.

**Final pitch narrative:** “MDX-ORACLE connects the farmer's first observation to a trusted, reviewable decision. AI helps identify a possible crop problem; the farmer confirms it; source-verified agricultural data and database rules govern the advice; and officers can review reports and return an accountable response. The platform is designed for the realities of island agriculture—mobile use, patchy connectivity, local rules and the need to protect both food production and public trust.”

**Deck rule:** Keep the competition deck to five slides. Present the target-state journey and platform architecture only when the corresponding issues have merged and the integrated flow has been tested. Until then, label those capabilities “in development” and present only the working prototype in the live demo.
