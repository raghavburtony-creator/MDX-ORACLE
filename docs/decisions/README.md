# Decision log

**At a glance**

- **What it is:** Index of every decision (D-) and question (Q-), with its status. Decisions win over every other doc.
- **In plain words:** Each entry states a rule briefly and points to the spec section with the detail. Questions move from Open to Decided or Accepted.
- **Related files:** [scope](scope.md) · [stack](stack.md) · [rules](rules.md) · [accounts](accounts.md) · [process](process.md) · [docs/README.md](../README.md)

```mermaid
flowchart LR
  Q["Q- Open"] --> P["Proposed"]
  P --> D["Decided or Accepted"]
  D --> S["Spec section updated in the same PR"]
```

Decisions that settle what the specs say. Where an entry here states a decision, it **wins over every other doc** ([precedence](../README.md#precedence)). Updated through 2 Dec 2026.

## How to use this folder

Load this index first (it is short), then only the topic files your task touches. The routing table in [docs/README.md](../README.md#what-to-load-for-a-task) names them per task.

| File | Holds |
|---|---|
| [scope.md](scope.md) | prototype scope, farmer-app language boundary (D-36, D-43), the UI overhaul exception (D-46) and the wider A21 platform; crops, Spatial, farm/field and environmental context |
| [stack.md](stack.md) | web app, APEX, database, photo model, Object Storage, controlled Select AI and production mode |
| [rules.md](rules.md) | FAREI and legal rules, the farmer flow, provenance and verification, authenticated officer roles and the Q- answers |
| [accounts.md](accounts.md) | Always Free, the main and backup accounts, the backend's database user, access list and laptop connection answer (Q-21) |
| [process.md](process.md) | `dev` and PRs, approving issues and milestones, the docs structure, Claude Code and Codex, code owners; owners (Q-14), licence (Q-15), team name (Q-16, open), track (Q-17) |

## Rules for entries

- **IDs never change and are never reused.** A new decision takes the next free `D-` number, a new question the next free `Q-` number. Check `origin/dev` and the open PRs first: they pick numbers too.
- **Next free:** D-47 and Q-22 (3 Dec 2026).
- **One entry, one file.** Put a new entry in its topic file and add its row below in the same commit. An entry that changes another says "amends D-xx", and the amended entry gets an "Amended by" line.
- **Status words:** **Open**; **Proposed** (an owner must confirm); **Decided** (who and when); **Accepted** (agreed by the team); **Superseded by** (the newer entry rules).
- **Spec text belongs in the specs.** An entry states the rule and cites the section that holds the detail. When a decision changes a rule, update that section in the same PR (see the [related files map](../README.md#related-files)).

## Index

| ID | Entry | Status | File |
|---|---|---|---|
| D-01 | What we build, and what we don't | Accepted, 28 Nov 2026 (team); amended by D-27 | [scope](scope.md#d-01-what-we-build-and-what-we-dont) |
| D-02 | Prototype crops: tomato, chilli and cabbage | Superseded by D-40, 30 Nov 2026 | [scope](scope.md#d-02-prototype-crops-tomato-chilli-and-cabbage) |
| D-03 | No crop age question | Accepted, 28 Nov 2026; amended by D-40 | [scope](scope.md#d-03-no-crop-age-question) |
| D-04 | No Spatial or GPS: the app asks about water | Superseded by D-28, 30 Nov 2026 | [scope](scope.md#d-04-no-spatial-or-gps-the-app-asks-about-water) |
| D-05 | Three taps: tank size, days to harvest, water within 16 m | Accepted, 28 Nov 2026 | [scope](scope.md#d-05-three-taps-tank-size-days-to-harvest-water-within-16-m) |
| D-06 | Not in the prototype | Accepted, 28 Nov 2026; amended by D-29, D-36 and D-43 | [scope](scope.md#d-06-not-in-the-prototype) |
| D-27 | Scope expands to the A21 platform | Decided, 30 Nov 2026 (repo owner); narrowed by D-42 | [scope](scope.md#d-27-the-project-scope-expands-to-the-a21-platform) |
| D-28 | Oracle Spatial is in scope; the 16 m question stays | Decided, 30 Nov 2026 (repo owner); amended by D-42 | [scope](scope.md#d-28-oracle-spatial-is-in-scope-the-16-m-question-stays) |
| D-29 | Farm/field and environmental data are context | Decided, 30 Nov 2026 (repo owner) | [scope](scope.md#d-29-farmfield-and-environmental-data-are-context) |
| D-40 | The prototype supports tomato only | Decided, 30 Nov 2026 (team); supersedes D-02, amends D-03; label amended 1 Dec 2026 | [scope](scope.md#d-40-the-prototype-supports-tomato-only) |
| D-41 | One dashboard: the public residue page | Decided, 1 Dec 2026 (team); amends D-31 and D-39 | [scope](scope.md#d-41-one-dashboard-the-public-residue-page) |
| D-42 | The 4 December build is the whole project | Decided, 1 Dec 2026 (team); narrows D-27, amends D-28 and D-30; amended by D-46 | [scope](scope.md#d-42-the-4-december-build-is-the-whole-project) |
| D-43 | Kreol Morisien in the farmer app; English original under safety lines until reviewed | Decided, 1 Dec 2026 (repo owner); amends D-06 and D-36 | [scope](scope.md#d-43-kreol-morisien-in-the-farmer-app) |
| D-44 | NASA GPM rainfall is a narrowly approved D-42 exception | Superseded by D-45 | [scope](scope.md#d-44-nasa-gpm-rainfall-is-a-narrowly-approved-d-42-exception) |
| D-45 | Retire My Crops, My Fields and the NASA rainfall integration | Decided, 2 Dec 2026 (repository owner) | [scope](scope.md#d-45-retire-my-crops-my-fields-and-the-nasa-rainfall-integration) |
| D-46 | Farmer app UI overhaul (Material 3 Expressive look, no framework) is an approved D-42 exception | Decided, 3 Dec 2026 (repository owner); amends D-42 | [scope](scope.md#d-46-farmer-app-ui-overhaul-is-an-approved-d-42-exception) |
| D-07 | A custom web app on an OCI VM, plus an APEX dashboard | Accepted | [stack](stack.md#d-07-a-custom-web-app-on-an-oci-vm-plus-an-apex-dashboard) |
| D-08 | The database holds all data and logic | Accepted | [stack](stack.md#d-08-the-database-holds-all-data-and-logic) |
| D-09 | Photo AI is core: our own model | Accepted, 28 Nov 2026 | [stack](stack.md#d-09-photo-ai-is-core-our-own-model) |
| D-10 | TypeScript screens, Python backend | Accepted, 29 Nov 2026 (the user) | [stack](stack.md#d-10-typescript-screens-python-backend) |
| Q-01 | Skip Object Storage and Select AI in the prototype | Superseded by D-30, 30 Nov 2026 | [stack](stack.md#q-01-skip-object-storage-and-select-ai-in-the-prototype) |
| Q-02 | Suggested tools for the build | Decided, 29 Nov 2026 (the user) | [stack](stack.md#q-02-suggested-tools-for-the-build) |
| D-30 | Private photo storage and read-only Select AI are in scope | Decided, 30 Nov 2026 (repo owner); amended by D-42 | [stack](stack.md#d-30-private-photo-storage-and-read-only-select-ai-are-in-scope) |
| D-33 | Production never falls back to mocks | Decided, 30 Nov 2026 (repo owner) | [stack](stack.md#d-33-production-never-falls-back-to-mocks) |
| D-11 | Doses come only from the FAREI PDF | Accepted | [rules](rules.md#d-11-doses-come-only-from-the-farei-pdf) |
| D-12 | AI only suggests; the farmer confirms; the database chooses | Accepted | [rules](rules.md#d-12-ai-only-suggests-the-farmer-confirms-the-database-chooses) |
| D-13 | Below 75% sure, the app warns "Not sure" | Accepted, 28 Nov 2026; amended by D-34 | [rules](rules.md#d-13-below-75-sure-the-app-warns-not-sure) |
| D-34 | Photo diagnosis uses confidence, margin and explicit states | Decided, 30 Nov 2026 (repo owner); extended by D-37 | [rules](rules.md#d-34-photo-diagnosis-uses-confidence-margin-and-explicit-states) |
| D-35 | Farmer app adds report follow-up, not a new chemical workflow | Decided, 30 Nov 2026 (repo owner) | [rules](rules.md#d-35-farmer-app-adds-report-follow-up-not-a-new-chemical-workflow) |
| D-36 | English and French app-shell wording; English-only 4 Dec demo amendment | Decided, 30 Nov 2026 (repo owner); amended 1 Dec 2026 and by D-43 | [scope](scope.md#d-36-english-and-french-app-shell-wording) |
| D-37 | The prototype checks that a photo is a leaf before diagnosis | Decided, 30 Nov 2026 (repo owner); amended 1 Dec 2026: gate built but off for the 4 Dec prototype; supersedes Q-12 (non-leaf part) | [rules](rules.md#d-37-the-prototype-checks-that-a-photo-is-a-leaf-before-diagnosis) |
| D-14 | Days to harvest: use the lower end; 14+ counts as 14 | Decided, 28 Nov 2026 (the user) | [rules](rules.md#d-14-days-to-harvest-use-the-lower-end-14-counts-as-14) |
| D-15 | Legal filter: hide banned and phased-out, warn on restricted | Decided, 28 Nov 2026 (the user) | [rules](rules.md#d-15-legal-filter-hide-banned-and-phased-out-warn-on-restricted) |
| D-16 | Show one product, the rest behind "More options" | Decided, 28 Nov 2026 (the user) | [rules](rules.md#d-16-show-one-product-the-rest-behind-more-options) |
| D-17 | Check my product: the legal status wins | Decided, 28 Nov 2026 (the user); amended by D-38 | [rules](rules.md#d-17-check-my-product-the-legal-status-wins) |
| D-38 | Check my product recommends only checked rows | Decided, 30 Nov 2026 (Bhantoo) | [rules](rules.md#d-38-check-my-product-recommends-only-checked-rows) |
| D-18 | 16 m is our cautious trigger, not a legal distance | Accepted | [rules](rules.md#d-18-16-m-is-our-cautious-trigger-not-a-legal-distance) |
| Q-03 | Which score the 75% rule uses | Decided, 29 Nov 2026 (the user) | [rules](rules.md#q-03-which-score-the-75-rule-uses) |
| Q-04 | How the best product is chosen | Decided, 29 Nov 2026 (the user) | [rules](rules.md#q-04-how-the-best-product-is-chosen) |
| Q-05 | What "0 days to harvest" shows | Decided, 29 Nov 2026 (the user) | [rules](rules.md#q-05-what-0-days-to-harvest-shows) |
| Q-06 | What "Other" tank size accepts | Decided, 29 Nov 2026 (the user) | [rules](rules.md#q-06-what-other-tank-size-accepts) |
| Q-07 | What "None of these" does on the typing path | Decided, 29 Nov 2026 (the user) | [rules](rules.md#q-07-what-none-of-these-does-on-the-typing-path) |
| Q-08 | When a scan is saved | Decided, 29 Nov 2026 (the user) | [rules](rules.md#q-08-when-a-scan-is-saved) |
| Q-09 | What the "Restricted" warning says | Decided, 29 Nov 2026 (the user) | [rules](rules.md#q-09-what-the-restricted-warning-says) |
| Q-10 | Show "you could use X if harvest is N days away"? | Decided, 29 Nov 2026 (the user) | [rules](rules.md#q-10-show-you-could-use-x-if-harvest-is-n-days-away) |
| Q-11 | Spray intervals and "Alterner" | Decided, 29 Nov 2026 (the user) | [rules](rules.md#q-11-spray-intervals-and-alterner) |
| Q-12 | Photos that aren't leaves, and pests chosen under "Spots on leaves" | Decided, 29 Nov 2026 (the user); extended by D-34; non-leaf part superseded by D-37 | [rules](rules.md#q-12-photos-that-arent-leaves-and-pests-chosen-under-spots-on-leaves) |
| Q-13 | How officers log in to APEX | Superseded by D-31, 30 Nov 2026 | [rules](rules.md#q-13-how-officers-log-in-to-apex) |
| D-31 | Authenticated officer roles replace the public APEX page | Decided, 30 Nov 2026 (repo owner); amended by D-39 and D-41 | [rules](rules.md#d-31-authenticated-officer-roles-replace-the-public-apex-page) |
| D-32 | Every authoritative record has provenance and verification | Decided, 30 Nov 2026 (repo owner) | [rules](rules.md#d-32-every-authoritative-record-has-provenance-and-verification) |
| D-39 | The one-page residue dashboard is public | Decided, 30 Nov 2026 (suggested by Bhantoo, accepted by Raghav); amended by D-41 | [rules](rules.md#d-39-the-one-page-residue-dashboard-is-public) |
| Q-18 | Where the symptom sentences come from | Decided, 29 Nov 2026 (Bhantoo) | [rules](rules.md#q-18-where-the-symptom-sentences-come-from) |
| Q-19 | Typed symptoms for a crop with no data yet | Decided, 29 Nov 2026 (the user) | [rules](rules.md#q-19-typed-symptoms-for-a-crop-with-no-data-yet) |
| Q-20 | Where the no-pesticide advice text comes from | Decided, 29 Nov 2026 (the user) | [rules](rules.md#q-20-where-the-no-pesticide-advice-text-comes-from) |
| D-19 | Run on Always Free resources | Accepted | [accounts](accounts.md#d-19-run-on-always-free-resources) |
| D-20 | One main account in London, a backup, everything scripted | Accepted | [accounts](accounts.md#d-20-one-main-account-in-london-a-backup-everything-scripted) |
| D-26 | The backend connects as `cropapp`; database access is limited to the server | Decided, 29 Nov 2026 (the user) | [accounts](accounts.md#d-26-the-backend-connects-as-cropapp-database-access-is-limited-to-the-server) |
| Q-21 | Can a developer laptop connect to `cropdb` without a wallet? | Decided, 30 Nov 2026 (Dhruv; recorded by repo owner) | [accounts](accounts.md#q-21-can-a-developer-laptop-connect-to-cropdb-without-a-wallet) |
| D-21 | `dev` is the development branch; the PR rule is written, not enforced | Decided, 28 Nov 2026 (the user) | [process](process.md#d-21-dev-is-the-development-branch-the-pr-rule-is-written-not-enforced) |
| D-22 | Issues and milestones are drafted and approved before they are created | Decided, 28 Nov 2026 (the user) | [process](process.md#d-22-issues-and-milestones-are-drafted-and-approved-before-they-are-created) |
| D-23 | Docs follow the SphereX structure | Decided, 28 Nov 2026 (the user) | [process](process.md#d-23-docs-follow-the-spherex-structure) |
| D-24 | Claude Code and Codex share the rules and skills | Decided, 28 Nov 2026 | [process](process.md#d-24-claude-code-and-codex-share-the-rules-and-skills) |
| D-25 | Code owners request reviews; they don't block merges | Decided, 28 Nov 2026 | [process](process.md#d-25-code-owners-request-reviews-they-dont-block-merges) |
| Q-14 | Who builds backend, screens, deployment and slides | Decided, 29 Nov 2026 (the user) | [process](process.md#q-14-who-builds-backend-screens-deployment-and-slides) |
| Q-15 | Project licence | Decided, 29 Nov 2026 (the user) | [process](process.md#q-15-project-licence) |
| Q-16 | Team name, team leader and app name | Open | [process](process.md#q-16-team-name-team-leader-and-app-name) |
| Q-17 | Track and SDGs | Accepted, 29 Nov 2026 (the user) | [process](process.md#q-17-track-and-sdgs) |
