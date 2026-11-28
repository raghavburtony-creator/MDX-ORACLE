<<<<<<< HEAD
@AGENTS.md

<!-- Add only Claude Code-specific notes below. Shared rules go in AGENTS.md. -->
=======
# Project: crop and pesticide app (Island Innovation Challenge 2026)

Hackathon by Oracle × Middlesex University Mauritius. Team of 5, based in Mauritius. **In-person pitch: 4 December 2026.** We only need a **working prototype**, not a full app.

**Idea:** a farmer photographs (or describes) a crop problem, and the app gives FAREI's recommended treatment, the exact amount per sprayer tank and the waiting times. It blocks banned and phased-out pesticides. Officers see a dashboard of the Ministry's residue test results.

## Read these first
- [ARCHITECTURE.md](ARCHITECTURE.md#final-user-flow): **official app flow** and technical design. Wins over PLAN.md.
- [TASKS.md](TASKS.md): roles, checklists and timeline.
- [ml/README.md](ml/README.md): photo AI, problem names, test results, limits.
- [CALCULATION.md](CALCULATION.md): amount per tank; whole-field method (next step).
- [PLAN.md](PLAN.md): research. Agriculture basics, FAREI rules, the Code of Practice, legal lists, Mauritius evidence, what we can and can't claim, sources, slides.

## Submission requirements (from the organisers' slide)
Team name, institution, members and roles, track, title, description (max 200 words); 7 min pitch + 3 min questions; max 5 slides; GitHub repo link; app deployed on OCI; Oracle APEX workspace; uses Oracle technology; judges can view the prototype; problem, solution, innovation, green-economy impact; clear documentation. The slide itself is marked "Confidential – Oracle Internal": never put an image of it in the repo.

## Decisions made
- Custom web app (VS Code + Claude Code + GitHub) on an OCI Compute VM, plus an **APEX** dashboard on the same database.
- **Oracle Autonomous AI Database** (26ai) holds all data and logic: Vector Search for symptom matching, PL/SQL for the legal filter and dose.
- **No Spatial/GPS:** the app asks "Is there a river, stream, pond or drain within 16 m?"
- **Photo AI is core** (decided 28 Nov): our own MobileNetV3 model in `ml/models`, run with ONNX on the VM. Typed symptoms cover pests and act as backup. Below 75% confidence the app says "Not sure". The farmer always confirms.
- Farmer answers three taps: tank size, days to harvest, water within 16 m. Crop week only for late blight and chilli anthracnose. No questions for virus, healthy or no FAREI treatment.
- Amount shown per tank. Whole-field totals and spray diary are not in the prototype.
- TypeScript screens, Python backend (expected; confirm).
- **Prototype crops:** tomato end to end first, then chilli and cabbage ("Coming soon" until checked); lettuce only if time allows.
- Run on **Always Free** resources. All 5 accounts: $300 credit each, 365 days, no card, so we can't be billed. Accounts can't be linked; keep everything scripted in GitHub to move accounts.

## Still to decide (team meeting)
- Track, team name, app name, roles.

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
>>>>>>> a1fed6ed78cb55fd0e4cd71f1278ac011061e0af
