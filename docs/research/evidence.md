# Evidence for the problem

> **Part of:** [Research](README.md) · **Sections:** P4–P4.2 · **Read with:** [slides.md](slides.md) (P7), [sources.md](sources.md) (P8)

**At a glance**

- **What it is:** Evidence for the problem: Ministry residue reports and what we can and can't claim (P4).
- **In plain words:** The reports show the main problem is pesticides used on the wrong crop or at too high a dose; health claims must stay within what sources show.
- **Related files:** [slides.md (P7)](slides.md) · [sources.md (P8)](sources.md) · [dashboard.md (A10)](../architecture/dashboard.md)

```mermaid
flowchart LR
  R["PRO residue reports"] --> F["7 of 78 above limit, 34 not recommended"]
  F --> S["Problem slide"]
  R --> D["APEX dashboard data"]
```

## P4 Evidence for the problem slide

- **2026:** 16.18% of samples contained non-recommended pesticides in local crops ([allAfrica, French](https://fr.allafrica.com/stories/202601190341.html)); a consumer association calls for stricter controls ([allAfrica, French](https://fr.allafrica.com/stories/202601270433.html)).
- **Government:** the Pesticides Regulatory Office publishes residue test reports ([May 2022 report](https://agriculture.govmu.org/Documents/Report/Pesticide%20Residue/Pesticide%20Residue%20Year%202022/Pesticide%20residues%20May%2022.pdf)).
- **2016:** about 1 in 5 samples above safe limits ([allAfrica](https://allafrica.com/stories/202003100938.html)).
- **Study:** 36.2% of 126 market samples had detectable pesticides; 2.3% exceeded limits ([Journal of Food Protection](https://www.sciencedirect.com/science/article/pii/S0362028X22093280)).
Quote the newest figures and say exactly what each measures (detected vs above the limit).

### P4.1 Reported cases in Mauritius (strongest evidence for the pitch)

**Official testing:** the Ministry's Pesticides Regulatory Office (PRO) tests produce every week and publishes monthly reports from 2016 to 2026 ([report index](https://agriculture.govmu.org/Pages/Reports/Report%20of%20Pesticide%20Residue/Pesticide-Residue-Report.aspx)). Each report lists **crop, village, pesticide found, amount, legal limit**, and marks pesticides "NR" (not recommended for that crop).

Example, October 2025 report (read): 29 samples, 1 above the limit, 4 with not-recommended pesticides ([PDF](https://agriculture.govmu.org/Documents/Report/Pesticide%20Residue/Pesticide%20Residue%20Year%202025/Website%20%20REPORT%20PRA%20results%20OCT%202025.pdf))
- Lettuce, Alma: difenoconazole and tebuconazole, both not recommended on lettuce
- Green onions, Terre Rouge: thiamethoxam (NR), which is **on the DCCB phase-out list**
- Bell pepper, Montagne Longue: thiamethoxam (NR)
- Imported lemon: difenoconazole 0.640 mg/kg, above the 0.6 limit

June 2026 report, as covered in the press (the [report itself](https://agriculture.govmu.org/Documents/Report/Pesticide%20Residue/Pesticide%20Residue%20Year%202026/Pestiside%20Residue%20Analysis%20for%20June%202026%20.pdf), read 29 Nov 2026 by an AI, shows the same figures and findings):
- 44 samples: **6 above the limit, 20 with not-recommended pesticides, only 15 with no residue** ([L'Express via allAfrica](https://fr.allafrica.com/stories/202610210638.html))
- Chlorothalonil at **317.5 times the limit** in a Triolet sample ([Top FM, 25 Oct 2026](https://www.topfm.mu/actualites/pesticides-un-taux-de-chlorothalonil-3175-fois-superieur-la-limite-detecte-dans-un-legume)). Top FM says anguive (aubergine), L'Express says chilli. **The PRO report says chilli** (Triolet, 3.175 mg/kg against 0.01).
- **Acetamiprid above the limit in chillies** (St-André, Calodyne). Acetamiprid is in the 2019 FAREI guide **and** on the DCCB phase-out list, which is exactly the gap the app closes.
- Chlorfenapyr (also on the phase-out list) found in tomato and bell pepper.

National results for Jan-Oct 2025, published Jan 2026 ([L'Express via allAfrica](https://fr.allafrica.com/stories/202601190341.html), [consumer association ACIM](https://fr.allafrica.com/stories/202601270433.html)):
| Result | Share of 787 samples |
|---|---|
| No detectable residue | 65.39% |
| Residue within the legal limit | 13.62% |
| Above the legal limit | 5.45% |
| Pesticide not recommended for that crop | 16.18% |
ACIM points out that 787 samples is small next to about 150,000 tonnes of vegetables a year, and that results come out months after the produce is sold.

**Eco-Sud post** (Mauritian environmental NGO, [Facebook](https://www.facebook.com/ecosud.mu/posts/pesticides-%C3%A0-maurice-des-r%C3%A9sultats-officiels-qui-doivent-nous-alerter-que-retrou/1423066190002325/); text and images supplied by the user; the images are not kept in this repo). Based on the PRO's May and June 2026 reports:
| Month | Samples | Above the limit | Not recommended |
|---|---|---|---|
| May 2026 | 34 | 1 | 14 |
| June 2026 | 44 | 6 | 20 |
| **Total** | **78** | **7** | **34 (about 44%)** |
- These totals match what the Health Minister told Parliament (7 of 78, 34 not recommended), so two independent sources agree.
- The totals also match the PRO's [May](https://agriculture.govmu.org/Documents/Report/Pesticide%20Residue/Pesticide%20Residue%20Year%202026/Pestisice_residue_May%202026_updated_08_09_2026.pdf) and [June](https://agriculture.govmu.org/Documents/Report/Pesticide%20Residue/Pesticide%20Residue%20Year%202026/Pestiside%20Residue%20Analysis%20for%20June%202026%20.pdf) reports, read 29 Nov 2026 by an AI; a person has checked only the results above the limit. Both are typed into [data/](../../data/README.md#residue-results).
- **Chilli, Triolet (June):** chlorothalonil 3.175 mg/kg against a limit of 0.01, over 300 times the limit.
- **Brèdes Tom Pouce, Gros Cailloux (May):** cyromazine 0.210 mg/kg against 0.01, 21 times the limit.
- **Trend (Eco-Sud's own analysis, May-June only):** not-recommended residues went from about 11% (2024) to 17% (2025) to 44% (2026). Eco-Sud warns that sampling varies between years, so present it as a warning sign, not a proven trend.
- Eco-Sud asks whether the controls have improved farming practices, and what is being done to help farmers reduce pesticide use. **Our app answers that question directly.**
- The second image ("Cerveau, hormones, cancer") is an AI-made illustration, so don't use it as evidence.

**Key insight for the pitch:** most problems found are **not banned products**. They are pesticides **used on the wrong crop** or **at too high a dose**. Cyromazine, for example, is recommended by FAREI for leaf miner on tomato, but was found above the limit on brèdes. That's exactly what a crop-specific recommendation and dose calculator prevents.

**Research on farmer practices:** "Les pratiques phytosanitaires des producteurs de légumes de l'île Maurice : impacts et perspectives de changement" (Cahiers Agricultures, 2017; [abstract](https://www.cahiersagricultures.fr/articles/cagri/abs/2017/05/cagri170039/cagri170039.html)). This peer-reviewed study of how Mauritian vegetable farmers use pesticides is worth reading for the problem slide (not yet read).

Totals and government response:
- **5,572 samples** tested since 2018; 7 of 78 above the limit in May-June 2026, 34 with not-recommended residues; 32 improvement notices issued ([Health Minister Anil Bachoo in Parliament, L'Express, 29 Oct 2026](https://fr.allafrica.com/stories/202610290502.html))
- Jan-Oct 2025: **21.63% of 787 samples** non-compliant ([L'Express, 22 Oct 2026](https://fr.allafrica.com/stories/202610220656.html))
- **Exceeding the limit brings no penalty yet**, because the regulations are still pending ([same article](https://fr.allafrica.com/stories/202610220656.html)).
- **The Ministry of Health asked the WHO on 9 Oct 2026 to study a possible link between pesticide exposure and cancer.** No causal link is established in Mauritius yet. Training for about 780 pesticide users is planned from Nov 2026 to Dec 2027 ([L'Express, 28 Oct 2026](https://fr.allafrica.com/stories/202610280679.html)).

**Banned products:** no confirmed case of a banned substance was found. A planter says banned products are smuggled in "en catimini" (secretly) ([L'Express](https://fr.allafrica.com/stories/202610280679.html)), and a former agriculture minister said "if banned products are still on the market, there is a gap somewhere" (same article). A news site summarising a January 2026 report says some samples contained "substances interdites", but the page couldn't be opened to check. "Not recommended" doesn't mean banned, so say "not recommended for that crop" unless a substance is on the banned list.

**Radio:** the user remembers a radio discussion of a report. The closest match is **Top FM** (a radio station) on 25 Oct 2026, covering the June 2026 PRO report and quoting Dr Vasant Bunwaree, Dr Preeaduth Sookar (Deputy Director of Agricultural Services) and former health minister Jugdish Goburdhun. The broadcast itself wasn't found online, so ask the team whether it matches.

**Lead to follow:** at the World Food Day launch (Nov 2026) the Ministry presented an **online booklet of recommended active substances and residue limits for 65 fruits and vegetables** ([L'Express, 6 Nov 2026](https://fr.allafrica.com/stories/202611060628.html)). It wasn't found online. If the team finds it on agriculture.govmu.org, it becomes the main "recommended" list, ahead of the 2019 guide.

### P4.2 What we can and can't claim about health and water

| Claim | Evidence | How to say it |
|---|---|---|
| Some pesticides can cause cancer | **Supported internationally.** WHO's cancer agency classifies **lindane as carcinogenic to humans** (Group 1; 60% higher risk of non-Hodgkin lymphoma in exposed farm workers in US and Canadian studies), **DDT as probably carcinogenic** (2A) and **2,4-D as possibly carcinogenic** (2B) ([IARC press release, 2015](https://www.iarc.who.int/wp-content/uploads/2018/07/pr236_E.pdf)). **Glyphosate, malathion and diazinon** are also probably carcinogenic (2A) ([IARC Volume 112](https://www.iarc.who.int/wp-content/uploads/2018/07/MonographVolume112.pdf)). Risk depends on how much exposure, so a hazard is not the same as a proven local effect. | "International research links some pesticides to cancer, especially with heavy exposure such as farm workers" |
| Mauritius uses a lot of pesticide | About **9.8 kg per hectare of cropland** ([Worldometers, from FAO data](https://www.worldometers.info/food-agriculture/mauritius-food-agriculture)), versus a world average of **2.40 kg/ha** in 2023 ([FAO](https://www.fao.org/statistics/highlights-archive/highlights-detail/pesticides-use-and-trade-1990-2023/en)). Check the Mauritius year and value on [Our World in Data](https://ourworldindata.org/grapher/pesticide-use-per-hectare-of-cropland). | "About four times the world average per hectare" (after checking) |
| Pesticides cause the **rise in cancer in Mauritius** | **Not proven.** No Mauritian study links the two. The registry's 1991-2015 trend study links the most common cancers mainly to "westernised" lifestyle ([PubMed](https://pubmed.ncbi.nlm.nih.gov/31590038/)). | Don't claim it. Judges may ask. |
| Pesticide use is a health concern | The national cancer control plan says pesticide use "needs to be better monitored and controlled" ([Ministry of Health, 2010](https://health.govmu.org/health/wp-content/uploads/2023/03/National-Cancer-Control-Programme-and-Action-Plan-2010-2014.pdf)); residue findings above | "Unsafe use and residues are a recognised public health concern" |
| Farm runoff reaches lagoons | A national report says rivers carry runoff from farmland into the lagoon after heavy rain, and that lagoon pollution isn't systematically monitored ([GEF national report](https://nairobiconvention.org/clearinghouse/sites/default/files/Mauritius%20National%20Report%20-%20Phase%201-Integrated%20Problem%20Analysis.pdf)) | "Runoff is a risk, and there is little monitoring. Our dashboard data could help" |
| Pesticides harm fish | Pesticide labels carry a "dangerous to fish, don't pour in rivers" pictogram (FAREI p.40) | "Many products are toxic to aquatic life" |

**About the University of Mauritius student blog** ([link](https://comstudies.wordpress.com/2023/03/15/pesticides-another-cause-of-cancer-in-mauritius/)): it's a course blog. Its "several studies" claim names no study, so cite IARC instead. Its useful leads, all to check before quoting:
- 136 hospitalisations for pesticide poisoning in 2017 (its cited source is dated 2014, which doesn't match)
- Pesticide use per cropland up 22.3% from 2018 to 2021, and imports of 2,590 to 2,700 tonnes from 2019 to 2020 ([Statistics Mauritius](https://statsmauritius.govmu.org/Documents/Statistics/ESI/2021/EI1601/Env_Stats_Yr20_%20280721.pdf))
- A National Audit Office report on pesticide use in agriculture (2022). The [linked file](https://nao.govmu.org/Documents/Reports/2022/PerformanceReportsJune2022/Use%20of%20Pesticide%20in%20Agriculture%20Report.pdf) redirected to the NAO homepage, so look it up on nao.govmu.org. It would be a strong official source.

**Useful link to the app:** lindane and DDT are on Mauritius's banned list, and the app's product check blocks them. 2,4-D (2B) is still sold locally (MCAF shop).
