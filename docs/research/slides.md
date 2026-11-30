# Description and slides

> **Part of:** [Research](README.md) · **Sections:** P7–P7.1 · **Read with:** [../organisers.md](../organisers.md) (slide structure), [evidence.md](evidence.md) (P4)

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
| 5 Next steps | 0:30 | Next steps, other SIDS, partners needed, take-home message | Complete phone flow and deployment; FAREI / PRO review; farmer pilot; French and Kreol; adapt only with each island's official guide and legal lists |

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