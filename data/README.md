# Data files

Typed on 29 Nov 2026 by an AI coding agent. **Only the early blight and whitefly treatments have been checked by a person** (see below). Don't show other doses to farmers or quote them in the pitch until the checklist below is signed.

| File | Rows | Source |
|---|---|---|
| `crops.csv` | 1 (tomato) | FAREI p.425 |
| `problems.csv` | 17 | FAREI p.425-437; names from [ml/README.md](../ml/README.md) and [A6.1](../docs/architecture/database.md#a61-pest-problem-names-add-to-problems-they-use-typed-symptoms) |
| `treatments.csv` | 91 | FAREI p.429-436 |
| `symptoms.csv` | 33 | University, government and Pacific island fact sheets, one link per row (not FAREI) |
| `trade_names.csv` | 89 | FAREI p.446-450 (products with a tomato chemical, plus "Match 240 EC") |
| `substance_status.csv` | 73 printed banned entries (74 chemicals: two entries name two each, one is listed twice) and 25 phase-out chemicals, plus 10 other spellings (109 rows) | [Banned list](https://health.uct.ac.za/sites/default/files/media/documents/mauritius_-_banned_pesticides_in_mauritius_as_per_the_dangerous_chemicals_control_act_2004_2015__0.pdf) and [phase-out list](https://health.uct.ac.za/sites/default/files/media/documents/mauritus_hhp_list_of_agricultural_chemicals_being_phased_out_by_the_dccb_0.pdf), SAPReF copies |

FAREI means the [Guide Agricole 2019 PDF](https://farei.mu/farei2021/wp-content/uploads/2024/08/Guide_Agricole_2019.pdf). PDF page = printed page + 7. The PDFs are not stored in this repo.

Page numbers in the data: only `crops` (`farei_page`) and `treatments` (`source_page`) have a page column. `problems` and `trade_names` rows have none; their pages are the ranges in the table above.

To change data: edit the CSV, run `python db/make_seed.py`, run `python -m pytest db/tests`, then run `db/03_seed_tomato.sql` again. A change in row counts also needs `db/check_seed.sql` updated.

## Checklist for the data checker
Compare every row with the PDF page, then sign.

| Page | What to compare | Rows | Checked by | Date |
|---|---|---|---|---|
| 429 | Biological pest products | 9 | | |
| 430 | Biological pest products | 19 | | |
| 431 | Biological pest products | 17 | | |
| 432 | Biological (mites) and chemical pest products | 20 | | |
| 433 | Chemical pest products | 16 | | |
| 434-436 | Disease products and advice | 10 | | |
| 446-450 | Trade names and chemical families | 89 | | |
| Legal lists | Every name and status | 109 | | |
| Symptoms | Each sentence against its link in `symptoms.csv` | 33 | | |

### Checked so far
- **Dhruv, 29 Nov 2026:** the 4 early blight and 11 whitefly treatment rows (product, amount, re-entry hours, harvest wait; p.430, 432, 435, 436), compared by eye with the PDF. Acetamiprid confirmed on the phase-out list. Other rows on those pages are not covered.

## Partner products

`partner_active_ingredient` in `treatments.csv` is the chemical in the product mixed in, filled only when FAREI names it. The legal filter checks it. **Empty does not mean safe.**

| Partner product | Rows | Ingredient | FAREI page |
|---|---|---|---|
| Codacide oil | 4 | Canola oil (printed as "Huile de canola") | p.430-432 |
| Complement Super | 1 | **Unchecked:** the page only calls it "an adjuvant" (a helper product) | p.436 |

Read on 29 Nov 2026 by an AI from the PDF's text; not yet checked by a person.

## Questions for the data checker
1. **Cutworm, biological products:** typed as drench. FAREI's drench footnote (p.433) sits under the chemical table. Does it apply to the biological ones?
2. **Mosaic virus advice:** FAREI's general virus text (p.436-437) blames whitefly. From general knowledge (not checked), tomato mosaic virus spreads mainly by touch, tools and seed. Keep FAREI's wording?
3. **Tricholife:** p.434 gives 4.0 g per litre, p.435 gives 4.0 mL (anthracnose, not loaded). Only the p.434 row is loaded.
4. **Late blight** is typed as `fungus`; the list of kinds has no better value.
5. **Thiodicarb:** the phase-out list says "375 g/L". It is loaded as all thiodicarb.

## Symptom sentences
FAREI p.451-473 has only photo captions, so these sentences are our own words from the pages linked in `symptoms.csv`. The links are not loaded into the database. The sentences say what a farmer sees; no dose or treatment comes from these pages. `tomato_healthy` has none.

Points for the checker:
- The pages come from the USA, the Pacific islands and Europe, not Mauritius.
- Pages that did not load were replaced: early blight and bacterial spot (University of Wisconsin), target spot and fruit caterpillar (Pacific Pests, Pathogens & Weeds), mosaic virus (Cornell), spider mites (UC IPM).
- Species may differ from FAREI's. The mealybug page does not name the species, the spider mite page is not about tomato, the aphid page covers tomato aphids in general (FAREI names the potato aphid), and the leaf miner page names two *Liriomyza* species.
- Thrips: the first sentence comes from a page about western flower and onion thrips, not FAREI's *Ceratothripoides brunneus*; the second comes from a page that covers it.
- Cutworm: the page covers cutworms in general, not only FAREI's *Agrotis ipsilon*.

## Changes made to the legal lists
- Added 29 Nov, so a typed product check finds them: 10 spellings printed on the lists (D.D.T, PCP, Toxafene, Campheclor, Kadetrine, Metoxychlor, Monocroptophos, Imadachloprid, Friponil, Thiodicard). Their `list_name` ends "Other spelling of ...". Don't count rows as chemicals: the banned list has 73 printed entries.
- Spellings corrected: Camphechlor, Monocrotophos, Methoxychlor, Kadethrin, Imidacloprid, Fipronil, Thiodicarb.
- "Parathion and methyl parathion" and "Demeton O and S" are two rows each.
- "Endosulfan - Alpha and Beta", "Dinoseb and Dinoseb salts", "DNOC and its salts" and "Pentachlorophenol (PCP)" are shortened to the chemical name; "D.D.T" is DDT.
- Repeats removed: Toxafene (same as Toxaphene); on the phase-out list Methiocarb, Thiodicarb and Fipronil.
- `list_date` is empty: neither list prints a date.

## Not loaded
- Chilli, cabbage, MCAF restricted products and residue reports.
- Tomato anthracnose, powdery mildew, Stemphylium, bacterial canker and fruit fly (not among the app's problems), except where FAREI shares a row with bacterial spot.
- Late blight's weekly prevention schedule, and the weedkiller.
- Risk weeks: FAREI shows risk periods as month bars; they were not converted.
