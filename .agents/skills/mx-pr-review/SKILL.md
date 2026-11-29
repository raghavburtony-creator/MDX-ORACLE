---
name: mx-pr-review
description: Review a GitHub pull request on raghavburtony-creator/MDX-ORACLE with the pr-reviewer checklist (target branch, ticket, scope, rules, related files, tests, owners). Pass --comment to post the review to GitHub.
argument-hint: "<PR number or URL> [--comment] [--deep]"
---

# /mx-pr-review

Review PR `$ARGUMENTS`. Don't ask for permission.

**Codex or any tool without subagents:** read `.claude/agents/pr-reviewer.md` and follow its checklist yourself.

1. Parse the PR number. If none was given, review the PR for the current branch (`gh pr view --json number`), or the most recent open PR not by the current user (`gh pr list -R raghavburtony-creator/MDX-ORACLE --state open`).
2. Launch `pr-reviewer` with the number. Pass on whether `--comment` was given: only then does it post one review.
3. With `--deep`, also run `code-reviewer` on the PR diff (check it out in a separate worktree with `git worktree add`, then `gh pr checkout <n>` inside it, or review the diff text), and `design-reviewer` if screens changed. Merge their findings into the verdict.
4. Report the verdict, blocking issues, nits, docs and related files to update, suggested reviewers, and follow-up drafts (never created as issues here; the author uses `/mx-ticket`). If posted, give the review URL.
