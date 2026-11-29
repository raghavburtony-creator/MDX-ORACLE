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

> Pesticide misuse can harm farmers, consumers and the waters around Mauritius. Our web app helps farmers treat crop problems more safely. A farmer photographs a diseased leaf or describes a pest. Our AI suggests the likely problem and the farmer confirms it. Oracle Autonomous AI Database matches typed symptoms with AI Vector Search, removes banned and phased-out pesticides, checks the harvest waiting time and calculates how much of FAREI's recommended treatment to mix in each sprayer tank. The app warns about spraying near water. Agricultural officers view Ministry residue test results on an Oracle APEX dashboard. Running on Oracle Cloud Infrastructure, the app aims to reduce unnecessary spraying, save farmers money and protect health and marine life.

Remove any feature from this text that is not working at submission.

### P7.1 5 slides (7 minutes)

Structure and timings are from the organisers' email (received 28 Nov). The contents are our proposal.

| Slide | Time | Must include | Our content |
|---|---|---|---|
| 1 Project overview | 0:45 | Title, track, institution, members and roles, SDGs, short description, opening statement | Opening: "In May-June 2026, 34 of 78 samples tested had a pesticide not recommended for that crop." Track: food security and sustainable agriculture. SDG 2, supported by SDG 12 |
| 2 Problem | 1:00 | Problem, users and stakeholders, why it matters for SIDS, evidence | Users: vegetable farmers. Also: FAREI, Pesticides Regulatory Office, consumers. Residue findings (7 of 78 above the legal limit). SIDS: limited land, runoff reaches the sea (find a source or say it's our reasoning) |
| 3 Solution and demo | 1:00 + 2:30 demo | Simple explanation, architecture, Oracle technology and why, prototype link, live demo | Diagram from [overview.md](../architecture/overview.md#a2-overview) (A2), Oracle table below |
| 4 Innovation and impact | 1:15 | Difference from existing apps, impact, SDG contribution, indicators, assumptions, validation | See below |
| 5 Next steps | 0:30 | Next steps, other SIDS, partners needed, take-home message | Data check with FAREI, farmer pilot, more crops, Kreol and French. Other islands: swap in their official guide and legal lists |

**Demo (2:30), only what works:** tomato leaf photo, confirm, three taps, result with a hidden product (1:15); typed whitefly symptoms, acetamiprid hidden as phased out (0:45); APEX dashboard (0:30).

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
| APEX | Officer dashboard | Dashboard on the same data without writing a second app |
| OCI Compute | Hosts app and photo AI | Public link, Always Free |

**Indicators** (targets are proposals; report only measured results)
- Photo AI: right answer in the top 3 for 56 of 69 tomato test photos (measured on a laptop).
- Symptom search: right problem in the top 3 for 18 of 20 test sentences, first for 11 (target 16 in the top 3; measured 29 Nov on tomato, with sentences written by the team's AI assistant after reading the stored descriptions, not by farmers).
- Dose: every hand-worked test case matches FAREI (target).
- Safety: banned and phased-out products never recommended in tests (target).
- After a pilot: time to get an answer; share of residue samples with a non-recommended pesticide (long term).

**Assumptions:** farmers have a phone with internet and can read English; the 2019 guide is still current apart from the legal lists; farmers follow the advice.

**Validation:** automated tests; a second person checks the data against the PDF; then FAREI officers review the data and a small farmer pilot compares the app's advice with an officer's.
