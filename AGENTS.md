# MDX-ORACLE

Instructions for every coding agent in this repo (Claude Code and Codex). Edit this file, not `CLAUDE.md`.

## Project

Crop and pesticide app for the Island Innovation Challenge 2026. What we build, and what we don't, is fixed in [ARCHITECTURE.md, "What we are building"](ARCHITECTURE.md#what-we-are-building). Treatments and doses come only from the FAREI Guide Agricole 2019 PDF, never from AI.

Stack: Oracle Autonomous AI Database, APEX, Python backend, TypeScript screens, photo AI in `ml/`. Tests: `python -m pytest ml/tests`. Fill in build and lint commands when the first app code lands.

## Shared repo

Several people and agents work here.

- Pull before starting.
- Branch from `main` and open a pull request. The repo's first commit is the only exception.
- Never rewrite pushed history.
- Commit or push only when the user asks.

## Working rules

- Keep diffs small and limited to the task.
- Run the tests before saying something works. If you could not run them, say so.
- Add a dependency only when the standard library or an installed package cannot do the job.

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
- The committed template for environment variables is `env.example` (no leading dot, so the read restrictions do not block it).

## Skills

Shared skills live in `.agents/skills/<name>/SKILL.md`. Edit them there. A new skill also needs a symlink for Claude Code:

```sh
ln -s ../../.agents/skills/<name> .claude/skills/<name>
```
