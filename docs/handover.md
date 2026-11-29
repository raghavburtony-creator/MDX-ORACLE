# Handover: background

> Background only, not a spec. For what we build, read [architecture/](architecture/README.md); for decisions, [decisions/](decisions/README.md).

**At a glance**

- **What it is:** Background: the competition, the team, how the idea and the docs came about. Not a spec.
- **In plain words:** Read it once for context. Anything that matters for the build has moved into the decisions and the architecture fragments.
- **Related files:** [organisers.md](organisers.md) · [plan.md (A15)](architecture/plan.md) · [roles.md (A16)](architecture/roles.md) · [Decision log](decisions/README.md)

```mermaid
flowchart LR
  I["Idea: residue reports show wrong-crop and high-dose use"] --> R["Research P1-P8"]
  R --> S["Specs A1-A19"]
  S --> B["Build issues #6-#24"]
```

## The competition

The **Island Innovation Challenge 2026**, run by Oracle and Middlesex University Mauritius. Theme: the Sustainable Development Goals for Small Island Developing States. In-person pitch on **Friday 4 December 2026**; slides due Thursday 3 December, 23:00. Full rules: [organisers.md](organisers.md).

## The team

Five people in Mauritius, none with an agriculture background, so the docs explain farming terms simply and back every claim with a source.

| Person | GitHub | Tool |
|---|---|---|
| Repo owner | `raghavburtony-creator` | Claude Code |
| Bhantoo (Dhruv) | `dhruv-bhantoo` | Claude Code |
| Roni | `ronisahajoo` | Claude Code |
| Ismail | `urhomeboyismail` | Claude Code |
| Shruti | `shruti-beegoo` | Codex |

## How the idea started

The Ministry's residue reports show that most problems are pesticides **used on the wrong crop or at too high a dose**, not banned products ([evidence.md](research/evidence.md), P4.1). FAREI's Guide Agricole 2019 gives the right product and dose per crop, but in a long PDF written in French. The app puts that guide, the newer legal lists and a photo diagnosis in a farmer's phone.

## How the docs came to this shape

On 28 Nov 2026 the root files `ARCHITECTURE.md`, `PLAN.md`, `TASKS.md`, `CALCULATION.md` and `ORGANISERS_INSTRUCTIONS.md` were split, word for word, into the fragments under `docs/`, following the structure of [0ffrian/SphereX](https://github.com/0ffrian/SphereX) (D-23). The parts of `PLAN.md` that were already superseded are kept below.

## Team meeting agenda (26 Nov, now mostly decided)

**Decide first (they block work)**
1. **Photo model:** decided 28 Nov, our own model (see [ml/README.md](../ml/README.md)).
2. **Track:** which announced track we enter, and whether the idea is framed to fit it.
3. **Roles:** a name for each of the 5 roles below, plus a second person to check the pesticide data.
4. **Backend language:** Python expected (see [overview.md](architecture/overview.md#a21-components), A2.1); confirm with whoever builds it.
5. **Crops:** decided 28 Nov, tomato, chilli and cabbage.

**Decide this week**
6. **App language:** English, French, Kreol or a mix. Many farmers prefer Kreol or French, and the FAREI guide is in French.
7. **Names:** team name and project or app name (needed for the submission form).
8. **Real users:** does anyone know a farmer or extension officer who could give us local photos, try the app or give a short quote for the pitch?
9. **Cloud account:** whose Oracle account holds the resources, who watches the $300 credit, and confirming everything is in UK South London.
10. **Shared passwords:** how to share database and cloud passwords safely (a password manager, not WhatsApp or GitHub).
11. **GitHub workflow:** one repo, branches and pull requests, and who reviews them.
12. **Daily check-in:** a fixed 15-minute time each day.
13. **Feature freeze:** agree that nothing new is added after 2 Dec.
14. **Pitch:** who presents which slide, who demos, who answers the judges, and who records the backup video.

## Roles (first proposal, 26 Nov)

1. Database: tables, Vector Search, PL/SQL dose calculation
2. Backend: photo upload, photo AI, database connection
3. Frontend: farmer screens, three taps, warnings
4. Cloud and dashboard: VM, deployment, HTTPS, APEX
5. Data, documentation and pitch: pesticide data and sources, README, slides

*Current roles are in [roles.md](architecture/roles.md) (A16).*

## Order of work (first proposal, 26 Nov)

| Date | Goal |
|---|---|
| 28-30 Nov | See the current timeline in [plan.md](architecture/plan.md) (A15) |
| 1 Dec | APEX dashboard: **real PRO residue results** (crop, village, pesticide, above limit or not recommended) typed from the monthly reports, plus scans from our app (labelled as demo data) |
| 2 Dec | Documentation, slides, stop adding features |
| 3 Dec | Record backup video, rehearse |
| 4 Dec | Pitch |

**Fallbacks:** if photo results for a crop are unreliable, offer typing only. If pesticide data is incomplete, cover only 2 or 3 crops with verified data.

