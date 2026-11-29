# Symptom search (text AI)

> **Part of:** [Architecture spec](README.md) · **Sections:** A5 · **Implements:** [D-08](../decisions/stack.md#d-08-the-database-holds-all-data-and-logic) · **Read with:** [database.md](database.md) (A6, `symptoms`), [advice-rules.md](advice-rules.md) (A7, `match_symptoms`), [uml/06](../uml/06-sequence-symptoms.md)

**At a glance**

- **What it is:** How typed symptoms are matched to a problem (A5).
- **In plain words:** The farmer types what they see; the database turns the text into numbers with Oracle's built-in model and finds the three closest problem descriptions for that crop.
- **Related files:** [database.md (A6)](database.md) · [advice-rules.md (A7)](advice-rules.md) · [uml/06 symptoms](../uml/06-sequence-symptoms.md) · [testing.md (A14)](testing.md)

```mermaid
flowchart LR
  T["Typed text"] --> E["VECTOR_EMBEDDING all_MiniLM_L12_v2"]
  E --> V["VECTOR_DISTANCE vs symptoms of the crop"]
  V --> R["match_symptoms: top 3"]
  R --> F["Farmer confirms or None of these"]
```

## A5 Symptom search

This section gathers what the other sections say about typed symptoms. It adds no new rule.

| What | Where it is decided |
|---|---|
| Farmers type what they see for insects and holes, and as a backup for leaf spots | [user-flow.md](user-flow.md) (A3) |
| Model: Oracle's in-database ONNX model `all_MiniLM_L12_v2`, loaded with `DBMS_VECTOR.LOAD_ONNX_MODEL` and called with `VECTOR_EMBEDDING` (English) | [overview.md](overview.md#a21-components) (A2.1) |
| One or two plain sentences per problem, written by the team from FAREI p.451-473, embedded once into `symptoms.embedding` | [database.md](database.md) (A6) |
| `match_symptoms(crop_id, text)` returns the top 3 problems using `VECTOR_DISTANCE`, only within the chosen crop | [advice-rules.md](advice-rules.md) (A7) |
| Test: 20 farmer-style sentences give the right problem in the top 3 at least 16 times | [testing.md](testing.md) (A14) |
| Fallback: if text search isn't working by Tuesday 1 Dec, use a tap-the-problem list | [user-flow.md](user-flow.md) (A3) |

**[verify]** The download link for Oracle's ready-made `all_MiniLM_L12_v2` ONNX file, and that the Always Free database accepts it, are not checked yet. Listed in [risks.md](risks.md) (A18).
