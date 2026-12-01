# MDX-ORACLE — final presentation forecast

> **Out of date since 1 Dec 2026:** D-41 dropped the officer app (#73) and D-42 closed #56, #62–#64, #66, #68, #69, #74, #104 and #106. Issue counts and the platform plan below are a 30 Nov snapshot; don't quote them in the pitch.

**Purpose:** five-slide target-state competition deck, to be used as the final product pitch only after the corresponding issues are implemented, merged, deployed and tested.

## GitHub snapshot: 30 November 2026

The repository showed **50 open issues** and **6 open pull requests** at the snapshot:

- **23 MVP / readiness issues:** #7, #10–13, #17–24, #34–40, #43, #45–46, #55.
- **19 governed-platform issues:** epic #56 and #57–74.
- **8 farmer-PWA issues:** epic #75 and #76–82.

Open PRs at the snapshot: #48, #49, #53, #54, #83 and #84. Open PRs are not merged functionality. Recheck current GitHub state before the actual pitch.

## Critical implementation order

1. Finish the core farmer crop/problem/confirmation flow (#7), three input taps (#10), result screen (#11), product check (#12), and supporting crop/legal datasets (#17–18, #37).
2. Complete the live Oracle connection and release hardening (#19–20), live smoke test (#34), reliability and data-integrity items (#35–36, #40, #45–46, #55), and pre-submission tests/repo readiness (#22–23). Resolve #13 and #21 as their prerequisites allow.
3. Land the P0 platform trust gates first: decisions/spec (#57), provenance and verification (#58), production safety/no silent mocks (#59), and explicit photo-AI states plus held-out evaluation (#60).
4. Build the governed data and review foundations (#61–67), then officer tools and contextual services (#68–73), then integration proof (#74).
5. Deliver the farmer follow-up epic in dependency order: scope/flow decision (#76) → farmer device identity (#77) → My Reports backend (#78) → app shell (#79) → My Reports screens (#80), with offline drafts (#81) and Home/Help/context (#82) once prerequisites land.

## Predicted final product — conditional on delivery

A phone-first farmer PWA with Home, Report, My Reports and Help; crop photo and typed symptom intake; explicit uncertainty states; farmer confirmation; FAREI-backed and source-labelled treatment results; legal-status and harvest-wait checks; product lookup; report submission and status tracking; offline text drafts with safe retries; weather as background context; verified notices; crop notes; and French/English interface support.

An authenticated officer APEX workspace with national overview, residue explorer, locality-level geographic monitor, farmer report review, knowledge centre, data quality drill-down and source registry. Officer decisions and replies flow back to the farmer's report timeline. Oracle remains the system of record; governed views and provenance distinguish official, demo, unverified and superseded data.

## Claims that must wait for evidence

- Do not claim all 50 issues are complete until merged and closed (or explicitly dropped).
- Do not claim the farmer-to-officer loop until it is demonstrated end-to-end on the deployed system.
- Do not claim production readiness until production startup rejects missing DB/model configuration, upload/rate/CORS checks pass, and live smoke/integration tests pass.
- Do not project photo-model accuracy; publish only the measured held-out evaluation after #60.
- Do not claim lower pesticide residues, farmer adoption, savings or health/environment impact without a farmer pilot and longitudinal evidence.
- UNKNOWN and UNVERIFIED never mean safe, approved or official. AI never selects the pesticide or dose.

## Final narrative

“MDX-ORACLE connects a farmer's first observation to a trusted, reviewable decision. AI helps identify a possible crop problem; the farmer confirms it; source-verified agricultural data and database rules govern the advice; and officers can review reports and return an accountable response. It is designed for island agriculture: mobile use, patchy connectivity, local rules and the need to protect food production and public trust.”
