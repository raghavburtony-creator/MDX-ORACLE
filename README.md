# MDX-ORACLE

A crop and pesticide decision-support app for the Island Innovation Challenge 2026 (Oracle × Middlesex University Mauritius). A farmer photographs a diseased leaf or describes a pest, confirms the problem, and gets FAREI's recommended treatment, the amount per sprayer tank and the waiting times. Banned and phased-out pesticides are blocked. The wider platform roadmap adds provenance, protected farmer reports and Spatial aggregation; those capabilities are specified in [A21](docs/architecture/expansion.md) and are not claimed as deployed. There is one dashboard: the public residue page (D-41).

> **Status (30 Nov 2026):** the photo AI, FastAPI backend and first TypeScript farmer screens are in place. The installable PWA shell works locally; the live HTTPS deployment, complete result screen and dashboard are still being built. Development happens on [`dev`](https://github.com/raghavburtony-creator/MDX-ORACLE/tree/dev); `main` holds the release build.

## How it works

1. **Choose a crop:** tomato. Chilli and cabbage are shown as "Not in this demo — tomato only" and can't be chosen yet.
2. **Show the problem:** photograph a diseased leaf, or type what you see (insects, holes).
3. **Confirm:** pick one of up to 3 possible suggestions. The API returns SUPPORTED, LOW_CONFIDENCE, AMBIGUOUS or UNSUPPORTED; #72 owns the farmer-facing wording.
4. **Three taps:** tank size, days to harvest, water within 16 m.
5. **Safety checks in the database:** banned and phased-out products are hidden, with the reason; products needing a longer wait before harvest are hidden; near water, natural products come first.
6. **Result:** FAREI's treatment, the amount per tank, the waiting times, safety steps and the FAREI page number.

Also: **Check my product** (banned, phasing out, restricted, recommended or unknown) and the public **residue dashboard** in APEX. The full flow: [user-flow.md](docs/architecture/user-flow.md) (A3) and [the diagram](docs/uml/08-activity-farmer-flow.md).

**Planned farmer-app shell (D-35, #77–#82):** Home, Report, My Reports and Help. Report keeps the flow above unchanged. My Reports lets a farmer follow their own report and reply only when an officer requests more information. The prototype uses a random key on the phone rather than an account; these additions are planned work, not claims about the current build.

**AI only names the problem.** Every product, dose and waiting time comes from rows typed from the FAREI Guide Agricole 2019 PDF, each with its page number.

## Oracle technology

| Oracle part | Job | What it adds |
|---|---|---|
| Autonomous AI Database | All data and rules | Managed, one place for the web app and the dashboard |
| AI Vector Search with the in-database embedding model | Matches typed symptoms by meaning | No separate vector store or outside AI service |
| PL/SQL | Legal filter and dose | Same rules for every app that uses the database |
| APEX | Public residue dashboard | Dashboard on the same data without writing a second app |
| OCI Compute | Hosts the app and photo AI | Public link, Always Free |

More: [overview.md](docs/architecture/overview.md) (A2) and [slides.md](docs/research/slides.md) (P7.1).

## Photo AI results

Our own MobileNetV3 model for tomato, tested on 69 PlantDoc photos not found in its training photos: **41 right first time (59%), 56 in the top 3 (81%)**. The API returns an explicit confidence/margin state and ranked suggestions. Held-out evaluation and the known non-leaf detection limitation are documented in [ml/README.md](ml/README.md). Treat the scores with care: the test set is small and not from Mauritius, 59 of its 69 photos were also used to choose the model, no plant disease expert has checked the labels, and the model has not been tested with farmers.

## Repo map

| Path | What |
|---|---|
| [docs/](docs/README.md) | Specs, decision log, research and UML diagrams. Start with [docs/README.md](docs/README.md). |
| [ml/](ml/README.md) | Photo AI: `diagnose()` returns a D-34 state and up to three ranked suggestions |
| [db/](db/README.md), [data/](data/README.md) | SQL scripts, rules and loader; FAREI data and legal lists (tomato only, not yet fully checked) |
| `backend/` | FastAPI app: photo diagnosis and three database-backed requests; explicit development fixtures are marked as demo data |
| `frontend/` | TypeScript farmer screens, installable PWA shell and offline safety screen |
| `apex/` | Read-only residue-dashboard views and APEX region queries; the live application export is still pending #21 and #67 |
| `deploy/` | Server setup: the setup script, the systemd service and the Caddy settings |
| [AGENTS.md](AGENTS.md), [CLAUDE.md](CLAUDE.md) | Rules for coding agents (Codex and Claude Code) |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Branches, pull requests, who owns what |
| [NOTICE.md](NOTICE.md) | Licences and credits of data and imported files |

## Install and run

**Photo AI** (Python 3.12):

```sh
pip install numpy==2.5.5 pillow==13.0.0 onnxruntime==1.32.0 pytest==9.2.0
python -m pytest ml/tests      # 74 pass, 3 skip without torch
python ml/try_photo.py tomato  # opens a file picker
```

**Database:** `python -m pytest db/tests` checks the typed data and the loader. Setting up and loading the Oracle database: [db/README.md](db/README.md).

**Backend** (Python 3.12), from the repo root:

```sh
pip install -r backend/requirements.txt
python -m pytest backend/tests
uvicorn backend.app:app --reload   # then open http://127.0.0.1:8000/docs
```

**Frontend** (Node 22), from `frontend/`:

```sh
npm ci
npm run dev          # local Vite server
npm run lint
npm run build        # writes the PWA and service worker to frontend/dist
npm test
npm run test:design
```

Set `VITE_API_MODE=mock` for the frontend-only mock client. Copy `env.example` to `.env`
at the repository root before starting Vite or running the build. The optional public
`VITE_APEX_OFFICER_URL` is read from that root file **at build time** to show the
dashboard footer link; changing it requires another `npm run build`. After the
build, FastAPI serves the app at `http://127.0.0.1:8000/`; installation outside localhost
needs HTTPS.

## Deploy

Needs an Ubuntu 24.04 VM with a public IP and ports 80 and 443 open ([A11](docs/architecture/deployment.md)). From the repo root, with `<vm-ip>` replaced by that IP:

```sh
# Sends committed files only, so .env never leaves your laptop.
git archive HEAD backend ml/diagnose.py ml/models deploy env.example |
  ssh ubuntu@<vm-ip> 'rm -rf cropapp-src && mkdir cropapp-src && tar -x -C cropapp-src'
ssh -t ubuntu@<vm-ip> 'sudo bash cropapp-src/deploy/setup.sh <vm-ip>'
curl -I https://<vm-ip>.sslip.io   # expect 200; https://<vm-ip>.nip.io works too
```

Built screens in `frontend/dist` are not committed: before the second command, run `ssh ubuntu@<vm-ip> mkdir -p cropapp-src/frontend` and `scp -r frontend/dist ubuntu@<vm-ip>:cropapp-src/frontend/`. The setup script keeps the backend disabled until the VM-only `DB_USER`, `DB_PASSWORD` and `DB_DSN` are filled in; the HTTPS app endpoint is not ready until then. Complete A11 steps 4 and 5, then run `sudo systemctl enable --now cropapp` on the VM. Setup also runs `/opt/cropapp/bin/verify-db.sh`, which requires `/api/health` to report `database: ok` and `lindane` to return `BANNED` from the live database. Run it again after any later database/network change with `ssh ubuntu@<vm-ip> '/opt/cropapp/bin/verify-db.sh'`. Logs on the VM: `journalctl -u cropapp`.

## Setup for coding agents

Start your agent from the repo root. Read [CONTRIBUTING.md](CONTRIBUTING.md) before your first change.

**Claude Code:** run `claude`. It reads `CLAUDE.md`, which imports `AGENTS.md`. Skills (`/mx-ticket`, `/mx-implement`, …) and agents load from `.claude/`.

**Codex:**

1. Run `codex` and trust the project when asked. `.codex/config.toml` is ignored until you do.
2. Check that the `mx-*` and `handoff` skills are listed (`/skills`).
3. Create a dummy `.env` and ask Codex to read it. It should be denied. Delete the file afterwards.

## Oracle Cloud MCP servers

Both agents are configured with two of Oracle's servers from [oracle/mcp](https://github.com/oracle/mcp):

| Server | Does |
|---|---|
| `oci-cloud` | Calls Oracle Cloud through the Python SDK |
| `oci-api` | Runs OCI CLI commands |

Each person sets up their own access:

1. Install [uv](https://docs.astral.sh/uv/). It downloads the servers on first start.
2. Sign in, which creates a profile in `~/.oci/config`: `uvx --from oci-cli oci session authenticate --region <region>`. An API key profile (`uvx --from oci-cli oci setup config`) also works.
3. If your profile is not named `DEFAULT`, export `OCI_CONFIG_PROFILE` before starting the agent.
4. Start the agent, approve the servers, and check them with `/mcp`. The first start downloads packages and can be slow; if Claude Code times out, run `MCP_TIMEOUT=120000 claude`.

**Risk:** these servers can create and delete resources, and can send local files to Oracle Cloud. The agent sandbox and the file deny rules do not restrain them. Use an OCI user with the least IAM permissions the work needs, and read each approval prompt before accepting. Do not run them with approvals bypassed.

Oracle describes `oracle/mcp` as reference implementations not intended for production use. Versions are pinned in `.mcp.json` and `.codex/config.toml`; change both together.

| Path | Used by |
|---|---|
| `AGENTS.md` | Both: shared instructions |
| `CLAUDE.md`, `.claude/settings.json`, `.claude/agents/`, `.mcp.json` | Claude Code |
| `.codex/config.toml` | Codex |
| `.agents/skills/` | Codex; Claude Code through symlinks in `.claude/skills/` |

## Limits of the `.env` protection

Treat it as a guard against accidents, not as a security boundary.

- Codex permission profiles are in beta.
- The Codex docs do not confirm that profiles work from a project-level config, so check with step 3.
- `sandbox_mode` in your own Codex config, or the `--sandbox` flag, overrides the profile.
- Codex may miss a `.env` deeper than the scan depth (4), or one created while a command is running.
- Claude Code's deny rules do not stop a script from opening `.env` itself.

## Windows

Git may check out the symlinks in `.claude/skills/` as plain text files, so Claude Code will not find the skills. Enable Developer Mode and set `git config --global core.symlinks true` before cloning. Codex is not affected.

## Data sources and licence

Treatments and doses: FAREI Guide Agricole 2019 (the PDF and its photos are never committed). Legal lists: the DCC Act 2004 banned list and the DCCB phase-out list. Residue results: the Ministry's Pesticides Regulatory Office. Training photos: PlantDoc, SLIF-Tomato and a Mendeley set from Pakistan (CC BY 4.0); the first model also used two other Mendeley datasets. Full credits and terms: [NOTICE.md](NOTICE.md) and [sources.md](docs/research/sources.md). The project's own code is under the MIT licence ([LICENSE](LICENSE), [Q-15](docs/decisions/process.md#q-15-project-licence)); data and imported files keep their own terms.

Source: FAREI Guide Agricole 2019. Check with FAREI before use. The product label overrides the app.
