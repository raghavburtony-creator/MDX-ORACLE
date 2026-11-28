@AGENTS.md

<!-- Add only Claude Code-specific notes below. Shared rules go in AGENTS.md. -->

# Project: crop and pesticide app (Island Innovation Challenge 2026)

Hackathon by Oracle × Middlesex University Mauritius. Team of 5, based in Mauritius. **In-person pitch: 4 December 2026.** We only need a **working prototype**, not a full app.

**Idea:** a farmer photographs (or describes) a crop problem, and the app gives FAREI's recommended treatment, the exact amount per sprayer tank and the waiting times. It blocks banned and phased-out pesticides. Officers see a dashboard of the Ministry's residue test results.

## Read these first
- [ARCHITECTURE.md](ARCHITECTURE.md#what-we-are-building): **what we are building**, agreed 28 Nov. Every other document follows it.
- [ORGANISERS_INSTRUCTIONS.md](ORGANISERS_INSTRUCTIONS.md): the organisers' email (theme, slides, deadlines, event day).
- [ARCHITECTURE.md](ARCHITECTURE.md#final-user-flow): **official app flow** and technical design. Wins over PLAN.md.
- [TASKS.md](TASKS.md): roles, checklists and timeline.
- [ml/README.md](ml/README.md): photo AI, problem names, test results, limits.
- [CALCULATION.md](CALCULATION.md): amount per tank; whole-field method (next step).
- [PLAN.md](PLAN.md): research. Agriculture basics, FAREI rules, the Code of Practice, legal lists, Mauritius evidence, what we can and can't claim, sources, slides.

## Submission requirements (from the organisers' slide)
Team name, institution, members and roles, track, title, description (max 200 words); 7 min pitch + 3 min questions; max 5 slides; GitHub repo link; app deployed on OCI; Oracle APEX workspace; uses Oracle technology; judges can view the prototype; problem, solution, innovation, green-economy impact; clear documentation. The slide itself is marked "Confidential – Oracle Internal": never put an image of it in the repo.

## Organisers' email (received 28 Nov; newer than the slide)
- Theme: **SDGs for Small Island Developing States (SIDS)**. Show the problem's relevance to SIDS and the SDG contribution.
- **Slides due Thu 3 Dec, 23:00** Mauritius time, by email, one per team, max 5, PPT/PPTX/PDF, file named `TeamName_TeamLeaderFullName`. Late = penalty.
- Fri 4 Dec: arrive **08:00**. 7 min presentation including a 2:30 live demo, plus 3 min questions.
- Fixed slide structure and timings: see [PLAN.md](PLAN.md#5-slides-7-minutes).
- Oracle use must be shown in the live demo and justified against a simpler alternative.
- The slide requirements above (GitHub, OCI, APEX, description) aren't mentioned in the email; keep meeting them.

## Decisions made
- Custom web app (VS Code + Claude Code + GitHub) on an OCI Compute VM, plus an **APEX** dashboard on the same database.
- **Oracle Autonomous AI Database** (26ai) holds all data and logic: Vector Search for symptom matching, PL/SQL for the legal filter and dose.
- **No Spatial/GPS:** the app asks "Is there a river, stream, pond or drain within 16 m?"
- **Photo AI is core** (decided 28 Nov): our own MobileNetV3 model in `ml/models`, run with ONNX on the VM. Typed symptoms cover pests and act as backup. Below 75% confidence the app says "Not sure". The farmer always confirms.
- Farmer answers three taps: tank size, days to harvest, water within 16 m. **No crop age question** (decided 28 Nov): tomato late blight uses FAREI's "disease already there" products; chilli anthracnose gets FAREI's advice and "Contact FAREI". No questions for virus, healthy or no FAREI treatment.
- Amount shown per tank. Not in the prototype: spray diary, whole-field amounts, bee and weather reminders, chemical-family check, French and Kreol.
- TypeScript screens, Python backend (expected; confirm).
- **Prototype crops:** tomato, chilli and cabbage. Build tomato end to end first. A crop shows "Coming soon" only if its data isn't checked in time.
- Run on **Always Free** resources. All 5 accounts: $300 credit each, 365 days, no card, so we can't be billed. Accounts can't be linked; keep everything scripted in GitHub to move accounts.

## Still to decide (team meeting)
- Team name, **team leader**, app name, roles.
- Confirm track and SDGs (proposed: Food security and sustainable agriculture; SDG 2, supported by SDG 12).

## Key facts and rules
- **Doses come only from the FAREI Guide Agricole 2019 PDF** (dose per litre, re-entry hours, pre-harvest days), never from AI. The FAREI **web** version has copy errors, so don't use it. Printed page + 7 = PDF page.
- Legal lists: banned (73 chemicals, DCC Act 2004) and DCCB phase-out (about 25, 2023), both on the UCT SAPReF site. No official list of all registered products was found. The 2019 guide recommends some now-phased-out chemicals (acetamiprid, lufénuron); the app must hide them.
- The official **Pesticides Code of Practice** (Pesticides Regulatory Office) gives **no buffer distance in metres**. Never invent one. The app's 16 m warning trigger is our cautious choice from the widest river reserve (3, 8, 16 m, Forestry Service); never call it a legal spraying distance.
- Evidence: the Ministry's Pesticides Regulatory Office residue reports. In May-June 2026, 7 of 78 samples were above the legal limit and 34 had pesticides not recommended for that crop. The main problem is **wrong crop or too high a dose**, not banned products.
- **Don't claim pesticides cause the rise in cancer in Mauritius** (not proven). Cite IARC classifications instead (e.g. lindane Group 1).
- Arpent = 4,220.87 m²; perche = 42.2087 m² (FAREI p.viii).

## How to work with this user
- Nobody on the team has an agriculture background. Explain farming terms simply and back claims with sources. Mark what was actually read versus only found in searches.
- Keep answers short and plain. Give one clear recommendation rather than many options.
- The user doesn't want to ask the organisers questions; work from available information.
- Keep ARCHITECTURE.md, TASKS.md and PLAN.md up to date when decisions change.
- Never commit passwords, keys or `.env`.
