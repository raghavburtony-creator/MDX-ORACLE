---
name: Task
about: One piece of work, small enough for one pull request
title: ""
labels: ""
assignees: ""
---

<!--
Delete the comments as you fill this in. Keep it short and concrete: whoever picks this up should know
which files, which branch and what "done" means without asking.
Agents draft issues with /mx-ticket and create them only after the author approves the draft (D-22).
-->

## Why

<!-- One or two sentences: what is wrong or missing, and who it helps (farmer, officer, team). -->

## Scope

<!-- What to change, as a short list. Name the files or folders. -->

- <file or folder to change>

## Out of scope

<!-- What this issue must not touch, so the PR stays small. -->

- <what not to touch>

## Done when

<!-- Checks the author or reviewer can tick, including tests. -->

- [ ] <check>

## Read first

<!-- The row of "What to load for a task" in docs/README.md, and the sections (A…, P…) and decisions (D-, Q-) it names. -->

- <link>

## Related files

<!-- From the related files map in docs/README.md: what must change together with this. -->

- <file>

---

Kind · Priority (must-fix or good-to-have, by when):
Blocks / Blocked by / Parent:
Size:

Branch from `dev` (`git switch -c feat/<n>-<slug> origin/dev`) and open the PR against `dev`. Title it `Issue-<n>: <title>` and put `Closes #<n>` in the body. See [CONTRIBUTING.md](../../CONTRIBUTING.md).
