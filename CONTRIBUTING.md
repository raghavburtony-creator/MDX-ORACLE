# Contributing

**Work on `dev`.** `dev` is the development branch: make your branch from `dev` and open your pull request against `dev`. `main` holds only the release build (the demo), merged from `dev` by a PR the team agrees ([D-21](docs/decisions/process.md#d-21-dev-is-the-development-branch-the-pr-rule-is-written-not-enforced)).

These rules are **agreed by the team, not enforced by GitHub**: there are no rulesets. Please keep them anyway. Nobody pushes straight to `dev` or `main`, and nobody force-pushes or deletes them.

## Your first PR

1. **Take an issue.** Comment on the issue that you're taking it, or ask in the team chat, so two people don't do the same work. Issues are drafted with `/mx-ticket` and created only after the author approves them ([D-22](docs/decisions/process.md#d-22-issues-and-milestones-are-drafted-and-approved-before-they-are-created)).
2. **Get the code.** `git clone https://github.com/raghavburtony-creator/MDX-ORACLE.git`, then follow the [README](README.md#install-and-run) and the agent setup below.
3. **Branch from `dev`:** `git fetch origin && git switch -c <type>/<n>-<slug> origin/dev`, where `<type>` is `feat`, `fix`, `docs` or `chore` and `<n>` is the issue number.
4. **Make the change** and keep to the issue's Scope. Leave anything under Out of scope for another issue.
5. **Update the related files.** For every file you changed, check its row in the [related files map](docs/README.md#related-files) and update what no longer matches. `/mx-spec-sync` does this for you.
6. **Run the checks:** `python -m pytest ml/tests` for `ml/`; `python -m pytest db/tests` for `db/` and `data/`; `python -m pytest backend/tests` for `backend/`; the commands for `frontend/` are added to AGENTS.md when that code lands. Docs-only changes need none.
7. **Open the PR against `dev`.** Title `Issue-<n>: <title>`, and `Closes #<n>` in the body. Fill in the PR template.
8. **Wait for CI and one review.** Then merge.

Stuck? Ask in the issue.

## What a PR needs to merge

1. **`ci-gate` is green.** It runs on every PR: the ml tests when `ml/` changes, the db tests when `db/`, `data/` or `ml/models/labels.json` changes, a link check when Markdown changes.
2. **One approval** from someone who is **not the PR author**.
3. **All review threads resolved.**

A PR into `main` is only for an agreed release.

## Who owns what

[`.github/CODEOWNERS`](.github/CODEOWNERS) asks these people to review automatically. Without rulesets it can't block a merge ([D-25](docs/decisions/process.md#d-25-code-owners-request-reviews-they-dont-block-merges)). Owners follow [Q-14](docs/decisions/process.md#q-14-who-builds-backend-screens-deployment-and-slides) (decided 29 Nov). Raghav reviews every PR.

| Path | Lead | Backup |
|---|---|---|
| `db/`, `data/` | Bhantoo (`dhruv-bhantoo`) | `raghavburtony-creator` |
| `ml/` | `raghavburtony-creator` | `dhruv-bhantoo` |
| `docs/`, `.agents/`, `.claude/`, `.codex/`, `AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md`, `.github/` | all five | none needed |
| `backend/` | Roni (`ronisahajoo`), Ismail (`urhomeboyismail`) | `raghavburtony-creator` |
| `frontend/` | Shruti (`shruti-beegoo`) | `raghavburtony-creator` |
| `deploy/`, `apex/` | `raghavburtony-creator` | `dhruv-bhantoo` |
| Everything else (new folders) | all five | none needed |

GitHub: `raghavburtony-creator`, Bhantoo is `dhruv-bhantoo`, Roni is `ronisahajoo`, Ismail is `urhomeboyismail`, Shruti is `shruti-beegoo`.

## Using Claude Code or Codex

Both agents follow the same rules ([AGENTS.md](AGENTS.md)) and the same skills (`.agents/skills/`).

| Who | Tool |
|---|---|
| Repo owner, Bhantoo, Roni, Ismail | Claude Code |
| Shruti | Codex |

**Claude Code:** run `claude` from the repo root. It reads `CLAUDE.md`, which imports `AGENTS.md`. Subagents live in `.claude/agents/`.

**Codex** (one-time setup):

1. Install Codex and run `codex` from the repo root. Trust the project when asked: `.codex/config.toml` (permission profile, `.env` deny rules, MCP servers) is ignored until you do.
2. Type `/skills` and check that `mx-ticket`, `mx-milestone`, `mx-implement`, `mx-code-review`, `mx-pr-review`, `mx-spec-sync`, `mx-verify-farei`, `mx-design-review` and `handoff` are listed.
3. Create a dummy `.env` and ask Codex to read it. It should be denied. Delete the file afterwards.
4. For Oracle Cloud, set up your own OCI profile (README, "Oracle Cloud MCP servers"). If it isn't named `DEFAULT`, export `OCI_CONFIG_PROFILE` before starting Codex.
5. When a skill says "launch agent X", Codex has no subagents: it reads `.claude/agents/X.md` and follows that checklist itself. The skills say so.

## Rules

- Branch from `dev`, PR into `dev`, title `Issue-<n>: <title>` with `Closes #<n>`. No issue yet? Draft one with `/mx-ticket` first.
- Agents never create issues or milestones without the author's approval of the exact draft.
- Never commit `.env`, passwords, keys, the database URL, FAREI's PDF or photos, or a picture of the organisers' submission slide.
- Never rewrite pushed history.
- One person, one GitHub account. Never approve your own work from a second account.
