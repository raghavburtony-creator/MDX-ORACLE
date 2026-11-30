# Description and slides

> **Part of:** [Research](README.md) · **Sections:** P7–P7.2 · **Read with:** [../organisers.md](../organisers.md) (slide structure), [evidence.md](evidence.md) (P4)

**At a glance**

- **What it is:** The draft description and the 5 slides (P7).
- **In plain words:** The 200-word description and a slide-by-slide plan in the organisers' structure, using only claims we can back.
- **Related files:** [organisers.md](../organisers.md) · [evidence.md (P4)](evidence.md) · [calculation.md (A13)](../architecture/calculation.md) · [speaker notes and 2:30 backup-video script](#p72-speaker-notes-and-backup-video-script)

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

> MDX-ORACLE is a Mauritius-focused crop decision-support prototype. A photo model suggests likely leaf problems, and Oracle AI Database Vector Search matches typed symptom descriptions. The farmer confirms the problem. Database rules—not generative AI—apply product-status and harvest-wait checks to FAREI-derived treatment rows and return the corresponding amount per sprayer tank. A product lookup checks a name against the loaded legal-status data. The current repository contains the photo-model and database/API paths; the complete phone journey, public deployment and APEX officer dashboard are still being finished and must not be described as live until each is tested. The goal is to make source-based crop guidance easier to use while reducing avoidable pesticide use.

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
| APEX | Planned officer dashboard | Not ready for the current live demo; show only after deployment and data checks |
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
| Trusted platform (#56) | 19 (epic + 18 children) | #57–60 are the P0 gates: decisions/spec sync, provenance and verification, production hardening/no silent mocks, and explicit photo-AI states with held-out evaluation. #61–67 add farm/field, spatial, staged ingestion, knowledge, report review, data quality and roles. #68–74 add cited officer assistance, controlled analytics, weather context, farmOS adapter, farmer-screen trust/reporting, APEX officer pages and integration tests. |
| Farmer PWA (#75) | 8 (epic + 7 children) | #76–78 establish the flow decision, device identity and My Reports APIs with safe retries; #79–80 add Home/Report/My Reports/Help navigation and follow-up screens; #81–82 add offline text drafts, weather/notices, Help and My Crops. |

**Near-term delivery order:** finish and verify the phone MVP (#7, #10, #11); finish the live deployment and restrict DB access (#19, #20); complete the officer demo view and data checks (#21, #22); publish the repo and pitch assets (#23, #24); prove the real backend-to-cropdb path (#34). Keep the laptop mock path as a clearly labelled fallback (#43), never as live data. Other MVP work includes #12–13, #17–18, #35–38, #40, #45–46 and #55; potato (#37) and some data/backup tasks are explicitly lower priority or conditional.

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
| How accurate is the model? | On 69 held-out tomato photos, 56 were correct in the top three and 36 first. This is a small test set, not a farmer pilot or diagnosis guarantee. |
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

### P7.2 Speaker notes and backup-video script

**Deck draft (30 November 2026):** a five-slide PowerPoint named `TeamName_TeamLeaderFullName.pptx` is delivered separately from the repository. It is deliberately not committed: the organisers require one team submission by email. It contains presenter notes and the evidence caveats below. The team name, team-leader name and full legal/member names still need confirmation before the file is renamed and sent.

#### Seven-minute live pitch: speaker cues

| Clock | Segment | Speaker cue |
|---|---|---|
| 0:00–0:45 | Slide 1 — overview | Open with: “A confident AI guess should never decide what a farmer sprays.” Introduce MDX-ORACLE, Middlesex University Mauritius, food security and sustainable agriculture, SDG 2 and SDG 12. Explain that AI suggests, the farmer confirms, and source-based rules govern. |
| 0:45–1:45 | Slide 2 — problem | Explain the 78 PRO samples from May and June 2026: 34 were marked not recommended for that crop; 7 were above the legal maximum residue limit. These are distinct flags and may overlap. The two-month sample is not national prevalence. State that row-by-row human sign-off of the typed data is still outstanding. |
| 1:45–2:45 | Slide 3 — solution and Oracle | Walk through observe → suggest → farmer confirms → Oracle data and PL/SQL govern. Explain Vector Search as meaning-based symptom retrieval, PL/SQL as the deterministic eligibility/harvest-wait/dose layer, and APEX as the officer-monitoring component still awaiting live export and verification. Do not claim the deployment or APEX app is live unless its check has passed. |
| 2:45–5:15 | App demo — 2:30 | Follow the timed demo script below. Use the phone app directly. The laptop mock path in A14.2 is a rehearsal fallback, not a replacement for the live demo. |
| 5:15–6:30 | Slide 4 — innovation and impact | Report the measured prototype results exactly: photo model 56/69 in the top three and 36/69 first; typed symptom search 18/20 in the top three and 11/20 first. Explain that the photo set is small and the 20 typed sentences were AI-written from stored descriptions, not collected from farmers. Say plainly that no reduction in residue levels or farmer adoption has been measured. |
| 6:30–7:00 | Slide 5 — close | “Next we finish the trust gates, validate with FAREI and farmers, and only then adapt the approach to other island contexts.” Ask for agronomy review, farmer-pilot partners and access to trusted local data. Close with: “Source before suggestion. Farmer before action. Rules before recommendation.” |
| 7:00–10:00 | Questions | Keep Slide 5 visible. Use the Q&A cues below; do not invent an answer if evidence is missing. |

#### 2:30 backup-video script

**Record only after the real phone flow passes the readiness checks.** The backup must show the live app and database, not the #43 localhost fixtures. Before recording, confirm that the frontend is merged and deployed, `GET /api/health` reports `database: ok`, and each API response used in the recording has `mock: false`. Verify the output against the cropdb result and its source page. If any condition fails, do not record a mock result as the prototype.

| Video time | Picture / action | Narration / callout |
|---|---|---|
| 0:00–0:50 | On the phone: Report → Tomato → Spots on leaves → take/upload the early-blight test photo → show the candidates → farmer selects the correct suggestion. | “The model suggests a possible leaf problem. The farmer—not the model—confirms what they see.” |
| 0:50–1:30 | Report → Tomato → Insects or holes → type the prepared whitefly sentence → show Whitefly first in the result list. | “Typed symptoms give farmers another route, especially for pests. Vector Search matches meaning, not just exact words.” |
| 1:30–1:55 | Check my product → enter Lindane → show the BANNED status and its explanation. | “A product-name check makes the list status visible. Banned does not mean the same thing as phased out or restricted.” |
| 1:55–2:25 | Return to tomato early blight → choose a 16 L tank, 3 days to harvest and water = no → show Azoxystrobine 16 mL and Difenoconazole hidden for its 7-day harvest wait. | “For this FAREI case, one millilitre per litre gives 16 millilitres in a 16-litre tank. Difenoconazole is withheld because its harvest wait is longer than the farmer has.” |
| 2:25–2:30 | Hold on the result’s source and reason. | “The dose and waiting time come from FAREI, page 436. Check the label and ask FAREI before use.” |

**Recording and offline-playback checklist**
- [ ] The checks above pass on the same release candidate that is recorded.
- [ ] The recording shows a real phone/app session; no browser dev tools, credentials, database connection strings, private farmer data or local `.env` values are visible.
- [ ] Use the same approved demo cases and data that passed the live checks; do not edit a result to hide a failure.
- [ ] Export H.264 MP4; play the complete file on the presentation laptop with Wi-Fi disabled.
- [ ] Keep one local copy and one USB/second-device copy.
- [ ] If any live step fails, fix and re-record; do not splice in #43 mock fixtures and call them live results.

#### Three-minute judge Q&A cues

| Likely question | Safe answer |
|---|---|
| Does AI choose the pesticide? | No. AI suggests a possible crop problem. The farmer confirms it. Source-linked records and database rules govern the treatment and amount. |
| What does “not recommended” mean? | It means the pesticide was marked not recommended for that crop in the report. It does not automatically mean the product is banned. |
| How accurate is the photo model? | On 69 held-out tomato test photos, it put the right problem in the top three 56 times and first 36 times. This is a small test set, not a farmer pilot or a diagnosis guarantee. |
| Are the symptom results farmer-validated? | No. The 20 test sentences were written by the team's AI assistant from stored descriptions. Farmer-language evaluation remains a next step. |
| Has MDX-ORACLE reduced pesticide residues? | That has not been measured. It needs a farmer pilot and longer-term comparison with official PRO reports. |
| Is the APEX dashboard live? | Only say yes after the exported app, authentication/authorization, live database and private-window access tests have passed. Otherwise say it is in development. |
| Does 16 m mean the legal spraying distance? | No. It is an input in this prototype flow, not a legal buffer-distance claim. |

**Still to do outside this document:** confirm team name and full names; have a second person check the treatment/data rows against the FAREI pages; record the backup video; run one timed seven-minute rehearsal plus three minutes of Q&A; and send one email submission to the three addresses in the organisers' original email by the deadline. None of those human actions is marked complete here.
