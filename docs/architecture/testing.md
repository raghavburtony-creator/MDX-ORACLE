# Verification

> **Part of:** [Architecture spec](README.md) · **Sections:** A14–A14.1 · **Implements:** [D-11, D-15, D-32, D-38](../decisions/rules.md) · **Read with:** [calculation.md](calculation.md) (A13.5 test cases), [ml/README.md](../../ml/README.md) (photo tests)

**At a glance**

- **What it is:** How we check that the app is right (A14).
- **In plain words:** The checks to run: dose, legal and rule cases, symptom matching, the backend and photo AI tests, a full run on a phone, and hand checks against the FAREI PDF before submitting.
- **Related files:** [calculation.md (A13.5)](calculation.md) · [ml/README.md](../../ml/README.md) · [risks.md (A18)](risks.md) · [CI workflow](../../.github/workflows/ci.yml)

```mermaid
flowchart LR
  U["Dose, legal and rule cases"] --> E["Phone run on mobile data"]
  P["Photo AI tests and symptom matching"] --> E
  E --> H["A14.1 checks before submitting"]
```

## A14 Verification

- **Dose tests:** cases worked by hand from FAREI pages; `dose_per_tank` must match exactly (1.0 mL/L × 16 L = 16 mL; 0.2 g/L × 16 L = 3.2 g).
- **Legal tests:** acetamiprid and lufénuron never appear as recommended; lindane shows Banned; paraquat shows Restricted; an unknown name shows Unknown; a chemical only in unchecked rows (Dipel) shows Unknown, and one in a checked row (azoxystrobin) shows Recommended (D-38).
- **Rule tests:** tomato early blight with 3-6 days shows azoxystrobine and hides difénoconazole; whitefly with 7-13 days hides acetamiprid for being phased out; water nearby puts biological first; a virus gives no product.
- **Symptom matching:** 20 farmer-style sentences give the right problem in the top 3 at least 16 times.
- **Database:** `python -m pytest db/tests` (the typed data and the loader), and in Database Actions `db/check_tables.sql`, `check_seed.sql`, `check_advice.sql`, `check_symptoms.sql`, `check_residue.sql`, `check_provenance.sql` and `check_rebuild.sql` ([run order](../../db/README.md#run-order)). On 30 Nov, after the #58 upgrade, on `cropdb` and on the spare database: 18 of 18, 12 of 12, 46 of 46, 18 of 20, 9 of 9, 18 of 18 and 9 of 9 ([record](../../db/README.md#upgrade-of-cropdb-30-november-2026-58)). Later that day, after the #18 reload, on both: 12 of 12 seed, 47 of 47 advice, 19 of 19 provenance, 9 of 9 row counts and 18 of 20 symptoms ([record](../../db/README.md#reload-of-both-databases-30-november-2026-18)).
- **Backend:** `python -m pytest backend/tests` (CI runs it with no database). With `DB_DSN` set, it also runs the read-only [live smoke test](../../db/README.md#live-smoke-test) against `cropdb`; on 30 Nov, after the upgrade, 9 of 9 passed from a laptop.
- **Photo AI (#60):** `python -m pytest ml/tests`. State tests cover 0.50/0.45 → AMBIGUOUS; 0.60 with no close second score → LOW_CONFIDENCE; 0.90/0.05 → SUPPORTED; no model / crop outside the model → UNSUPPORTED. Every valid diagnosis reply includes a state. The held-out evaluator reports top-1, top-3, unsupported rejection, ECE and per-crop results, and aborts on SHA-256 overlap with training. Run it with separate training, labelled test and curated non-leaf folders as documented in `ml/eval/README.md`. The current model has no dedicated non-leaf detector, so this rejection score is expected to expose that limitation.
- **End to end:** on a phone using mobile data, complete a scan and see the dashboard.
- **Cost:** check the OCI cost dashboard daily.

### A14.1 Checks before submitting (from the research plan)

- Open the public link on a phone using mobile data and complete one scan.
- Open every example photo used in the confirmation screen; if Wikimedia is unavailable, use the typing path and the visible image-unavailable fallback rather than presenting a blank card.
- Check the calculated dose by hand against the source document.
- A second team member checks every treatment row against its PDF page.
- Confirm the scan appears on the APEX dashboard.
- Test an unclear photo, a banned product and "water nearby". After #60 and #72 land, also test a non-leaf/unsupported photo, a low-confidence photo, an ambiguous top-2 result, the “Possible issue”/“Not sure” wording and the report submission path.
- Have someone outside the team follow the README and open the prototype.
- Tick every row of the guideline check before submitting.
