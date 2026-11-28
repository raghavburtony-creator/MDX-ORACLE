# MDX-ORACLE

A crop and pesticide app for the Island Innovation Challenge 2026 (Oracle × Middlesex University Mauritius). A farmer photographs a diseased leaf or describes a pest, confirms the problem, and gets FAREI's recommended treatment, the amount per sprayer tank and the waiting times. Banned and phased-out pesticides are blocked. Officers see the Ministry's pesticide test results on an Oracle APEX dashboard.

What we are building: [ARCHITECTURE.md](ARCHITECTURE.md#what-we-are-building). Tasks: [TASKS.md](TASKS.md).

This repo is set up for Claude Code and Codex.

## Setup

Start your agent from the repo root.

**Claude Code:** run `claude`. It reads `CLAUDE.md`, which imports `AGENTS.md`.

**Codex:**

1. Run `codex` and trust the project when asked. `.codex/config.toml` is ignored until you do.
2. Check that the `review-changes` and `handoff` skills are listed (`/skills`).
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

## Layout

| Path | Used by |
|---|---|
| `AGENTS.md` | Both: shared instructions |
| `CLAUDE.md`, `.claude/settings.json`, `.mcp.json` | Claude Code |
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
