# Verification

> **Part of:** [Architecture spec](README.md) · **Sections:** A14–A14.2 · **Implements:** [D-11, D-15, D-32, D-38](../decisions/rules.md) · **Read with:** [calculation.md](calculation.md) (A13.5 test cases), [ml/README.md](../../ml/README.md) (photo tests)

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
- **Backend:** `python -m pytest backend/tests` (CI runs it with no database). With `DB_DSN` set, it also runs the read-only [live smoke test](../../db/README.md#live-smoke-test) against `cropdb`; on 30 Nov, after the upgrade, 9 of 9 passed from a laptop. After enabling the VM service, run `/opt/cropapp/.venv/bin/python -m backend.production_smoke` from `/opt/cropapp`; it requires `database: ok` and a `mock: false` Lindane `BANNED` result. This verifies the live API-to-database path, not the network allow-list from an unapproved machine.
- **Automated results, 1 December 2026 (#22, as of `dev` at 4d30da2; rerun on the release candidate):** Python 3.13 and Node 22, no database. `ml/tests` 74 passed, 3 skipped (no `torch`); `db/tests` 117 passed; `backend/tests` 344 passed, 9 skipped (live smoke tests, no `DB_DSN`); frontend `npm test` 208 passed, `npm run test:design` passed, `npm run lint` and `npm run build` clean; `bash -n` on the deploy scripts passed (checked at 95eff57). Not run: the ml browser-parity step (`ml/compare_photo_resize.py`, needs Playwright).
- **Running the tests like CI:** run `ml/tests` and `backend/tests` as separate commands, as CI does: both folders hold a `test_leaf_gate.py`, so one combined `pytest` run stops at collection. A docs-only PR skips the test jobs; run the `ci` workflow by hand (`workflow_dispatch`) on the release candidate to run every job.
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


### A14.2 Local laptop fallback rehearsal (#43)

Use this only as a clearly labelled rehearsal fallback when the venue network, VM or database is unavailable. It is **not** the live Oracle/FAREI demo. Development mode uses fixed fixtures for symptom search, product lookup and the supported early-blight recommendation; photo diagnosis runs the committed ONNX model locally (real inference, but still an unverified demo result). The screens show a demo warning for both kinds of confirmation output, and the mock product/recommendation screens show their own warning.

**Prepare while the laptop still has internet access** (Python 3.12, Node 22; from the repository root):

```sh
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install -r backend/requirements.txt
```

The backend requirements already install NumPy, Pillow and ONNX Runtime. Do not install the full training stack from `ml/requirements.txt`; the local demo uses the committed ONNX file and does not need PyTorch or a model download. Keep the early-blight test photo on the laptop (not in Git).

Before building, do not copy the production `.env` to this demo checkout. Vite and the backend both read the project-root `.env`; if one exists, rename it temporarily (do not open, print, delete or commit it), for example `mv .env .env.local-demo-disabled`, and keep it renamed until the rehearsal is over. This prevents private database settings from enabling live mode and prevents a stored `VITE_API_MODE=mock` from being baked into the frontend.

Install frontend dependencies and build the normal same-origin HTTP client:

```sh
npm --prefix frontend ci
env -u VITE_API_MODE npm --prefix frontend run build
test -s ml/models/crop_model.onnx
```

**Before starting the local demo:**

1. Stop any other local MDX-ORACLE server using port 8000.
2. In the operating system, turn Wi-Fi off. The local app and its API use loopback only; the browser must be opened at `127.0.0.1`, not at the public HTTPS address.

**Launch from the repository root** (in the activated virtual environment):

```sh
env -u DB_USER -u DB_PASSWORD -u DB_DSN APP_ENV=development \
  python -m uvicorn backend.app:app --host 127.0.0.1 --port 8000
```

Open `http://127.0.0.1:8000/`. In a second terminal, check:

```sh
curl -fsS http://127.0.0.1:8000/api/health
```

Expected response: `{"app":"ok","database":"mock"}`. Keep the server terminal open. The built frontend is served by FastAPI; don't run Vite or use `VITE_API_MODE=mock` for this path. The frontend now allows same-origin localhost API requests even when `navigator.onLine` is false; remote deployments remain blocked by the offline screen.

**Run the three fallback cases in the UI:**

1. **Early-blight photo:** Report → Tomato → Spots on leaves → upload the test photo from disk. The result should show the local photo model's candidate and the banner **“Demo output. Not a verified diagnosis.”** The local model file must exist before Wi-Fi is disabled; otherwise stop rather than triggering the tomato model's online first-use download.
2. **Typed whitefly:** Report → Tomato → Insects or holes → type a whitefly description and submit. The fixture returns Whitefly first; the confirmation screen must show the same demo-output banner.
3. **Lindane:** use **Check my product** → enter `Lindane` → Check. Expect `BANNED` plus **“Demo data. Not real advice.”** This is an unverified demo fixture, not a live legal-list lookup.

Every demo fixture is illustrative only. Never present a mock status or treatment as current legal advice, a live database result or verified FAREI guidance. For each case, check that the on-screen warning is visible. Stop the server with Ctrl+C, then restore `.env.local-demo-disabled` to `.env` if it was renamed.

**Rehearsal record (30 November 2026): NOT YET RUN IN AIRPLANE MODE.** Automated tests can check the local-host routing and warning banners, but they cannot verify Wi-Fi-off operation on the team's laptop. A team member who did not write this runbook must perform all three cases with Wi-Fi disabled and add their name, date and outcome here before #43 is closed.
