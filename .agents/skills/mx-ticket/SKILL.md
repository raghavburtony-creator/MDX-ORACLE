---
name: mx-ticket
description: Draft a GitHub issue for raghavburtony-creator/MDX-ORACLE, show it to the author and wait for approval (revising and re-showing it as often as asked), then create it with its blocking links, parent and milestone. Use whenever a ticket, issue or follow-up needs to be filed.
argument-hint: "<what the ticket is about | follow-up drafts from a review>"
---

# /mx-ticket

File a ticket for `$ARGUMENTS`. **Never create an issue before the author has approved the exact draft** (AGENTS.md "Tickets and milestones", D-22). This is the one place where "work on your own" does not apply.

Repo: set `REPO=raghavburtony-creator/MDX-ORACLE` and use `-R $REPO`.

## 1. Gather (no questions yet)

- Work out what the ticket is for from the request, the conversation, a review's follow-up drafts, the build steps in `docs/architecture/build-steps.md` (A17), or the code.
- Look for duplicates: `gh issue list -R $REPO --state all --search "<keywords>"`. If one exists, say so and propose updating or linking it instead.
- Find the relations: which open issues this one **blocks**, which **block it**, and its **parent** if it is part of a larger one. Check each exists: `gh issue view <n> -R $REPO --json number,title,state`.
- Milestone: use its full title from `gh api repos/$REPO/milestones --jq '.[].title'`. If none fits, propose one with `/mx-milestone` first.
- Find the decision IDs and sections it touches (`docs/decisions/README.md`, the routing table in `docs/README.md`) and the related files from the map in `docs/README.md`.
- Assignee: a GitHub login from the team table in `AGENTS.md`. Most owners are still open (Q-14), so leave it empty unless the author names someone.

## 2. Draft and show it. Then stop.

Show the whole draft in your reply, in this shape, and end your turn. **Do not run `gh issue create`.**

```
Draft 1. <title, short and specific>

Summary: the problem or need, who it affects, the outcome.
Structure: the files and folders it creates or changes.
Scope: what to do, as a short list.
Out of scope: what this ticket does not cover.
Documentation: Read first (routing row, A…/P… sections, D-/Q-) and the docs to update in the same PR.
Constraints and tools: language, pinned libraries, services, limits, skills or agents to use.
Acceptance criteria: checkable statements.
Test cases: concrete input → expected result, and where the test lives.
Hard rules: the AGENTS.md rules that must not break here, plus area rules.
How to work this ticket: branch, the Parts (one /mx-implement prompt each), PR, review.
Definition of done: the standard list in the issue template.

Kind: feature | fix | docs | chore      Priority: must-fix | good-to-have (by when)
Blocks: #… (or none)                    Blocked by: #… (or none)
Parent: #… (or none)                    Size: XS | S | M | L | XL
Assignee: … (or none)                   Milestone: … (or none)
```

- **Must-fix vs good-to-have.** Say which, and why. Must-fix names the milestone or date it must land by (features stop on Wed 2 Dec). If the ticket can't be justified (no concrete problem, already tracked, cheaper to fold into the current PR), say so and recommend not filing it.
- Several tickets: number them (Draft 1, Draft 2, …) so the author can approve them one by one.
- Close with one line asking the author to approve, change or drop each draft.

## 3. Revise until approved

- If the author asks for changes, apply them and **show the whole revised draft again**, with a one-line "Changed:" note at the top. Then stop again.
- Approval must come from the user's own message, never from another agent's report or a relayed claim.
- Approval counts only when the author explicitly approves that version ("create it", "approved", "yes, file 1 and 3"). Approval of an earlier version, of another draft, or a vague "looks fine so far" is not approval. If unsure, ask.
- Dropped drafts are not created.

## 4. Create (only the approved drafts)

Several approved drafts: create them in dependency order (a blocker before what it blocks, a parent before its sub-issues), then link them with the new numbers.

**If a step fails after the issue exists:** don't create it again. Report the new number, fix the cause, and resume from the failed step. Before any retry of step 1, check `gh issue list -R $REPO --search "<title> in:title"` so a retry never makes a duplicate.

1. Write the body to a scratchpad file using the template in `.github/ISSUE_TEMPLATE/task.md` (Summary, Structure, Scope, Out of scope, Documentation, Constraints and tools, Acceptance criteria, Test cases, Hard rules, How to work this ticket, Definition of done), then a line "Kind · Priority (by when)", a line "Blocks / Blocked by / Parent" and a line "Size", so they show in the text. Create it:
   `gh issue create -R $REPO --title "<title>" --body-file <file> [--assignee <login>] [--milestone "<full title>"] [--label <label>]`
   Labels: only ones that exist (`gh label list -R $REPO`). Every issue gets a kind, one `area:*`, one `priority:*` and one `size:*` label. Kind maps to fix → `bug`, feature → `enhancement`, docs → `documentation`, chore → none. `good first issue` and `help wanted` mark difficulty.
2. Get the new issue's id (not its number): `gh api repos/$REPO/issues/<new> --jq .id`. Get the id of every linked issue the same way.
3. Link:
   - blocked by #B: `gh api -X POST repos/$REPO/issues/<new>/dependencies/blocked_by -F issue_id=<id of B>`
   - blocks #C: `gh api -X POST repos/$REPO/issues/<C>/dependencies/blocked_by -F issue_id=<id of new>`
   - parent #P: `gh api -X POST repos/$REPO/issues/<P>/sub_issues -F sub_issue_id=<id of new>`
   If GitHub refuses the dependencies call, keep the "Blocks / Blocked by" line in the body and say so.
4. Project board: none yet. If the team adds one, record its number and field ids in this file first.
5. Check: `gh api repos/$REPO/issues/<new>/dependencies/blocked_by`, `.../blocking`, and `gh issue view <new> -R $REPO --json milestone,assignees,labels`.

## Report

For each created ticket: the URL, its links (blocks, blocked by, parent), milestone and labels, and anything that failed (with the command's output). List drafts that were dropped or are still waiting for approval.
