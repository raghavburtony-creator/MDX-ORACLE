# Verification

> **Part of:** [Architecture spec](README.md) · **Sections:** A14–A14.1 · **Implements:** [D-11, D-15](../decisions/rules.md) · **Read with:** [calculation.md](calculation.md) (A13.5 test cases), [ml/README.md](../../ml/README.md) (photo tests)

**At a glance**

- **What it is:** How we check that the app is right (A14).
- **In plain words:** Automated tests for the photo AI, the database rules and the backend, then hand checks on a phone and against the FAREI PDF before submitting.
- **Related files:** [calculation.md (A13.5)](calculation.md) · [ml/README.md](../../ml/README.md) · [risks.md (A18)](risks.md) · [CI workflow](../../.github/workflows/ci.yml)

```mermaid
flowchart LR
  U["pytest ml/tests db/tests + backend tests"] --> CI["CI ci-gate"]
  R["Rule cases: early blight, whitefly, lindane"] --> CI
  CI --> E["Phone run on mobile data"]
  E --> H["A14.1 hand checks"]
```

## A14 Verification

- **Dose tests:** cases worked by hand from FAREI pages; `dose_per_tank` must match exactly (1.0 mL/L × 16 L = 16 mL; 0.2 g/L × 16 L = 3.2 g).
- **Legal tests:** acetamiprid and lufénuron never appear as recommended; lindane shows Banned; paraquat shows Restricted; an unknown name shows Unknown.
- **Rule tests:** tomato early blight with 3-6 days shows azoxystrobine and hides difénoconazole; whitefly with 7-13 days hides acetamiprid for being phased out; water nearby puts biological first; a virus gives no product.
- **Symptom matching:** 20 farmer-style sentences give the right problem in the top 3 at least 16 times.
- **Photo AI:** `python -m pytest ml/tests` and `python ml/score_photos.py ml/data/tomato_test`.
- **End to end:** on a phone using mobile data, complete a scan and see the dashboard.
- **Cost:** check the OCI cost dashboard daily.

### A14.1 Checks before submitting (from the research plan)

- Open the public link on a phone using mobile data and complete one scan.
- Check the calculated dose by hand against the source document.
- A second team member checks every treatment row against its PDF page.
- Confirm the scan appears on the APEX dashboard.
- Test an unclear photo, a banned product and "water nearby".
- Have someone outside the team follow the README and open the prototype.
- Tick every row of the guideline check before submitting.
