# Technology and guideline check

> **Part of:** [Research](README.md) · **Sections:** P1–P1.1 · **Read with:** [../architecture/overview.md](../architecture/overview.md) (A2), [../organisers.md](../organisers.md)

**At a glance**

- **What it is:** Which Oracle and other technologies we use, and the organisers' guideline check (P1).
- **In plain words:** Oracle Autonomous AI Database with Vector Search and APEX, an OCI VM, our own photo model; extras only if time allows.
- **Related files:** [overview.md (A2)](../architecture/overview.md) · [organisers.md](../organisers.md) · [decisions: stack](../decisions/stack.md)

```mermaid
flowchart LR
  O["Oracle services"] --> U["Used: ADB 26ai, Vector Search, APEX, VM"]
  O --> S["Skipped: Object Storage, Select AI (Q-01)"]
  U --> G["P1.1 guideline check"]
```

## P1 Technology

| Part | Technology | Status |
|---|---|---|
| Database | **Oracle Autonomous AI Database** (26ai), UK South London | Required |
| Hosting | **OCI Compute VM**, Ubuntu | Required (app must be on OCI) |
| Dashboard | **Oracle APEX** on the spare copy `cropdbscratch` (D-46), not the primary database | Required (on your guideline slide) |
| Smart matching | **AI Vector Search** | Our main Oracle feature |
| Dose calculation | **PL/SQL** | Planned |
| Photo diagnosis | Our own MobileNetV3 model, run with ONNX on the OCI VM | Trained 28 Nov |
| Photo storage | **OCI Object Storage** | Only if time allows |
| Backend | Python, FastAPI, `python-oracledb` | Expected |
| Frontend | Mobile-friendly TypeScript | Expected |
| HTTPS | Caddy | Planned |
| Code | VS Code, Claude Code, GitHub | Required: GitHub link |
| Select AI | Plain-English questions for officers | Only if time allows |

```
Farmer phone -> Web app on OCI VM -> Object Storage (photo, only if time allows)
                                  -> Photo AI on the VM (diagnosis)
                                  -> Autonomous AI Database (match, dose, save scan)
Anyone       -> APEX dashboard    -> Autonomous AI Database
```

**Changes from the old architecture picture**
- Spatial is removed. The app asks the farmer if water is within 16 m.
- APEX is added.
- No farmer chatbot. Select AI is optional and for officers only.
- Data source confirmed: FAREI's Guide Agricole 2019 (see below).

**Rule:** AI identifies the problem. Doses come only from verified data in the database.

### P1.1 Guideline check

The photo AI is trained, and the database and its rules are built (#15). "Planned" means covered by this design, not done.

| Guideline | How we meet it | Status |
|---|---|---|
| Team of 3 to 5 | 5 members | Met |
| Uses Autonomous AI Database | Core of the app | Database and rules built (#15) |
| Theme: SDGs for Small Island Developing States | Food security and sustainable agriculture; SDG 2, supported by SDG 12 | Proposed, team to confirm |
| Slides emailed by 3 Dec 23:00 | See [plan.md](../architecture/plan.md) (A15) | To do |
| Indicators, assumptions, validation | See 5 slides below | Drafted |
| Team name | | **You fill in** |
| University / institution | | **You fill in** |
| Members with roles | Roles below | **Add names** |
| Hackathon track | Check the idea fits it | **You fill in** |
| Project title | | **You choose** |
| Description, max 200 words | Draft below | Drafted |
| 7 min pitch, 3 min questions | Timed rehearsal, shared Q&A | Planned |
| Max 5 slides | Outline below | Planned |
| GitHub repository link | Created; private for now, make public before submitting | Make public later |
| Deployed on OCI | Compute VM | Planned |
| APEX workspace | Public residue dashboard | Planned |
| Uses Oracle technology | Table above | Planned |
| Judges can view prototype | Public HTTPS link, public APEX page, backup video | Planned |
| Problem statement | Pesticides used on the wrong crop or above legal limits; health and water risks | Sources found (see Reported cases) |
| Solution and approach | Photo, diagnosis, verified dose, warnings | Planned |
| Innovation | Local verified data, banned-product check, amount per tank, water warning, public residue dashboard | Planned |
| Green economy | Less waste, lower cost, less pollution (expected, not yet proven) | Planned |
| Adoption of Oracle technology | Shown on slide 3 and in the demo | Planned |
| Clear, concise documentation | README: problem, architecture, setup, usage, data sources, limits | To do |
