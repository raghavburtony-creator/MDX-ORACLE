---
name: mx-design-review
description: Review MDX-ORACLE farmer screens or the APEX dashboard for the user flow, the required safety lines, phone-first layout, WCAG 2.2 AA and plain wording. Pass --fix to apply fixes.
argument-hint: "[paths | PR number] [--fix]"
---

# /mx-design-review

Design-review `$ARGUMENTS`. Don't ask for permission.

**Codex or any tool without subagents:** read `.claude/agents/design-reviewer.md` and `.claude/agents/accessibility-tester.md` and follow their checklists yourself.

1. **Target:** a PR number → its diff (`gh pr diff <n>`); paths → those files; nothing → the changed files under `frontend/` and `apex/`.
2. Launch these in parallel:
   - `design-reviewer` with the target (and `--fix` if given)
   - `accessibility-tester` for a WCAG 2.2 AA pass on the same target
3. Merge the results into one list ranked by harm to the farmer. List separately what needs a real phone check (a phone on mobile data, outdoors, at 360 px wide).
