# Decisions: scope

> **Part of:** [Decision log](README.md) · **Entries:** D-01 to D-06, D-27 to D-29, D-36, D-40 to D-46 · **Details in:** [overview.md](../architecture/overview.md) (A1), [design-language.md](../architecture/design-language.md) (A20), [expansion.md](../architecture/expansion.md) (A21), [user-flow.md](../architecture/user-flow.md) (A3)

**At a glance**

- **What it is:** Scope decisions D-01 to D-06, D-27 to D-29, D-36 and D-40 to D-46: the prototype and expanded platform boundary, feature retirements and the UI overhaul exception.
- **In plain words:** The 4 December prototype stays bounded and supports tomato only, while the wider platform adds sourced geography, farm/field context and governed monitoring.
- **Related files:** [overview.md (A1)](../architecture/overview.md) · [user-flow.md (A3)](../architecture/user-flow.md) · [index](README.md)

```mermaid
flowchart LR
  D["D-01 to D-06"] --> A1["A1 what we build"]
  D --> A3["A3 flow"]
  T["D-40 tomato only"] --> A1
  T --> A3
```

### D-01 What we build, and what we don't

**Status:** Accepted, 28 Nov 2026 (team). Amended by D-27. Every other document follows the list in [A1](../architecture/overview.md#a1-what-we-are-building): choose a crop; show the problem (photo or typing); confirm one of up to 3 suggestions; no spray for a virus or a healthy plant; three taps; safety checks; result; Check my product; officer dashboard in APEX. The expanded platform scope is in [A21](../architecture/expansion.md#a21-platform-expansion).

### D-02 Prototype crops: tomato, chilli and cabbage

**Status:** Accepted, 28 Nov 2026. Superseded by D-40, 30 Nov 2026. Build tomato end to end first. A crop shows "Coming soon" only if its data isn't checked in time. Don't hard-code tomato. Detail: [A1.1](../architecture/overview.md#a11-prototype-scope-what-we-actually-build-by-4-dec).

### D-03 No crop age question

**Status:** Accepted, 28 Nov 2026. Amended by D-40: the chilli part does not apply to the 4 December prototype. Tomato late blight uses FAREI's "en cas d'attaque déclarée" products (p.436); chilli anthracnose gets FAREI's advice and "Contact FAREI" (p.372). Detail: [A1](../architecture/overview.md#a1-what-we-are-building).

### D-04 No Spatial or GPS: the app asks about water

**Status:** Accepted. Superseded by D-28. The farmer still answers "Is there a river, stream, pond or drain within 16 m?" (D-18); the expanded platform also uses sourced district/locality geometry and explicit location precision for aggregation. Spatial is not a legal buffer or a reason to collect GPS by default. Detail: [A3](../architecture/user-flow.md#a3-final-user-flow), [A21.3](../architecture/expansion.md#a213-spatial-data-and-location-precision).

### D-05 Three taps: tank size, days to harvest, water within 16 m

**Status:** Accepted, 28 Nov 2026. No questions for a virus, a healthy plant or a problem with no FAREI treatment. Detail: [A3](../architecture/user-flow.md#a3-final-user-flow).

### D-06 Not in the prototype

**Status:** Accepted, 28 Nov 2026. Amended by D-29, D-36 and D-43. Spray diary, whole-field amounts, bee reminders and the "don't repeat the same chemical family" check remain outside the prototype. Kreol Morisien is now in the prototype (D-43). D-36 permits a French interface shell only; unreviewed agricultural guidance and safety instructions remain in English. Farm/field history and satellite rainfall are not part of the active farmer app (D-45). Detail: [A1](../architecture/overview.md#a1-what-we-are-building), [A21.2](../architecture/expansion.md#a212-farm-and-field-model), [A21.10](../architecture/expansion.md#a2110-environmental-data-as-context-only), [A13.2](../architecture/calculation.md#a132-whole-field-next-step-not-in-the-prototype).

### D-27 The project scope expands to the A21 platform

**Status:** Decided, 30 Nov 2026 (repo owner). Amends D-01. Narrowed by D-42, 1 Dec 2026: there is no roadmap after the pitch; the closed A21 parts are not built. Beyond the 4 December prototype, MDX-ORACLE's target includes the governed data, farm/field, spatial, reporting, knowledge, analytics and environmental-context capabilities in [A21](../architecture/expansion.md#a21-platform-expansion). The prototype remains a separately defined delivery slice in A1.1.

### D-28 Oracle Spatial is in scope; the 16 m question stays

**Status:** Decided, 30 Nov 2026 (repo owner). Supersedes D-04. Amended by D-42, 1 Dec 2026: no Spatial aggregation or map is built (#62 closed); locality stays a plain text value. The 16 m question below still applies. Use cited district and locality boundaries with explicit location precision for geographic aggregation. EXACT locations require measured coordinates; do not invent coordinates. The farmer's 16 m water question remains a separate answer and is not replaced by GPS or treated as a legal buffer. Detail: [A21.3](../architecture/expansion.md#a213-spatial-data-and-location-precision).

### D-29 Farm/field and environmental data are context

**Status:** Decided, 30 Nov 2026 (repo owner); amended by D-45. The former optional farm/field history and environmental observations were contextual capabilities only. D-45 retires the farmer-facing farm/field and NASA rainfall features from the active product. Open-Meteo weather remains. Detail: [A21.2](../architecture/expansion.md#a212-farm-and-field-model), [A21.10](../architecture/expansion.md#a2110-environmental-data-as-context-only).


### D-36 English and French app-shell wording

**Status:** Decided, 30 Nov 2026 (repo owner); amended 1 Dec 2026 for the 4 December demo. The shared app shell supports English and French navigation, headings, buttons and neutral interface labels, with the choice saved on the device. **For the 4 December demo only, expose English and hide the language control** because the result and Check my product screens are not fully translated; reset any saved French preference to English once at app startup. Keep first-pass French strings in the source for later review. Amended by D-43 (1 Dec 2026): the control is shown again with English and Kreol Morisien; French stays hidden and a saved French choice still resets to English. First-pass French strings are explicitly marked TO REVIEW and are not approved agricultural guidance. FAREI instructions, pesticide advice, water-distance wording, emergency guidance and other safety-critical text stay in English until a fluent reviewer checks the terminology against the source. Entries set to `null` in the French dictionary fall back to English; non-null French interface strings are draft wording, marked TO REVIEW in the source file, and must not be described as approved until a fluent reviewer confirms them. Detail: [A9](../architecture/screens.md#a9-farmer-screens).

### D-40 The prototype supports tomato only

**Status:** Decided, 30 Nov 2026 (team). Supersedes D-02; amends D-03. The 4 December prototype supports tomato only. Chilli and cabbage stay on the crop screen, disabled, showing their description lines (amended 1 Dec 2026 by the team: the "Coming soon" label is removed; amended again for issue #189: the "Not in this demo — tomato only" label is replaced by each crop's description line). The chilli part of D-03 does not apply to the prototype. Don't hard-code tomato. Detail: [A1.1](../architecture/overview.md#a11-prototype-scope-what-we-actually-build-by-4-dec).

### D-41 One dashboard: the public residue page

**Status:** Decided, 1 Dec 2026 (team). Amends D-31 and D-39. The project has one dashboard: the public one-page residue page of #21 (D-39), with no sign-in. The seven-page APEX officer app (#73) is dropped and is not built or presented as a second dashboard; #73 is closed as not planned. D-31 role authentication still applies to the officer-only API routes and to farmer-versus-officer separation. Officer features that only had a screen in the officer app (review, data quality, the officer assistant, Select AI, the map) have no screen until the team decides otherwise. Detail: [A10](../architecture/dashboard.md#a10-officer-dashboard-apex). The farmer app home screen links to the public dashboard with a small card (issue #189).

### D-42 The 4 December build is the whole project

**Status:** Decided, 1 Dec 2026 (team). Narrows D-27; amends D-28 and D-30. There is no roadmap after the pitch. Work that has no place in the 4 December build is closed as not planned and is not built: Spatial map and aggregation (A21.3, #62), the knowledge corpus (A21.4, #64), the officer assistant (A21.5, #68), Select AI analytics (A21.6, #69), staged ingestion (A21.7, #63), data-quality drill-down (A21.8, #66) and the leaf-photo check (#104, #106). Symptom search with Vector Search (A5) is not affected. The A21 sections stay as a record and are marked "not built", except the bounded #171 regional rainfall-context addition described by D-44. Detail: [A21](../architecture/expansion.md#a21-platform-expansion). Amended by D-44, 2 Dec 2026, and by D-46, 3 Dec 2026.

### D-43 Kreol Morisien in the farmer app

**Status:** Decided, 1 Dec 2026 (repo owner). Amends D-06 and D-36. The farmer app offers **English and Kreol Morisien** (`mfe`) from a language control in the header; the choice is saved on the device. French stays hidden until it is complete (D-36). Kreol covers the whole farmer experience, including safety, dose and FAREI-derived lines. Every Kreol string is **first-pass wording, marked TO REVIEW** in `frontend/src/i18n/mfe.ts`; no fluent reviewer has checked it. Until one does, every safety, dose, waiting-time, water, legal-status and source line is rendered with the **English original beneath the Kreol text** (`tSafe()`), and the English is authoritative. Numbers, units, product names, FAREI page numbers and text returned by the API are never translated in the frontend, so no rule is duplicated. Detail: [A9](../architecture/screens.md#a9-farmer-screens).


### D-44 NASA GPM rainfall is a narrowly approved D-42 exception

**Status:** Superseded by D-45. The temporary authorization for Issue #171 is withdrawn; NASA GPM rainfall is no longer part of the farmer application.


### D-45 Retire My Crops, My Fields and the NASA rainfall integration

**Status:** Decided, 2 Dec 2026 (repository owner, requested by the project owner). Amends D-29 and supersedes D-44. Remove the My Crops profiles/notes feature, My Fields farm/field/history screens and APIs, and the NASA GPM rainfall context from the active farmer application. Remove their dedicated frontend/backend code, tests, translations and documentation. Retire the feature-only farm/field/profile/history database objects through the forward-only #180 cleanup migration; delete NASA GPM cache rows and NASA-only metadata while preserving the shared `env_observations` cache for Open-Meteo weather. Keep the crop catalogue and Report crop-selection flow unchanged. Detail: [A9](../architecture/screens.md), [A8](../architecture/endpoints.md), [A6](../architecture/database.md), [Issue #180](https://github.com/raghavburtony-creator/MDX-ORACLE/issues/180). **Note (issue #189):** the Home weather card shows a fixed demo forecast for Friday 4 December, labelled "Demo forecast, not live data"; it makes no request, and `/api/weather` is not used by the card.


### D-46 Farmer app UI overhaul is an approved D-42 exception

**Status:** Decided, 3 Dec 2026 (repository owner). Amends D-42 and the 2 Dec feature stop for the farmer PWA's look only (epic [#183](https://github.com/raghavburtony-creator/MDX-ORACLE/issues/183)). The farmer app is restyled in a **Material 3 Expressive** look, hand-derived in plain CSS tokens and components: no Tailwind, no `@material/web`, no framework and no new runtime dependency (Q-02). **Skiper UI** and **Animate UI** are visual and motion references only; nothing is copied in as code. The **system font is kept** (no web font). Motion uses **transform and opacity only**, lasts at most 250 ms, and is **off under `prefers-reduced-motion`**. Unchanged: the user flow (A3), API calls, the wording of every safety, dose and FAREI line, `tSafe()` (D-43), D-32 (UNKNOWN never looks approved) and D-33 (demo data stays visibly marked), and the accessibility floor (48 px targets, 8 px gaps, 16 px body, 24 px amounts, WCAG 2.2 AA contrast). Detail: [A20](../architecture/design-language.md#a20-farmer-app-design-language).
