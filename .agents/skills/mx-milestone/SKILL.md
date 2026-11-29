---
name: mx-milestone
description: Draft, create, edit, close or list GitHub milestones for raghavburtony-creator/MDX-ORACLE, and move issues between them. Drafts are shown and wait for the author's approval before anything is created or changed. Use when planning milestones or asked which milestone an issue belongs to.
argument-hint: "<plan | list | edit <title> | close <title> | move #<n> to <title>>"
---

# /mx-milestone

Work on milestones for `$ARGUMENTS`. **Never create, edit, close or delete a milestone, or move an issue, before the author has approved the exact draft** (D-22). Listing is read-only and needs no approval.

Repo: set `REPO=raghavburtony-creator/MDX-ORACLE`.

## 1. Gather (no questions yet)

- Existing milestones: `gh api "repos/$REPO/milestones?state=all" --jq '.[] | {number,title,state,due_on,open_issues,closed_issues}'`.
- The plan: `docs/architecture/plan.md` (A15 timeline), `docs/architecture/build-steps.md` (A17), `docs/organisers.md` (deadlines). Key dates: features stop **Wed 2 Dec**; slides by **Thu 3 Dec midday** (deadline 23:00, Mauritius time, UTC+4); pitch **Fri 4 Dec**, on campus 08:00.
- Open issues: `gh issue list -R $REPO --state open --json number,title,milestone`.

## 2. Draft and show it. Then stop.

```
Milestone draft 1. <title, e.g. "M1 · Tomato end to end">

Due: <YYYY-MM-DD> (Mauritius time; sent to GitHub as <YYYY-MM-DD>T19:59:59Z, which is 23:59 UTC+4)
Description: what "done" means for this milestone, in one or two sentences, with the A15 timeline row it comes from.
Issues: #… (existing ones to move in), and build steps from A17 not filed yet.
```

For an edit, a close or a move, show the current value and the new value. Number several drafts. End with one line asking the author to approve, change or drop each one, and stop.

## 3. Revise until approved

Same rules as `/mx-ticket` step 3: show the whole revised draft again after changes; approval only from the user's own message, for that exact version.

## 4. Apply (only what was approved)

- Create: `gh api -X POST repos/$REPO/milestones -f title="<title>" -f due_on="<YYYY-MM-DD>T19:59:59Z" -f description="<text>"`
- Edit: `gh api -X PATCH repos/$REPO/milestones/<number> -f title=… -f due_on=… -f description=…`
- Close: `gh api -X PATCH repos/$REPO/milestones/<number> -f state=closed`
- Move an issue: `gh issue edit <n> -R $REPO --milestone "<full title>"` (or `--remove-milestone`).
- Before creating, check that no milestone has that title already, so a retry never makes a duplicate.

After milestones change, update the timeline in `docs/architecture/plan.md` (A15) if it lists them (related files map).

## Report

Each milestone created or changed (number, title, due date, URL), issues moved, and anything that failed, with the command's output.
