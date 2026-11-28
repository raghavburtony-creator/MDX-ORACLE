# MDX-ORACLE

Instructions for every coding agent in this repo (Claude Code and Codex). Edit this file, not `CLAUDE.md`.

## Project

Not decided yet. Fill in the purpose, stack, and build, test and lint commands when the first code lands.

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
