# Requests between screens and backend

> **Part of:** [Architecture spec](README.md) · **Sections:** A8 · **Implements:** [D-07](../decisions/stack.md) · **Read with:** [screens.md](screens.md) (A9), [advice-rules.md](advice-rules.md) (A7), [uml/05 to 09](../uml/README.md)

## A8 Requests between screens and backend (proposal)


| Request | Sends | Gets back |
|---|---|---|
| `POST /api/diagnose` | photo, crop | up to 3 problems with confidence |
| `POST /api/symptoms` | crop, text | up to 3 problems |
| `POST /api/recommend` | problem_id, tank litres, days to harvest, water within 16 m | allowed and hidden treatments with reasons, amount per tank, waiting times, FAREI page, advice |
| `GET /api/check-product?q=` | product or ingredient name | status |
