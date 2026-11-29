---
name: Task
about: One piece of work, small enough for one pull request
title: ""
labels: ""
assignees: ""
---

<!--
Every ticket has these ten sections, in this order. Keep each short and concrete: whoever picks it up should
know what to read, what to change, how to test and when it is done without asking.
Agents draft issues with /mx-ticket and create them only after the author approves the draft (D-22).
Labels: a kind (enhancement / bug / documentation), one area:*, one priority:*, one size:*.
-->

## Summary

<!-- Two or three sentences: what is wrong or missing, who it helps (farmer, officer, team), and the outcome. -->

## Structure

<!-- The files and folders this creates or changes, as a small tree or list. -->

- `<folder>/<file>`: what it holds

## Scope

- <what to do>

## Out of scope

- <what this ticket must not touch, so the PR stays small>

## Documentation

**Read first** (the routing row in docs/README.md, sections A…/P…, decisions D-/Q-):

- <link>

**Update in the same PR** (related files map in docs/README.md; each page's At a glance block and its row in docs/overview.md if its purpose changes):

- [ ] <doc>

## Constraints and tools

<!-- Language, libraries (pinned), services, limits (Always Free, sizes, time), and the skills/agents to use. -->

- <constraint or tool>

## Acceptance criteria

<!-- Checkable statements the reviewer ticks. -->

- [ ] <criterion>

## Test cases

<!-- Concrete input → expected result. Automated where possible; say which file holds the test. -->

| # | Input | Expected |
|---|---|---|
| 1 | <input> | <expected> |

## Hard rules

<!-- Rules that must never break here (AGENTS.md "Key facts and rules"), plus any area rule. A break is a MUST CHANGE in review. -->

- <rule>

## How to work this ticket

1. `git switch -c <type>/<n>-<slug> origin/dev`
2. Run each part below in Claude Code (or Codex) in order; tick it when its tests pass.
3. Run the tests; update the docs listed above.
4. Open a PR against `dev` titled `Issue-<n>: <title>` with `Closes #<n>`; fill the PR template with real test output.
5. Fix every MUST CHANGE from review; nits are optional.

**Parts**

- [ ] **Part 1.** /mx-implement #<n> part 1: <what>

## Definition of done

- [ ] Every acceptance criterion and test case passes, with the test output in the PR
- [ ] CI `ci-gate` green
- [ ] Docs listed under Documentation updated
- [ ] No secrets, `.env` or copyrighted files in the diff
- [ ] Reviewed: no MUST CHANGE open; one approval from someone other than the author
- [ ] Merged into `dev`; the issue closes through `Closes #<n>`

---

Kind · Priority (must-fix or good-to-have, by when):
Blocks / Blocked by / Parent:
Size:
