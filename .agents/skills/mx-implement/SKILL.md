---
name: mx-implement
description: Implement an MDX-ORACLE task end to end. Runs auto-implementer (with a specialist when one fits), then code-reviewer with fixes, design-reviewer for screens, and spec-keeper for the related files. Use when asked to build, add or implement a feature.
argument-hint: "<task or issue number> [--commit] [--no-review]"
---

# /mx-implement

Implement `$ARGUMENTS`. Run the whole pipeline without asking for permission. Make reasonable choices and report them at the end.

**Codex or any tool without subagents:** where a step says "launch agent X", read `.claude/agents/X.md` and follow its checklist yourself, in the same order.

## Steps

1. **Scope.** If an issue number was given, read it (`gh issue view <n> -R raghavburtony-creator/MDX-ORACLE`). Restate the task in one line. Find its row in the routing table of `docs/README.md` (after `docs/decisions/README.md`). Split a large task into independent parts.
2. **Implement.** Launch `auto-implementer` with the task, the routing row and any constraints. Add a specialist alongside it when one clearly fits:
   - PL/SQL, tables, Vector Search: `sql-pro`
   - FastAPI routes: `fastapi-developer` (or `backend-developer`); Python in general: `python-pro`
   - TypeScript screens: `typescript-pro` or `frontend-developer`
   - photo model: `ml-engineer`; data loading: `data-engineer`
   - server, Caddy, service files: `deployment-engineer`

   Independent parts may run in parallel on separate files.
3. **Review and fix.** Unless `--no-review` was given, launch `code-reviewer` with "review the current diff and fix confirmed issues (--fix)". If screens or APEX changed, also launch `design-reviewer --fix`. Run them in parallel.
4. **Related files.** Launch `spec-keeper` with the list of changed files: it walks the related files map in `docs/README.md` and updates docs, diagrams and indexes.
5. **Verify.** Run the tests yourself (`python -m pytest ml/tests`, plus the changed part's own tests and checks). Report real results.
6. **Commit (only with `--commit`).** If on `dev` or `main`, create `feat/<n>-<slug>` (or `fix/`, `docs/`, `chore/`) from `origin/dev` (D-21), stage the changed files by name, and commit. Never push.

## Report

- What was built (files, sections).
- Test results as numbers.
- Review findings: fixed, and left open.
- Assumptions and **[verify]** items.
- Related files updated.
- Follow-ups as ticket drafts (must-fix or good-to-have). Never create them here: the author uses `/mx-ticket`.

Keep it short.
