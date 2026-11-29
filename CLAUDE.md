@AGENTS.md

<!-- Add only Claude Code-specific notes below. Shared rules go in AGENTS.md (Codex reads only that file). -->

# Claude Code notes

## Finding your way: docs and code

Use this every session before reading files. It keeps the context small.

```mermaid
flowchart LR
  T["Task or issue"] --> O["docs/overview.md: pick the page"]
  T --> R["docs/README.md routing table: what to load"]
  O --> G["Page: At a glance block"]
  R --> D["Decision index, then topic file"]
  G --> S["Section A.. / P.."]
  T --> J["Code: jcodemunch"]
  J --> C["Symbol, callers, impact"]
  S --> M["After a change: related files map"]
  C --> M
```

**Docs** (Markdown is not indexed by jcodemunch; it accepts only code files):
1. [docs/overview.md](docs/overview.md): one line per page. Pick the page.
2. Open the page and read its **At a glance** block first: what it is, plain words, related files, diagram. Read further only if the task needs it.
3. For a task, the row in the routing table ([docs/README.md](docs/README.md#what-to-load-for-a-task)) names the decision files and sections. Load those and nothing else.
4. Jump straight to an item with Grep: a section `^## A7` or `^### A13.1` in `docs/architecture/`, `^### P5.1` in `docs/research/`; a decision `^### D-15` or `^### Q-08` in `docs/decisions/`.
5. After any change, walk the related files map ([docs/README.md](docs/README.md#related-files)), or run `/mx-spec-sync`.

**Code** (`ml/`, and `backend/`, `db/` tests and `frontend/` as they land): use jcodemunch, repo id `raghavburtony-creator/MDX-ORACLE`. Load its tools in one go: ToolSearch `select:mcp__jcodemunch__route,mcp__jcodemunch__menu,mcp__jcodemunch__order`.

| Need | Call |
|---|---|
| How does X work? | `order("get_ranked_context", {repo, query: "X", token_budget: 4000})` |
| Where is a function defined? | `order("search_symbols", {repo, query: "diagnose"})` |
| What is in a file? | `order("get_file_outline", {repo, file_path: "ml/diagnose.py"})` |
| Who calls it / what breaks if I change it? | `route("who calls diagnose", repo)` or `route("what breaks if I change diagnose", repo)` |
| Text across code files | `order("search_text", {repo, query: "mock=True"})` |
| New code landed (e.g. `backend/`) | `order("index_folder", {path: ".", use_ai_summaries: false}, allow_state_change: true)` (also at the start of a session, AGENTS.md "Code search"), then the calls above |

For a small, known file, plain Read or Grep is as cheap.

**Issues and PRs:** `gh issue view <n> -R raghavburtony-creator/MDX-ORACLE`. Each issue says what to read (Documentation), what to change (Structure, Scope), how to test (Test cases) and when it is done (Definition of done). Raghav reviews PRs with his `/review-team-pr`; use `/mx-pr-review` and `/mx-code-review` for your own.

## Agents

Subagents live in `.claude/agents/`. They work on their own and don't stop to ask for permission; they make the smallest reasonable choice and report their assumptions. Exception: they never create issues or milestones (AGENTS.md "Tickets and milestones").

**Project agents** (written for this repo):
- `auto-implementer`: implements a scoped task with its tests and related files
- `code-reviewer`: bugs, rule breaks (FAREI-only doses, legal filter, problem names, secrets) and missed related files; `--fix`
- `pr-reviewer`: reviews a GitHub PR; posts only with `--comment`
- `spec-keeper`: keeps docs, section maps, decisions, diagrams and the related files map consistent
- `farei-verifier`: checks data rows and **[verify]** items against the FAREI PDF and the legal lists
- `design-reviewer`: phone-first screens, safety lines, wording for farmers, WCAG 2.2 AA

**Imported from VoltAgent/awesome-claude-code-subagents** (MIT, commit `ed74d11`, with a project note added at the top of each):
- Core: `api-designer`, `backend-developer`, `frontend-developer`, `ui-designer`
- Languages: `fastapi-developer`, `python-pro`, `sql-pro`, `typescript-pro`
- Data and ML: `data-engineer`, `ml-engineer`
- Quality: `accessibility-tester`, `debugger`, `qa-expert`, `security-auditor`, `test-automator`
- Developer experience: `deployment-engineer`, `documentation-engineer`, `git-workflow-manager`

The skills that launch them are listed in AGENTS.md "Skills". When you add or remove an agent, update this list (related files map in `docs/README.md`).

## Settings

`.claude/settings.json` denies reading `.env`, `.env.*` and `~/.oci`, and asks before the OCI MCP tools run. These deny rules don't stop a script from opening `.env` itself.
