---
name: mx-spec-sync
description: Keep MDX-ORACLE docs consistent after a change: walk the related files map, then check section maps, routing table, header lines, decision index, UML, links and Mermaid. Use after editing docs/ or any file listed in the related files map.
argument-hint: "[what changed, or blank to check everything]"
---

# /mx-spec-sync

Sync the docs for: `$ARGUMENTS` (blank means a full check). Don't ask for permission.

**Codex or any tool without subagents:** read `.claude/agents/spec-keeper.md` and do its work yourself.

1. **Related files first.** List the changed files (`git diff --name-only $(git merge-base origin/dev HEAD)` plus untracked files). For each one, find its row in the related files map in `docs/README.md` and check every file it names. Update what no longer matches.
2. Launch `spec-keeper` with the description of what changed (and the diff if it was code). With no description, ask it for the full audit:
   - **Decisions:** every D-/Q- entry in `docs/decisions/<topic>.md` has exactly one index row, and every row points at an existing entry; every D-/Q- ID cited anywhere exists; no ID is defined twice
   - **Section maps:** every A/P heading has one row in its folder's README with the right file and anchor; no row points at a missing heading
   - **Header lines:** every fragment starts with `> **Part of:** … · **Sections:** … · **Implements:** … · **Read with:** …`, and Sections matches its headings
   - **Size:** fragments at most about 150 lines and 20 KB (indexes excepted); list the ones over
   - **Routing:** every file named in the routing table exists, and every fragment appears in at least one row
   - **Links and anchors:** every relative link and `#anchor` in the repo's Markdown resolves
   - **Mermaid:** every block in `docs/uml/` parses
   - **Skills:** every `.agents/skills/*` has a symlink in `.claude/skills/` and a row in the AGENTS.md skills table
3. Report the files changed, entries added, the link check (count and problems) and the Mermaid result.
