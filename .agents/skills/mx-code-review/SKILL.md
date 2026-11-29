---
name: mx-code-review
description: Review local MDX-ORACLE changes (or given paths) for bugs, rule violations and missed related files, using the code-reviewer checklist; --deep adds security, accessibility and database passes. Pass --fix to apply confirmed fixes. Use before a commit or PR, or when asked to review the work.
argument-hint: "[paths...] [--fix] [--deep]"
---

# /mx-code-review

Review `$ARGUMENTS` (default: the whole change on this branch). Don't ask for permission.

**Codex or any tool without subagents:** read `.claude/agents/code-reviewer.md` (and, with `--deep`, the agents named below) and follow their checklists yourself.

1. **Target:** the named paths, or the full change set: `git diff $(git merge-base origin/dev HEAD)` for committed and uncommitted edits, plus `git status --short` for untracked files (read them too). If `origin/dev` doesn't exist yet, use `origin/main`.
2. Launch `code-reviewer` on the target. Pass `--fix` if given.
3. With `--deep`, also run these in parallel:
   - `security-auditor`: secrets and `.env`, OCI keys, photo upload checks, SQL bind variables, CORS, the database access list
   - `accessibility-tester`: only if screens changed
   - `sql-pro`: only if `db/` changed (indexes, `VECTOR_DISTANCE` use, PL/SQL errors handled)
4. Merge the results, remove duplicates, rank by severity.
5. Run the tests (`python -m pytest ml/tests` and the changed part's tests). If fixes were applied, run them again and report both results.

**Output:** a ranked list of findings, each with `file:line`, the defect, its failure scenario and the rule or section. Then what was fixed and what is left. End with "No blocking issues" when that's true. Follow-ups are ticket drafts, never created here.
