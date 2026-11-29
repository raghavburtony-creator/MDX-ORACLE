---
name: mx-verify-farei
description: Check MDX-ORACLE data rows and [verify] items against their primary sources (FAREI Guide Agricole 2019 PDF page, the banned and phase-out lists, PRO residue reports) with the farei-verifier checklist; --apply writes the confirmed results back. Use when typing or reviewing data, or resolving [verify] items.
argument-hint: "[data file | rows | verify items | all] [--apply]"
---

# /mx-verify-farei

Check `$ARGUMENTS` (default: every **[verify]** item in `docs/architecture/risks.md`, A18.1). Don't ask for permission.

**Codex or any tool without subagents:** read `.claude/agents/farei-verifier.md` and follow its checklist yourself.

1. Launch `farei-verifier` with the rows or items. It returns a table: our value, the source value, source and page (printed and PDF: printed + 7), and **matches / wrong / unclear**.
2. With `--apply`:
   - fix the rows marked **wrong** in `data/` with the source value and page
   - replace each resolved **[verify]** marker in the docs with the value and its citation, and update its row in A18.1
   - leave **unclear** items marked
   - add a `Q-` entry for any new contradiction (`docs/decisions/rules.md`), with its index row
   - then run `/mx-spec-sync` for the files changed
3. Report what matched, what was wrong (old and new value), what is still open, and what needs a person with the PDF. Never use a value without a citation.
