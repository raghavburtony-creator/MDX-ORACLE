@AGENTS.md

<!-- Add only Claude Code-specific notes below. Shared rules go in AGENTS.md (Codex reads only that file). -->

# Claude Code notes

## Agents

Subagents live in `.claude/agents/`. They work on their own and don't stop to ask for permission; they make the smallest reasonable choice and report their assumptions. Exception: they never create issues or milestones (AGENTS.md "Tickets and milestones").

**Project agents** (written for this repo):
- `auto-implementer`: implements a scoped task with its tests and related files
- `code-reviewer`: bugs, rule breaks (FAREI-only doses, legal filter, problem names, secrets) and missed related files; `--fix`
- `pr-reviewer`: reviews a GitHub PR; posts only with `--comment`
- `spec-keeper`: keeps docs, section maps, decisions, diagrams and the related files map consistent
- `farei-verifier`: checks data rows and **[verify]** items against the FAREI PDF and the legal lists
- `design-reviewer`: phone-first screens, safety lines, wording for farmers, WCAG 2.2 AA

**Imported from VoltAgent/awesome-claude-code-subagents** (MIT, commit `ed74d11`, with a project note added at the top of each):
- Core: `api-designer`, `backend-developer`, `frontend-developer`, `ui-designer`
- Languages: `fastapi-developer`, `python-pro`, `sql-pro`, `typescript-pro`
- Data and ML: `data-engineer`, `ml-engineer`
- Quality: `accessibility-tester`, `debugger`, `qa-expert`, `security-auditor`, `test-automator`
- Developer experience: `deployment-engineer`, `documentation-engineer`, `git-workflow-manager`

The skills that launch them are listed in AGENTS.md "Skills". When you add or remove an agent, update this list (related files map in `docs/README.md`).

## Settings

`.claude/settings.json` denies reading `.env`, `.env.*` and `~/.oci`, and asks before the OCI MCP tools run. These deny rules don't stop a script from opening `.env` itself.
