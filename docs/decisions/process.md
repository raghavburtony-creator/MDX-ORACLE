# Decisions: how we work

> **Part of:** [Decision log](README.md) · **Entries:** D-21 to D-25, Q-14 to Q-17 · **Details in:** [AGENTS.md](../../AGENTS.md), [CONTRIBUTING.md](../../CONTRIBUTING.md), [docs/README.md](../README.md)

**At a glance**

- **What it is:** How the team works: D-21 to D-25 and Q-14 to Q-17.
- **In plain words:** Branches from `dev` and PRs, approved issue drafts, the docs structure, shared agent rules, code owners, owners, licence, team name and track.
- **Related files:** [AGENTS.md](../../AGENTS.md) · [CONTRIBUTING.md](../../CONTRIBUTING.md) · [roles.md (A16)](../architecture/roles.md) · [docs/README.md](../README.md) · [index](README.md)

```mermaid
flowchart LR
  D["D-21 to D-25, Q-14 to Q-17"] --> AG["AGENTS.md, CONTRIBUTING.md"]
  D --> R["A16 roles"]
  D --> CO["CODEOWNERS"]
```

### D-21 `dev` is the development branch; the PR rule is written, not enforced

**Status:** Decided, 28 Nov 2026 (the user). Every branch starts from `dev` (`feat/`, `fix/`, `docs/`, `chore/` + `<n>-<slug>`); every change reaches `dev` through a pull request titled `Issue-<n>: <title>` with `Closes #<n>`. `main` holds only the release build, merged from `dev` by a PR the team agrees. Nobody pushes straight to `dev` or `main`. **No GitHub rulesets:** the rule is kept by agreement. Detail: [CONTRIBUTING.md](../../CONTRIBUTING.md).

### D-22 Issues and milestones are drafted and approved before they are created

**Status:** Decided, 28 Nov 2026 (the user). An agent never creates an issue or a milestone until the author has approved the exact draft. The `mx-ticket` and `mx-milestone` skills do this. Subagents only return drafts. Detail: [AGENTS.md](../../AGENTS.md#tickets-and-milestones).

### D-23 Docs follow the SphereX structure

**Status:** Decided, 28 Nov 2026 (the user). Specs are split into small numbered fragments (`A` architecture, `P` research), decisions live here, diagrams in `uml/`, and [docs/README.md](../README.md) holds the precedence, the routing table and the **related files map**: when a file changes, the files that depend on it are checked and updated in the same change. Detail: [docs/README.md](../README.md).

### D-24 Claude Code and Codex share the rules and skills

**Status:** Decided, 28 Nov 2026. Shared rules are in `AGENTS.md` (Codex reads only this; `CLAUDE.md` imports it). Skills live in `.agents/skills/` with symlinks in `.claude/skills/`. Subagents in `.claude/agents/` are Claude Code only, so every skill also works without them. Shruti uses Codex; the others use Claude Code. **[verify]** whether Codex can use subagent files.

### D-25 Code owners request reviews; they don't block merges

**Status:** Decided, 28 Nov 2026. `.github/CODEOWNERS` asks the right people to review. Without rulesets it can't block a merge, so a PR needs one approval from someone other than its author, by agreement. Detail: [CONTRIBUTING.md](../../CONTRIBUTING.md#who-owns-what).

### Q-14 Who builds backend, screens, deployment and slides

**Status:** Decided, 29 Nov 2026 (the user). Database and data: Bhantoo (`@dhruv-bhantoo`). Backend: Roni (`@ronisahajoo`) and Ismail (`@urhomeboyismail`). Screens: Shruti (`@shruti-beegoo`). Photo AI, cloud and deployment, APEX dashboard, tests, README, slides and PR reviews: the user (`@raghavburtony-creator`). Detail: [roles.md](../architecture/roles.md) (A16), [CONTRIBUTING.md](../../CONTRIBUTING.md#who-owns-what).

### Q-15 Project licence

**Status:** Decided, 29 Nov 2026 (the user). MIT licence for the team's own code ([LICENSE](../../LICENSE)). The FAREI data, legal lists, reports and photos keep their sources' terms ([NOTICE.md](../../NOTICE.md)).

### Q-16 Team name, team leader and app name

**Status:** Open. Needed for the slide file name and email subject ([organisers.md](../organisers.md)).

### Q-17 Track and SDGs

**Status:** Accepted, 29 Nov 2026 (the user). Food security and sustainable agriculture; SDG 2 *Zero hunger*, supported by SDG 12 *Responsible consumption and production*.