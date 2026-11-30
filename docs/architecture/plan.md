# Team tasks and timeline

> **Part of:** [Architecture spec](README.md) · **Sections:** A15–A15.7 · **Implements:** [D-02](../decisions/scope.md), [D-21](../decisions/process.md) · **Read with:** [roles.md](roles.md) (A16), [build-steps.md](build-steps.md) (A17), [../organisers.md](../organisers.md)

**At a glance**

- **What it is:** Team tasks and the timeline to the pitch (A15).
- **In plain words:** Tomato first end to end, then chilli, cabbage and the dashboard; features stop Wed 2 Dec. If late, drop chilli and cabbage photos first.
- **Related files:** [roles.md (A16)](roles.md) · [build-steps.md (A17)](build-steps.md) · [organisers.md](../organisers.md) · [risks.md (A18)](risks.md)

```mermaid
flowchart LR
  S["Sat 28: setup"] --> U["Sun 29: data + mocks"]
  U --> M["Mon 30: tomato end to end"]
  M --> T["Tue 1: chilli, cabbage, APEX"]
  T --> W["Wed 2: stop features"]
  W --> H["Thu 3: slides"]
  H --> F["Fri 4: pitch"]
```

## A15 Team tasks (updated Saturday 28 November 2026)

**Pitch: Friday 4 December. Stop adding features: Wednesday 2 December.** Rules and deadlines: [organisers.md](../organisers.md).

### A15.1 The app
**The agreed list of what we build, and what we don't, is in [overview.md](overview.md#a1-what-we-are-building) (A1).**

A farmer takes or uploads a photo of a diseased leaf, or types what they see (insects, holes). AI suggests the problem. The farmer confirms. The app shows FAREI's treatment, the amount per sprayer tank and the waiting times, and blocks banned and phased-out pesticides. Officers see Ministry residue results on an Oracle APEX dashboard.

**Scope boundary:** A15 records the 4 December competition prototype. The wider post-prototype platform is specified separately in [A21](expansion.md) and tracked by [epic #56](https://github.com/raghavburtony-creator/MDX-ORACLE/issues/56); it must not be mistaken for features already delivered in this timeline.

```
Phone (TypeScript screens)
   │
Oracle Cloud server: Python backend + photo AI
   │
Oracle Autonomous AI Database: data, symptom search, legal filter, dose, APEX dashboard
```

### A15.2 The flow

The flow is in [user-flow.md](user-flow.md) (A3). It used to be copied here; it is kept in one place now.

The detailed rules are in [user-flow.md](user-flow.md#a3-final-user-flow) (A3). Read them before coding. If the flow changes, update the files in the related files map ([docs/README.md](../README.md#related-files)).

**Rules for everyone**
- AI only names the problem. Treatments and doses come from the database, typed from the [FAREI Guide Agricole 2019 PDF](https://farei.mu/farei2021/wp-content/uploads/2024/08/Guide_Agricole_2019.pdf) with the page number. PDF page = printed page + 7.
- Tomato, chilli and cabbage are all in the prototype. Build tomato end to end first. A crop shows "Coming soon" only if its data isn't checked in time. Don't hard-code tomato.
- Never put in GitHub: passwords, `.env`, a picture of the organisers' submission guidelines slide, FAREI's PDF or photos.

### A15.3 Where we are
| Part | State |
|---|---|
| Photo AI (`ml/`) | **Trained and working** on a laptop: 36 of 69 tomato test photos right first, 56 in top 3 |
| App flow | Agreed version in [user-flow.md](user-flow.md) (A3) |
| GitHub repo | Created; private for now |
| Database | The repository seed now has 3 crops, 35 problems, 178 treatments and 49 symptom sentences. Only the original 15 tomato early-blight/whitefly rows are human-verified; the 87 new chilli/cabbage treatments remain `UNVERIFIED`. The recorded `cropdb` results are from the pre-#17 tomato-only load: run `03_seed.sql`, `04_embeddings.sql` and the updated checks before claiming live three-crop support ([db/README.md](../../db/README.md)). |
| Backend (`backend/`) | Photo diagnosis works; the other three requests return made-up replies until #8 and #9 (29 Nov) |
| Screens, server, dashboard, slides | Not in the repo yet. Tick off anything already done elsewhere |

### A15.4 Agree together first (today)
1. **Problem names:** disease names in [ml/README.md](../../ml/README.md), pest names in [database.md](database.md) (A6.1).
2. **Messages between screens and backend** (proposal):

| Request | Sends | Gets back |
|---|---|---|
| `POST /api/diagnose` | photo, crop | up to 3 problems with confidence |
| `POST /api/symptoms` | crop, text | up to 3 problems |
| `POST /api/recommend` | problem_id, tank litres, days to harvest, water within 16 m (yes / no / not sure) | allowed and hidden treatments with reasons, amount per tank, waiting times, FAREI page, advice |
| `GET /api/check-product?q=` | product or ingredient name | Banned, Phasing out, Restricted, Recommended or Unknown |

3. A name for each role below, and for the data checker. **Done:** see [roles.md](roles.md) (Q-14).
4. **Team name and team leader** (needed for the slide file name and email subject).
5. **Track and SDGs** (accepted, Q-17: Food security and sustainable agriculture; SDG 2 *Zero hunger*, supported by SDG 12 *Responsible consumption and production*).

### A15.5 Timeline
| Day | Goal |
|---|---|
| Sat 28 | Agree names and requests; repo, database, server; start tomato data; train model |
| Sun 29 | Tomato data checked; tables loaded; backend and screens working with made-up answers |
| Mon 30 | Tomato works end to end on the public link |
| Tue 1 | Chilli and cabbage; APEX dashboard |
| Wed 2 | Stop features; fix, README, finish slides |
| Thu 3 | **Email slides by midday** (deadline 23:00); backup video, rehearsal |
| Fri 4 | Arrive 08:00; pitch |

**Laptop fallback (#43):** the local runbook is in [A14.2](testing.md#a142-local-laptop-fallback-rehearsal-43). Build and install dependencies before switching Wi-Fi off; use the localhost backend in development mode, never as live FAREI/Oracle data. The independent airplane-mode rehearsal is still pending.

### A15.6 If we run late, drop in this order
1. Photos for chilli and cabbage (use typed symptoms)
2. Chilli and cabbage altogether
3. Extra dashboard charts (keep at least one APEX page: it's required)

**Not building:** spray diary, whole-field amounts, bee and weather reminders, chemical-family check, French and Kreol.

### A15.7 Build order
See the roles and checklists in [roles.md](roles.md) (A16) and the build steps in [build-steps.md](build-steps.md) (A17).
