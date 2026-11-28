---
name: review-changes
description: Review the current branch's changes against main before a commit or pull request. Use when asked to review the work or check a diff. Not for writing new features.
---

# Review changes

1. Collect the full change set: `git diff $(git merge-base origin/main HEAD)` for committed and uncommitted edits, plus `git status --short` for untracked files. Read the untracked files too. If `origin/main` does not exist yet, review every file.
2. Read the surrounding code and the callers of anything that changed.
3. Check, in order: bugs and broken callers; secrets or credentials in the diff; missing input validation or error handling; logic with no test; changes unrelated to the task.
4. Run the test and lint commands listed in `AGENTS.md`. If none are listed, say that nothing was run.
5. Report findings, most severe first, each with file, line and what goes wrong. Do not fix anything unless asked.
