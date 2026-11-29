# Officer dashboard (APEX)

> **Part of:** [Architecture spec](README.md) · **Sections:** A10 · **Implements:** [D-07](../decisions/stack.md) · **Read with:** [database.md](database.md) (A6), [deployment.md](deployment.md) (A11)

## A10 Officer dashboard (APEX)

- Samples above the legal limit, or with a pesticide not recommended for the crop, by month
- Most-found pesticides and their crops
- Results by village (a table, no map). Don't compare villages: the number tested may differ
- **Public page, no login** ([Q-13](../decisions/rules.md#q-13-how-officers-log-in-to-apex)): the data are the Ministry's public reports and demo scans
- Optional: problems reported through the app, labelled demo data. This shows what users ask about, not what farmers spray
