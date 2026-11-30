# Data files

Updated 30 Nov 2026 for Issue #17 (residue results: see [below](#residue-results)). The original 15 tomato early-blight and whitefly rows checked by Dhruv remain the only treatment rows marked `VERIFIED`. All 87 newly added chilli and cabbage treatment rows are `UNVERIFIED` until a person compares every column with its printed FAREI page. Do not present their doses as verified advice or quote them in the pitch until the checklist below is signed.

| File | Rows | Source |
|---|---|---|
| `sources.csv` | 7 (one per document or product page) | FAREI, the two SAPReF legal-list copies, three residue reports and the MCAF Paraquat 276 SL product page |
| `crops.csv` | 3 (tomato, chilli, cabbage) | FAREI p.425, 364 and 165 |
| `problems.csv` | 35 (17 tomato, 9 chilli, 9 cabbage) | FAREI crop chapters; ids from [ml/README.md](../ml/README.md) and [A6.1](../docs/architecture/database.md#a61-pest-problem-names-add-to-problems-they-use-typed-symptoms) |
| `treatments.csv` | 178 (91 tomato, 49 chilli, 38 cabbage) | FAREI p.168-172, 367-372 and 429-436 |
| `symptoms.csv` | 49 | University, government and agricultural fact sheets, one linked symptom sentence per non-healthy problem; not FAREI |
| `trade_names.csv` | 111 | FAREI p.446-450; additional active ingredients and product examples needed by chilli and cabbage treatments |
| `substance_status.csv` | 73 printed banned entries (74 chemicals: two entries name two each, one is listed twice), 25 phase-out chemicals, 10 other spellings and 1 MCAF restricted entry (110 rows) | [Banned list](https://health.uct.ac.za/sites/default/files/media/documents/mauritius_-_banned_pesticides_in_mauritius_as_per_the_dangerous_chemicals_control_act_2004_2015__0.pdf) and [phase-out list](https://health.uct.ac.za/sites/default/files/media/documents/mauritus_hhp_list_of_agricultural_chemicals_being_phased_out_by_the_dccb_0.pdf), SAPReF copies; MCAF [Paraquat 276 SL product page](https://mcafcoop.com/product/paraquat-276-sl/) (21 May 2024) |
| `residue_samples.csv` | 107 (one per sample, with or without a pesticide) | Pesticides Regulatory Office reports: [Oct 2025](https://agriculture.govmu.org/Documents/Report/Pesticide%20Residue/Pesticide%20Residue%20Year%202025/Website%20%20REPORT%20PRA%20results%20OCT%202025.pdf), [May 2026](https://agriculture.govmu.org/Documents/Report/Pesticide%20Residue/Pesticide%20Residue%20Year%202026/Pestisice_residue_May%202026_updated_08_09_2026.pdf), [June 2026](https://agriculture.govmu.org/Documents/Report/Pesticide%20Residue/Pesticide%20Residue%20Year%202026/Pestiside%20Residue%20Analysis%20for%20June%202026%20.pdf) |
| `residue_detections.csv` | 133 (one per pesticide found) | Same reports |

FAREI means the [Guide Agricole 2019 PDF](https://farei.mu/farei2021/wp-content/uploads/2024/08/Guide_Agricole_2019.pdf). PDF page = printed page + 7. The PDFs are not stored in this repo.

The MCAF record is deliberately narrow: the Paraquat 276 SL page identifies its active ingredient as Paraquat Dichloride 276 g/L, labels the product `RESTRICTED PESTICIDE` and says an MSIRI permit is required. The recorded date is the product page's publication date (21 May 2024). This is not a comprehensive register of restricted chemicals, and the row remains `UNVERIFIED` until a person checks it.

Page numbers in the data: only `crops` (`farei_page`) and `treatments` (`source_page`) have a page column. `problems` and `trade_names` rows have none; their pages are the ranges in the table above.

To change crop data: edit the CSV, run `python db/make_seed.py`, then `python -m pytest db/tests`. In Oracle, run `db/03_seed.sql` and immediately `db/04_embeddings.sql`; each seed reload clears all symptom embeddings for all crops. Update `db/check_seed.sql` and `db/check_rebuild.sql` whenever row counts change. For residue files, run `db/06_seed_residue.sql` and update `db/check_residue.sql` (and `db/check_rebuild.sql` if counts change). A new source also needs the source count updated in `db/check_seed.sql`, `db/check_rebuild.sql`, `db/check_provenance.sql` and `db/tests/test_provenance.py`.

## Source and verification columns
`problems`, `treatments`, `substance_status` and `residue_samples` name their document (`source_id`, from `sources.csv`) and a `verification_status`: `VERIFIED`, `UNDER_REVIEW`, `SUPERSEDED`, `UNVERIFIED` or `UNKNOWN` ([D-32](../docs/decisions/rules.md#d-32-every-authoritative-record-has-provenance-and-verification)). `residue_samples` also say where they came from (`data_source`) and whether they are demo data (`demo_flag`). `trade_names`, `symptoms`, `crops` and `residue_detections` have no status of their own.

- **Only a person who compared a row with its document may mark it `VERIFIED`**, with `verified_by` and `verified_at` (YYYY-MM-DD). A check by an AI does not count.
- **If you change a `VERIFIED` row, set it back to `UNVERIFIED`** and empty both fields until someone checks it again.
- Unchecked never means safe, approved or recommended. The legal lists block products whatever their status.

## Checklist for the data checker
Compare every row with the PDF page, then sign.

| Page | What to compare | Rows | Checked by | Date |
|---|---|---|---|---|
| 165-167 | Cabbage chapter and problem names | 9 problem records | | |
| 168-170 | Cabbage pest treatment rows, product labels and bait instructions | 28 treatment rows | | |
| 171-172 | Cabbage disease treatments, advice and waiting times | 10 treatment rows | | |
| 364-366 | Chilli chapter and problem names | 9 problem records | | |
| 367-369 | Chilli pest treatments, product labels, intervals and waiting times | 40 treatment rows | | |
| 370-372 | Chilli disease treatments, advice and waiting times | 9 treatment rows | | |
| 429 | Biological pest products | 9 | | |
| 430 | Biological pest products | 19 | | |
| 431 | Biological pest products | 17 | | |
| 432 | Biological (mites) and chemical pest products | 20 | | |
| 433 | Chemical pest products | 16 | | |
| 434-436 | Disease products and advice | 10 | | |
| 446-450 | Trade names and chemical families | 111 | | |
| Legal lists + MCAF | Every name and status; the restricted entry is product-specific | 110 | | |
| Symptoms | Each sentence against its link in `symptoms.csv` | 49 | | |
| Residue Oct 2025 | Every sample and pesticide against the report | 29 + 14 | | |
| Residue May 2026 | Every sample and pesticide against the report | 34 + 53 | | |
| Residue June 2026 | Every sample and pesticide against the report | 44 + 66 | | |

### Checked so far
- **Dhruv, 29 Nov 2026:** the 4 early blight and 11 whitefly treatment rows (product, amount, re-entry hours, harvest wait; p.430, 432, 435, 436), compared by eye with the PDF. Acetamiprid confirmed on the phase-out list. Other rows on those pages are not covered.
- **Dhruv, 30 Nov 2026:** every column of the same 15 rows. These are the only rows marked `VERIFIED`. Dhruv compared the rows with the FAREI pages in person (p.429, 430, 432, 435, 436 and 447-449 for the chemical families, with the `*` footnote, certified organic, at the foot of the biological table on p.432). All values matched. An AI assistant also compared screenshots of those pages that day, and a second AI check from the PDF itself found no wrong value; neither counts as a person's check. Two notes:
  - p.430 also lists **triterpene** for Neemicide, which the two ingredient columns can't hold, so it is in that row's `notes`. The three other Neemicide rows (aphid p.430, mealybug p.431, spider mites p.432) leave it out too: the AI check saw triterpene on their pages, no person has checked them.
  - These pages state no application method for these rows: `SPRAY` is our default, not read from the page.
- **Dhruv, 29 Nov 2026:** the 8 residue results above the legal limit (crop, place, pesticide, amount, limit), compared by eye with the reports: Oct 2025 lemon (imported); May 2026 Brede Tom Pouce at Gros Cailloux (p.6); June 2026 chilli at Calodyne (p.3), chilli at Triolet (p.5), pineapple and ladyfinger (p.6), chilli at Morc St Andre (p.9), cabbage (p.10). No difference found. Other residue rows are not covered.

## Partner products

`partner_active_ingredient` in `treatments.csv` is the chemical in the product mixed in, filled only when FAREI names it. The legal filter checks it. **Empty does not mean safe.**

| Partner product | Rows | Ingredient | FAREI page |
|---|---|---|---|
| Codacide oil | 6 | Canola oil (printed as "Huile de canola") | p.368, 430-432 |
| Complement Super | 3 | **Not named, so left empty:** FAREI describes it as an adjuvant, without naming its ingredient | p.172, 372 and 436 |

Read on 29 Nov 2026 by an AI from the PDF's text. On 30 Nov Dhruv confirmed the Complement Super row (p.436) and the Natrasoap row with Codacide oil (p.430). The other three Codacide oil rows are not checked by a person.

## Questions for the data checker
1. **Cutworm, biological products:** typed as drench. FAREI's drench footnote (p.433) sits under the chemical table. Does it apply to the biological ones?
2. **Mosaic virus advice:** FAREI's general virus text (p.436-437) blames whitefly. From general knowledge (not checked), tomato mosaic virus spreads mainly by touch, tools and seed. Keep FAREI's wording?
3. **Tricholife:** p.434 gives 4.0 g per litre, p.435 gives 4.0 mL (anthracnose, not loaded). Only the p.434 row is loaded.
4. **Late blight** is typed as `fungus`; the list of kinds has no better value.
5. **Thiodicarb:** the phase-out list says "375 g/L". It is loaded as all thiodicarb.

## Symptom sentences
FAREI p.451-473 has only photo captions, so these sentences are our own words from the pages linked in `symptoms.csv`. The links are not loaded into the database. The sentences say what a farmer sees; no dose or treatment comes from these pages. Healthy plant records have no symptom sentence.

Points for the checker:
- The pages come from the USA, the Pacific islands and Europe, not Mauritius. The new chilli and cabbage descriptions also use university and national agricultural extension fact sheets; they describe visible signs, not FAREI treatment rules.
- Pages that did not load were replaced: early blight and bacterial spot (University of Wisconsin), target spot and fruit caterpillar (Pacific Pests, Pathogens & Weeds), mosaic virus (Cornell), spider mites (UC IPM).
- Species may differ from FAREI's. The mealybug page does not name the species, the spider mite page is not about tomato, the aphid page covers tomato aphids in general (FAREI names the potato aphid), and the leaf miner page names two *Liriomyza* species.
- Thrips: the first sentence comes from a page about western flower and onion thrips, not FAREI's *Ceratothripoides brunneus*; the second comes from a page that covers it.
- Cutworm: the page covers cutworms in general, not only FAREI's *Agrotis ipsilon*.

## Residue results

Three monthly reports of the Pesticides Regulatory Office, read on 29 Nov 2026 by an AI coding agent. **A person has checked only the 8 results above the limit** (see [Checked so far](#checked-so-far)); the other rows are unchecked. On that day the Ministry site listed no report after June 2026, and none between Oct 2025 and May 2026, so the three months are not consecutive.

| Month | Samples | Nothing found | Above the limit | Not recommended | Pesticide rows |
|---|---|---|---|---|---|
| 2025-10 | 29 | 21 | 1 | 4 | 14 |
| 2026-05 | 34 | 16 | 1 | 14 | 53 |
| 2026-06 | 44 | 15 | 6 | 20 | 66 |

Samples, "above the limit" and "not recommended" equal the totals printed on each report. "Nothing found" and the pesticide rows were counted from the report tables.

How they are typed:
- `sample_id` counts through a month's tables in the order printed (the reports restart numbering in each table). `source_url` is the report's link, loaded with each sample.
- "NR" in the limit column: `mrl_mgkg` empty, `not_recommended` Y. "(Excess)" next to the amount or the limit: `above_limit` Y. Nothing else sets a flag.
- Imported samples have no locality.
- Crop names: capitals, spacing, accents and one spelling per crop (for example the five "Chinese white cabbage (Brede ...)" kinds), so the dashboard can group them. The June report's asterisk (analysed by an overseas laboratory) is dropped. Names that may be the same plant (Papaya and Pawpaw) stay as printed.
- Localities: accents removed; "Orchard located at: Barlow" is Barlow, "Riv du Rempart" is Riviere du Rempart, "St-Pierre" is St Pierre. Other spellings stay as printed.
- Pesticide typing slips in the reports corrected: Chlofenapyr, Tebunoconazole and Thiamethoxan (to Chlorfenapyr, Tebuconazole, Thiamethoxam); "Lambda-Cyhalothrin" and "Thiophanate methyl" written one way.

Questions for the data checker:
1. **June, zucchini, Belle Rive:** metalaxyl 0.012 against a limit of 0.01, but the report does not mark it as excess and does not count it in its 6. Typed `above_limit` N, as the report has it.

## Changes made to the legal lists
- Added 29 Nov, so a typed product check finds them: 10 spellings printed on the lists (D.D.T, PCP, Toxafene, Campheclor, Kadetrine, Metoxychlor, Monocroptophos, Imadachloprid, Friponil, Thiodicard). Their `list_name` ends "Other spelling of ...". Don't count rows as chemicals: the banned list has 73 printed entries.
- Spellings corrected: Camphechlor, Monocrotophos, Methoxychlor, Kadethrin, Imidacloprid, Fipronil, Thiodicarb.
- "Parathion and methyl parathion" and "Demeton O and S" are two rows each.
- "Endosulfan - Alpha and Beta", "Dinoseb and Dinoseb salts", "DNOC and its salts" and "Pentachlorophenol (PCP)" are shortened to the chemical name; "D.D.T" is DDT.
- Repeats removed: Toxafene (same as Toxaphene); on the phase-out list Methiocarb, Thiodicarb and Fipronil.
- The banned and phase-out PDFs do not print a list date, so their `list_date` stays empty. The MCAF restricted row uses its product-page publication date (21 May 2024).

## Not loaded
- Additional MCAF restricted products (none with an explicit restricted marking were found in the site search beyond Paraquat 276 SL). Chilli, cabbage and residue reports for other months.
- Tomato anthracnose, powdery mildew, Stemphylium, bacterial canker and fruit fly (not among the app's problems), except where FAREI shares a row with bacterial spot.
- Late blight's weekly prevention schedule, and the weedkiller.
- Risk weeks: FAREI shows risk periods as month bars; they were not converted.
