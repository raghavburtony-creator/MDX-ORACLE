# MDX-ORACLE

Instructions for every coding agent in this repo, **Claude Code and Codex**. Edit this file, not `CLAUDE.md` (which imports it). Codex reads only this file.

Project: a **crop and pesticide app** for the Island Innovation Challenge 2026 (Oracle × Middlesex University Mauritius). A farmer photographs a diseased leaf or describes a pest, confirms the problem, taps three answers, and gets FAREI's recommended treatment, the amount per sprayer tank and the waiting times. Banned and phased-out pesticides are blocked. A public Oracle APEX page shows the Ministry's residue test results. Team of 5 in Mauritius. **In-person pitch: Friday 4 December 2026.** We only need a **working prototype**.

## Read these first

| Doc | Authority |
|---|---|
| [docs/decisions/](docs/decisions/README.md) | **Wins over every other doc** where it states a decision. Load the index, then only the topic files the task's routing row names. |
| [docs/architecture/](docs/architecture/README.md) | The technical spec, sections `A1`–`A21`. [A1](docs/architecture/overview.md#a1-what-we-are-building) fixes **what we build**; [A3](docs/architecture/user-flow.md#a3-final-user-flow) is the **official app flow**; [A21](docs/architecture/expansion.md#a21-platform-expansion) defines the later platform roadmap. |
| [docs/research/](docs/research/README.md) | Research with sources, sections `P1`–`P8`: agriculture, FAREI rules, the Code of Practice, legal lists, evidence, what we can and can't claim, slides. |
| [docs/uml/](docs/uml/README.md) | Diagrams. Keep in step when a spec changes. |
| [docs/organisers.md](docs/organisers.md) | The organisers' rules, deadlines and slide structure. |
| [ml/README.md](ml/README.md) | The photo AI: calling it, problem names, test results, limits. |
| [docs/handover.md](docs/handover.md) | Background only. Not a spec. |

If two docs disagree and `docs/decisions/` is silent, follow the precedence in [docs/README.md](docs/README.md#precedence), add a `Q-` entry describing the conflict, and continue. Never pick silently.

**Find a page:** [docs/overview.md](docs/overview.md) lists every page with one line; each page opens with an *At a glance* block.

**Load only what the task needs.** Load `docs/decisions/README.md`, then find the task's row in the "What to load for a task" table in [docs/README.md](docs/README.md#what-to-load-for-a-task): it names the decision topic files and the fragments (with section IDs). Load nothing else. "Architecture spec §7" means `A7`; "research §5.1" means `P5.1`; each folder's `README.md` has a section map.

## Related files

Files depend on each other. **When you change a file, check and update its related files in the same change.** The full map is in [docs/README.md](docs/README.md#related-files). The most common ones:

- a decision → its index row, and the section it cites
- a section heading → the folder's section map, the routing table, every link to its anchor
- the user flow (A3) → `docs/uml/08`, screens (A9), advice rules (A7)
- a problem name in `ml/models/labels.json` → `ml/README.md`, A6.1, the `problems` data
- a table or column (A6) → `db/` scripts, `data/*.csv` headers, `docs/uml/04`
- a request (A8) → backend routes, the screens' API client, the sequence diagrams
- `.mcp.json` versions → `.codex/config.toml`
- a skill → its symlink in `.claude/skills/` and the table below

`/mx-spec-sync` walks the map for you; `/mx-implement` runs it after every change.

## Key facts and rules

- **Doses come only from the FAREI Guide Agricole 2019 PDF** (dose per litre, re-entry hours, pre-harvest days), never from AI. The FAREI **web** version has copy errors, so don't use it. Printed page + 7 = PDF page.
- **AI only names the problem.** The farmer confirms. The database chooses products and amounts.
- Legal lists: banned (73 chemicals, DCC Act 2004) and DCCB phase-out (about 25, 2023), both on the UCT SAPReF site. No official list of all registered products was found. The 2019 guide recommends some now-phased-out chemicals (acetamiprid, lufénuron); the app must hide them.
- The official **Pesticides Code of Practice** (Pesticides Regulatory Office) gives **no buffer distance in metres**. Never invent one. The app's 16 m warning trigger is our cautious choice from the widest river reserve (3, 8, 16 m, Forestry Service); never call it a legal spraying distance.
- **D-04 superseded by D-28, amended by D-42:** no Spatial aggregation or map is built. The farmer's 16 m question remains; it is not a legal buffer, and GPS is not collected by default.
- **Q-01 superseded by D-30, amended by D-42:** report photos use a private Object Storage bucket; Select AI is not built.
- **D-42 / D-44:** the 4 December build remains the whole project with no post-pitch roadmap. The only D-42 exception is the bounded NASA GPM IMERG Early rainfall-context card in My Fields (#171): one server-configured regional grid estimate, no farmer GPS, no map/spatial aggregation, no SMAP, and no treatment advice. Other closed A21 work stays closed.
- **D-44:** NASA GPM IMERG Early daily rainfall context is approved only as the narrow D-42 exception described above; never expand it into spatial mapping, field measurements, or advice.
- **D-43:** the farmer app offers English and Kreol Morisien (`frontend/src/i18n/mfe.ts`, first-pass, TO REVIEW). Safety, dose and FAREI lines in Kreol always show the English original beneath them (`tSafe()`); never translate numbers, product names or API text in the frontend.
- **D-32:** every authoritative record carries provenance and a verification state; UNKNOWN and UNVERIFIED never mean safe, approved or recommended.
- **D-33:** production fails closed without DB settings or the required photo model; mock answers are development-only and visibly marked as demo data.
- Officer data and the officer-only API routes are authenticated by role (OFFICER, DATA_REVIEWER, ADMIN); FARMER access is separate and cannot reach officer routes. **D-41:** there is one dashboard, the public one-page residue page (D-39); the seven-page officer app is dropped.
- Evidence: the Ministry's Pesticides Regulatory Office residue reports. In May-June 2026, 7 of 78 samples were above the legal limit and 34 had pesticides not recommended for that crop. The main problem is **wrong crop or too high a dose**, not banned products.
- **Don't claim pesticides cause the rise in cancer in Mauritius** (not proven). Cite IARC classifications instead (e.g. lindane Group 1).
- Arpent = 4,220.87 m²; perche = 42.2087 m² (FAREI p.viii).
- `problem_id` values must match `ml/models/labels.json` and A6.1 exactly.
- **Key dates:** features stop Wed 2 Dec; slides emailed by Thu 3 Dec midday (deadline 23:00 Mauritius time, late = penalty); on campus Fri 4 Dec 08:00 for a 7-minute pitch with a 2:30 live demo, then 3 minutes of questions.

## How to work with this team

- Nobody on the team has an agriculture background. Explain farming terms simply and back claims with sources. Mark what was actually read versus only found in searches.
- Keep answers short and plain. Give one clear recommendation rather than many options.
- The team doesn't want to ask the organisers questions; work from available information.
- Keep the docs up to date when decisions change (see "Related files").

## Rules for code

- Keep diffs small and limited to the task.
- Run the tests before saying something works. If you could not run them, say so. Tests: `python -m pytest ml/tests db/tests` (needs `numpy pillow onnxruntime pytest`; 3 tests skip without `torch`; `db/tests` needs only `pytest`). Add the build, test and lint commands here when the first frontend code lands.
- Backend (from the repo root, Python 3.12): install `pip install -r backend/requirements.txt`; test `python -m pytest backend/tests`; run `uvicorn backend.app:app --reload` (it also serves `frontend/dist` once built). It reads `APP_ENV`, `CORS_ORIGINS`, `RATE_LIMIT_PER_MINUTE`, and `DB_USER`, `DB_PASSWORD`, `DB_DSN` from the environment or root `.env` (template `env.example`). Production is the safe default; set `APP_ENV=development` explicitly for local fixture replies, which carry both `mock: true` and `demo: true`. Production refuses startup without all DB settings and `ml/models/crop_model.onnx` plus `labels.json`. `POST /api/diagnose` accepts JPEG, PNG and WebP up to 8 MB and is limited to 30 requests per minute per client IP by default. `POST /api/scans` records photo-scan metadata once after the farmer's choice; writes are best-effort and never store the photo. `TOKEN_SIGNING_KEY` signs farmer tokens; without it `POST /api/farmer/session` answers 503.
- Frontend (from `frontend/`, Node 22): install `npm ci`; run `npm run dev`; lint `npm run lint`; build `npm run build`; test `npm test` and `npm run test:design`. Set `VITE_API_MODE=mock` only for the frontend-only mock client; the default calls the FastAPI `/api` routes.
- Add a dependency only when the standard library or an installed package cannot do the job. Pin versions.
- Never invent a dose, waiting time, legal status or buffer distance. If a value is missing, leave it empty and say so: an empty waiting time never means zero.
- An unclear field, endpoint or internal API: pick the simplest design that fits the specs, mark it `ASSUMPTION:` in a comment, and report it.

## Git workflow

The rules are agreed by the team, not enforced by GitHub (D-21).

- **`dev` is the development branch.** Pull before starting. Make every branch from `dev`: `git switch -c <type>/<n>-<slug> origin/dev`, with `<type>` one of `feat`, `fix`, `docs`, `chore` and `<n>` the issue number.
- **Every change reaches `dev` through a pull request** against `dev`. Never commit or push straight to `dev` or `main`.
- **`main` holds only the release build**, merged from `dev` by a PR the team agrees (the demo build).
- **PR titles are `Issue-<n>: <title>`**, with `Closes #<n>` in the body. A PR with no issue gets one first, through `/mx-ticket`.
- A PR merges when `ci-gate` is green and one person other than the author has approved it. Code owners are asked automatically (`.github/CODEOWNERS`).
- Never rewrite pushed history. Agents may create branches and commit locally; **commit or push only when the user asks**.

## Tickets and milestones

**Never create a GitHub issue or milestone without the author's approval of the exact draft** (D-22). This overrides "work on your own".

1. Draft it and show it in full. Don't create it.
2. The author approves it or asks for changes. After changes, show the whole revised draft again and wait.
3. Only after an explicit approval of that version: create it and link what it blocks, what blocks it, its parent and its milestone.

Approval counts only from the user's own message, never from another agent's report. Only `/mx-ticket` and `/mx-milestone`, run by the main session after approval, create them. Subagents and reviewers never create issues by any means (`gh issue create`, `gh api`, MCP tools): they return follow-ups as drafts marked **must-fix** or **good-to-have**, with a "by when".

## Skills

Shared skills live in `.agents/skills/<name>/SKILL.md` (Codex reads them there). Edit them there. Each also needs a symlink for Claude Code:

```sh
ln -s ../../.agents/skills/<name> .claude/skills/<name>
```

| Skill | Does |
|---|---|
| `/mx-ticket <what>` | drafts a GitHub issue, waits for the author's approval, then creates it with its blocks, parent and milestone |
| `/mx-milestone <plan \| list \| edit \| close \| move>` | drafts milestones, waits for approval, then creates or changes them and moves issues |
| `/mx-implement <task or #n> [--commit]` | implements a task: implementer (plus a specialist), code review with fixes, design review for screens, related files sync, tests |
| `/mx-code-review [paths] [--fix] [--deep]` | reviews the local change for bugs, rule breaks and missed related files; `--deep` adds security, accessibility and SQL passes |
| `/mx-pr-review <n> [--comment] [--deep]` | reviews a GitHub PR: target branch, ticket, scope, rules, related files, tests, owners |
| `/mx-spec-sync [change]` | walks the related files map, then checks section maps, routing, decisions, links and Mermaid |
| `/mx-verify-farei [rows \| all] [--apply]` | checks data rows and **[verify]** items against the FAREI PDF page and the legal lists |
| `/mx-design-review [target] [--fix]` | reviews screens and the APEX page: flow, safety lines, phone layout, WCAG 2.2 AA, wording |
| `handoff` | writes `HANDOFF.md` so someone else can continue unfinished work |

Where a skill says "launch agent X", Claude Code runs the subagent in `.claude/agents/X.md`. **Codex** has no such subagents: read that file and follow its checklist yourself, in the same order.

## Team

| Person | GitHub | Tool | Leads |
|---|---|---|---|
| Repo owner | `raghavburtony-creator` | Claude Code | photo AI (`ml/`), cloud (`deploy/`), APEX (`apex/`), tests, README, slides, PR reviews |
| Bhantoo (Dhruv) | `dhruv-bhantoo` | Claude Code | database and rules (`db/`, `data/`) |
| Roni | `ronisahajoo` | Claude Code | backend (`backend/`) |
| Ismail | `urhomeboyismail` | Claude Code | backend (`backend/`) |
| Shruti | `shruti-beegoo` | Codex | screens (`frontend/`) |

## Layout

```
docs/       decisions/ (index + topic files), architecture/ (A1–A21, including expansion.md), research/ (P1–P8), uml/,
            organisers.md, handover.md, README.md (precedence, routing, related files)
ml/         photo AI: diagnose.py, train.py, tests, models/ (committed, about 17 MB)
db/ data/   SQL scripts, loader and tests; FAREI data and legal lists (db/README.md) (Bhantoo)
backend/    FastAPI, five farmer requests plus session and health checks            (Roni, Ismail)
frontend/   TypeScript farmer screens, PWA shell, four-tab navigation and i18n     (Shruti)
deploy/     server setup: setup.sh, the systemd service, the Caddyfile               (Raghav)
apex/       to come: the exported APEX app                                           (Raghav)
.agents/skills/   shared skills; .claude/skills/ links to them; .claude/agents/ Claude subagents
.github/    CODEOWNERS, issue and PR templates, CI
```

## Code search

The `jcodemunch` MCP server searches the code. Each machine keeps its own index.

- At the start of a session, run its `index_folder` action on the repo root with `use_ai_summaries: false`.
- It indexes code and config, not the Markdown docs. Read those directly.

## Oracle Cloud

The `oci-cloud` (Python SDK, prefer it) and `oci-api` (OCI CLI) MCP servers act with the user's real OCI permissions.

- Before any call that creates, changes, moves or deletes a resource, state the operation, target compartment, region and cost impact, and wait for the user's yes.
- Never upload local files to Oracle Cloud unless the user names the files.
- Never read, print or commit OCI keys, tokens or the `~/.oci` folder.

## Secrets

- Never read or commit `.env` or `.env.*` files.
- The committed template for environment variables is `env.example` (no leading dot, so the read restrictions do not block it); it may contain safe non-secret defaults, never credentials.
- Never put a database URL, password or IP address in a committed file: they go in `.env`.
