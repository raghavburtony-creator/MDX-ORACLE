# Crop and pesticide app: technology and guideline check

## Context
Our app lets Mauritian farmers photograph a crop problem and get FAREI's recommended treatment with the exact amount to mix, while blocking banned and phased-out pesticides. This plan sets the technology, checks it against every hackathon guideline, and gathers the agriculture background and sources. Pitch: **4 December 2026**. Team of 5. Written 26 Nov 2026.

> **What we build is fixed in [ARCHITECTURE.md, "What we are building"](ARCHITECTURE.md#what-we-are-building) (agreed 28 Nov).** Ideas below that aren't on that list are research or next steps, not features.
>
> **Updated 28 Nov 2026:** this is the research file. The official app flow and design are in [ARCHITECTURE.md](ARCHITECTURE.md); tasks are in [TASKS.md](TASKS.md). Where this file differs, ARCHITECTURE.md wins.

## Technology

| Part | Technology | Status |
|---|---|---|
| Database | **Oracle Autonomous AI Database** (26ai), UK South London | Required |
| Hosting | **OCI Compute VM**, Ubuntu | Required (app must be on OCI) |
| Dashboard | **Oracle APEX** on the same database | Required (on your guideline slide) |
| Smart matching | **AI Vector Search** | Our main Oracle feature |
| Dose calculation | **PL/SQL** | Planned |
| Photo diagnosis | Our own MobileNetV3 model, run with ONNX on the OCI VM | Trained 28 Nov |
| Photo storage | **OCI Object Storage** | Only if time allows |
| Backend | Python, FastAPI, `python-oracledb` | Expected |
| Frontend | Mobile-friendly TypeScript | Expected |
| HTTPS | Caddy | Planned |
| Code | VS Code, Claude Code, GitHub | Required: GitHub link |
| Select AI | Plain-English questions for officers | Only if time allows |

```
Farmer phone -> Web app on OCI VM -> Object Storage (photo, only if time allows)
                                  -> Photo AI on the VM (diagnosis)
                                  -> Autonomous AI Database (match, dose, save scan)
Officer      -> APEX dashboard    -> Autonomous AI Database
```

**Changes from the old architecture picture**
- Spatial is removed. The app asks the farmer if water is within 16 m.
- APEX is added.
- No farmer chatbot. Select AI is optional and for officers only.
- Data source confirmed: FAREI's Guide Agricole 2019 (see below).

**Rule:** AI identifies the problem. Doses come only from verified data in the database.

## Agriculture basics for the team

Everything here comes from the **FAREI Guide Agricole 2019 PDF** unless marked otherwise. Page numbers are the printed ones; in the PDF file, add 7 (e.g. printed p.27 is PDF page 34).

### Key terms
| Term (French in guide) | Meaning |
|---|---|
| Matière active (active ingredient) | The chemical that does the work, e.g. Mancozeb. Banned lists use these names. |
| Nom commercial (trade name) | Brand on the bottle, e.g. "Dithane M45" contains Mancozeb. One ingredient, many brands (p.28). |
| Formulation | Code after the name: EC, SC, WP, WG, WDG, SP, CS = liquid or powder type. Liquids are dosed in mL, powders in g. |
| Dosage par litre d'eau | Amount of product per litre of water. This is FAREI's main dose unit. |
| Bouillie | The spray mix (water + product). |
| Délai avant récolte (pre-harvest interval) | Days to wait after spraying before harvesting. |
| Délai de ré-entrée (re-entry interval) | Hours before people can safely enter the field. |
| Intervalle d'application | Minimum days between two sprays (diseases). |
| Groupe (chemical family) | Products in the same family work the same way. Rotating families prevents resistance (p.446-450). |
| Produit biologique | Natural or biological product, e.g. neem, Bt. Marked * if certified organic. |
| Lutte intégrée (integrated pest management) | Use cultural, biological and physical methods first; chemicals as last resort (p.14). |
| LMR (maximum residue limit) | Legal maximum pesticide left on food, set under the Use of Pesticides Act 2018. |

### Types of pesticide (p.27)
Insecticide (insects), acaricide (mites), fungicide (fungi), herbicide (weeds), nematicide (soil worms), rodenticide (rats), molluscicide (snails).

### What a crop chapter contains (tomato, p.425-437)
- **Risk periods:** which pests and diseases appear at which month after planting. (The app does not ask the crop's age; see ARCHITECTURE.md.)
- **Biological products table:** pest, product, ingredient, dose per litre, re-entry hours, pre-harvest days.
- **Chemical products table:** same columns. Diseases also have the spray interval.
- **Problems with no spray cure:** viruses (ToMV, TYLCV: remove plants, control whitefly), bacterial wilt (crop rotation, clean water), blossom end rot (a water and calcium problem, not a disease) (p.436-437).

Example rows (tomato):
| Problem | Type | Ingredient | Dose/L | Re-entry | Pre-harvest |
|---|---|---|---|---|---|
| Fruit caterpillar | Biological | Bacillus thuringiensis (Dipel) | 2.0 g | 4 h | 1 day |
| Fruit caterpillar | Chemical | Indoxacarbe 30 WG | 0.25 g | 24 h | 3 days |
| Whitefly | Chemical | Flonicamide 50 WG | 0.2 g | 12 h | 2 days |
| Early blight | Chemical | Azoxystrobine 250 SC | 1.0 mL | 24 h | 3 days |

### Rules from FAREI the app must follow
1. **No preventive spraying against insects or mites.** Treat only when pests are present (p.32, p.428). Some diseases may be treated preventively in risk periods (e.g. late blight schedule, p.435).
2. **Pesticides are a last resort** (p.32). Show non-chemical advice first.
3. **Exact dose only:** too low doesn't work and builds resistance; too high burns the crop and leaves residues (p.29, p.34).
4. **Don't repeat the same product or the same family** in consecutive treatments (p.33, p.428). Next step, not in the prototype: record the last spray and suggest a different family.
5. **Weather:** don't spray in wind, rain or heat; spray early morning or late afternoon (p.30, p.32-33). Sulphur: not above 28 °C (p.433).
6. **Protective gear:** raincoat, gloves, boots, goggles, mask (p.29-30).
7. **Mixing:** fill the sprayer half with water, add the product, then top up. Don't mix with fertilisers. Never prepare more than needed (p.29).
8. **After spraying:** wash equipment away from rivers; rinse containers 3 times, spray the rinse water on wild vegetation, pierce containers, never reuse them. Store pesticides outside the home, locked (p.30-31). **Rinse water differs:** the Ministry's Code of Practice (below) says to put it in the sprayer. The app follows the Ministry's code, which is newer.
9. **Harvest and entry:** respect pre-harvest and re-entry times, put up warning signs, warn neighbours (p.33).

### Official Pesticides Code of Practice (Ministry rules, read in full)
Issued by the **Pesticides Regulatory Office, Ministry of Agro Industry and Food Security** ([PDF](https://agriculture.govmu.org/Documents/Report/Pesticides%20Code%20of%20Practice%20(1).pdf), 25 pages, undated, written after the Use of Pesticides Act came into force in Sept 2018). It mostly agrees with FAREI (rinse water differs, see rule 8 above) and adds these points:

| Rule (section) | What the app does |
|---|---|
| Use pesticides only when needed and no other control works; non-chemical methods first (3.1-3.3) | Shows non-chemical advice first |
| Use only approved pesticides and follow the label (4.11) | Legal filter; "label overrides the app" note |
| Residues above the legal limit break the Food Act and the Use of Pesticides Act (1.8) | Pitch: correct dose and waiting time keep farmers legal |
| Professional users must by law be trained; contact FAREI for training (2.1-2.2) | Link to FAREI training on the safety screen |
| **Keep an untreated buffer zone** next to waterways, ponds, wetlands and ditches (4.12, 4.15, 4.16). **No distance in metres is given.** | Water warning says "leave an unsprayed strip next to the water"; no invented distance |
| Don't mix, fill or load near waterways, ditches, drains or boreholes (4.2, 4.16) | Part of the water warning |
| Don't spray when the weather will carry spray away (4.8) | Covered by FAREI's safety steps on the result; no separate weather reminder |
| Rinse containers 3 times, each with 10-20% of the container volume, and pour the rinse water into the sprayer (4.3, 5.4) | After-spraying checklist |
| Put rinsed containers in the Ministry's **pesticide cages** in each locality (5.4) | After-spraying checklist |
| Mixing two products: add in this order: water-soluble bags, granules (WG), powders (WP), suspensions (SC), emulsions (EC), then adjuvants (4.4) | Shown only if two products are mixed |
| Bees: tell beekeepers, take care when crops flower, spray in the evening (4.9, 4.12) | Not in the prototype |
| Extra care near homes, schools, hospitals and organic farms; warn neighbours and put up a notice (3.11, 4.11) | Reminder on every result |
| **Keep a record of every treatment:** date and time, pesticide, notices given, how well it worked (6.2) | Next step, not in the prototype: a spray diary |
| Keep emergency numbers displayed (3.7); see a doctor after exposure (3.5, 4.10) | Emergency numbers on the safety screen |
| Laws listed: Food Act 1998, Environment Protection Act 2002, Dangerous Chemicals Control Act 2004, Occupational Health and Safety Act 2015, Use of Pesticides Act 2018 (1.7) | README and slide 1 |

PRO contact (on the cover): Réduit, tel. 401 2800.

### Products that need cross-checking
The 2019 guide recommends some ingredients that are now on the 2023 DCCB phase-out list, e.g. **acétamipride** (aphids and whitefly on tomato) and **lufénuron** (fruit caterpillar). The app hides these and offers the other FAREI options for the same problem.

### Other things worth knowing
- **Trade names:** p.446-450 maps trade names to ingredients and families (e.g. Karaté Zeon = lambda-cyhalothrin), so "Check my product" can accept brand names too.
- **Pest and disease photos:** p.451-473 show common Mauritian pests and diseases. Use them to write symptom descriptions and as test references, but credit FAREI and don't republish the photos.
- **Language:** the guide is French. The team translates rows when entering data, and keeps the French names so they match bottle labels.
- **MauriGAP:** a Mauritian good-farming certification mentioned in the preface. Worth one line in the pitch.
- **Disclaimer:** FAREI says its information is indicative (p.vii). Show a similar note in the app.

### Evidence for the problem slide
- **2026:** 16.18% of samples contained non-recommended pesticides in local crops ([allAfrica, French](https://fr.allafrica.com/stories/202601190341.html)); a consumer association calls for stricter controls ([allAfrica, French](https://fr.allafrica.com/stories/202601270433.html)).
- **Government:** the Pesticides Regulatory Office publishes residue test reports ([May 2022 report](https://agriculture.govmu.org/Documents/Report/Pesticide%20Residue/Pesticide%20Residue%20Year%202022/Pesticide%20residues%20May%2022.pdf)).
- **2016:** about 1 in 5 samples above safe limits ([allAfrica](https://allafrica.com/stories/202003100938.html)).
- **Study:** 36.2% of 126 market samples had detectable pesticides; 2.3% exceeded limits ([Journal of Food Protection](https://www.sciencedirect.com/science/article/pii/S0362028X22093280)).
Quote the newest figures and say exactly what each measures (detected vs above the limit).

### Reported cases in Mauritius (strongest evidence for the pitch)

**Official testing:** the Ministry's Pesticides Regulatory Office (PRO) tests produce every week and publishes monthly reports from 2016 to 2026 ([report index](https://agriculture.govmu.org/Pages/Reports/Report%20of%20Pesticide%20Residue/Pesticide-Residue-Report.aspx)). Each report lists **crop, village, pesticide found, amount, legal limit**, and marks pesticides "NR" (not recommended for that crop).

Example, October 2025 report (read): 29 samples, 1 above the limit, 4 with not-recommended pesticides ([PDF](https://agriculture.govmu.org/Documents/Report/Pesticide%20Residue/Pesticide%20Residue%20Year%202025/Website%20%20REPORT%20PRA%20results%20OCT%202025.pdf))
- Lettuce, Alma: difenoconazole and tebuconazole, both not recommended on lettuce
- Green onions, Terre Rouge: thiamethoxam (NR), which is **on the DCCB phase-out list**
- Bell pepper, Montagne Longue: thiamethoxam (NR)
- Imported lemon: difenoconazole 0.640 mg/kg, above the 0.6 limit

June 2026 report, as covered in the press:
- 44 samples: **6 above the limit, 20 with not-recommended pesticides, only 15 with no residue** ([L'Express via allAfrica](https://fr.allafrica.com/stories/202610210638.html))
- Chlorothalonil at **317.5 times the limit** in a Triolet sample ([Top FM, 25 Oct 2026](https://www.topfm.mu/actualites/pesticides-un-taux-de-chlorothalonil-3175-fois-superieur-la-limite-detecte-dans-un-legume)). Top FM says anguive (aubergine), L'Express says chilli, so check the PRO report.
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

### What we can and can't claim about health and water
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

### Safety screen
- Emergency: **SAMU 114** or **999** ([UK travel advice](https://gov.uk/foreign-travel-advice/mauritius/health)). No Mauritian poison centre was found. Confirm the numbers before the demo.
- Show gear, mixing and after-spraying steps from FAREI p.29-31 on every result.
- Bees: the guide's preface stresses protecting bees and pollinators, so spraying early morning or late afternoon also helps them.
- The product label always overrides the app (FAREI p.446).

### Common problems by crop (for choosing the 3-5 demo crops)
- **Tomato:** most data in the guide; leaf miner, whitefly, fruit caterpillar, early and late blight, bacterial wilt, fruit fly ([FAREI annual report 2024-25](https://farei.mu/farei2021/wp-content/uploads/2026/06/AR_2024-2025_Final_Web.pdf)).
- **Cabbage:** diamondback moth (a major pest), leaf caterpillar, black rot.
- **Chilli, potato, onion:** check their chapters (p.364, p.392, p.321).

## What the app recommends, and how

The app doesn't invent advice. It finds **FAREI's official recommendation** for the crop and problem, then filters it.

**In scope:** insects (insecticides) and plant diseases (fungicides), since both show in photos of leaves and fruit. **Out of scope:** weeds (herbicides). **Prevention:** show FAREI's non-chemical tips (remove infected leaves, crop rotation), never "spray healthy plants".

**How a treatment is chosen**
1. **Crop and problem** from the photo, confirmed by the farmer (e.g. tomato, early blight).
2. **FAREI treatments** for that exact crop and problem.
3. **Legal filter:** remove banned and phased-out products, and flag restricted ones.
4. **Water nearby** (yes or not sure): organic option first.
5. **Harvest date:** the farmer says when they will harvest. Drop products whose pre-harvest wait is longer.
6. **Dose** for the farmer's sprayer, with spray interval and safety gear.
7. If nothing passes: "No safe option in our data. Contact FAREI."

**Extra checks from FAREI's rules** (see Agriculture basics)
- Insects or mites: recommend only if the pest is actually present, never as prevention.
- No spray cure (virus, bacterial wilt, blossom end rot): show the FAREI advice instead of a product.
- Next step, not in the prototype: if the farmer used a product from the same family last time, suggest a different family.

**Expert check:** no agriculture expert is available, so FAREI's guide is the expert source. A second teammate checks every data row against its PDF page.

## Dosage data and calculation

**Sources found**
| Source | What it gives |
|---|---|
| [Guide Agricole 2019 PDF](https://farei.mu/farei2021/wp-content/uploads/2024/08/Guide_Agricole_2019.pdf) | **Main source.** 47 vegetable crops in French. Per pest or disease: active ingredient, **dose per litre of water**, re-entry interval (hours), **pre-harvest interval (days)**, organic options. Trade-name list on p.446-450. |
| [FAREI Guide Agricole 2019, web version](https://farei.mu/apmis/guide/index.html) | Same guide online, but some pest tables have copy errors (see below). Don't use it for data. |
| [Dangerous Chemicals Control Act 2004](https://faolex.fao.org/docs/pdf/mat62529.pdf) and [banned list up to 2015](https://health.uct.ac.za/sites/default/files/media/documents/mauritius_-_banned_pesticides_in_mauritius_as_per_the_dangerous_chemicals_control_act_2004_2015__0.pdf) | Banned and controlled chemicals, for the warning |

**Examples:** see the tomato table in Agriculture basics (taken from the PDF).

**Problems found**
- On the tomato, chilli, potato and cabbage web pages, the pest tables are identical and mention groundnut diseases. They look copied by mistake. **Take every row from the PDF**, checking it page by page.
- The guide is from 2019, so some products may since have been banned or deregistered. Cross-check each one against the banned list.
- No official public list of all registered products was found (a Ministry booklet of recommended substances may exist, see Lead to follow). The demo will state: "Source: FAREI Guide Agricole 2019. Check with FAREI before use."
- FAREI says the information is indicative. Credit FAREI on screen and in the README.

**How the dose calculation works**

*The prototype shows the amount per tank only. Whole-field totals are a next step; see [CALCULATION.md](CALCULATION.md).*

The FAREI guide gives the dose **per litre of water**. Farmers mix in a sprayer tank, so the app works per tank.

| Input | From |
|---|---|
| Crop and problem | Photo diagnosis, confirmed by the farmer |
| Dose per litre, spray interval, pre-harvest days, re-entry hours | `treatments` table, typed from the FAREI PDF with page number |
| Sprayer tank size | Farmer picks (e.g. 16 L backpack sprayer) |
| Field size (next step, not in the prototype) | Farmer enters in arpents, perches or m² |

Calculations, in one PL/SQL function:
1. **Amount per tank** = dose per litre × tank litres. Example: Azoxystrobine 250 SC for early blight on tomato, 1.0 mL/L × 16 L = **16 mL per tank** (FAREI p.436).
2. **Area conversion** (FAREI table, p.viii): 1 arpent = 4,220.87 m², 1 perche = 42.2087 m², 1 hectare = 2.3693 arpents.
3. **Water volume per area** comes from **calibrating the sprayer** (FAREI p.34-39), because it depends on the person and the sprayer. A calibration helper is a next step, not in the prototype:
   - Field crops (cabbage, onion, carrot): spray plain water on a 25 m² patch and enter the litres used. Example: 1.4 L on 25 m² = **560 L per hectare**.
   - Row crops (tomato, potato, beans): spray a measured row, then adjust by canopy width ÷ row spacing. FAREI's potato example: 500 L/ha × 30 cm ÷ 80 cm = **187 L per hectare** (187.5).
4. **Number of tanks** = (litres per hectare × hectares) ÷ tank litres, following FAREI's worked example on p.38-39. If the farmer skips calibration, the app shows only the per-tank amount. **Never guess the water volume.**
5. **Timing:** "Spray again after X days at the earliest", "Do not harvest for Y days" and "Keep people out for Z hours".

The function rounds sensibly, refuses unknown combinations, and every result screen shows the source ("FAREI Guide Agricole 2019, p. N").

Checking it:
- A teammate works out 10 examples by hand from the PDF, and the function must give the same answers.
- Units are stored explicitly (g/L or mL/L), so grams and millilitres are never mixed up.

**How the legal check works**

**Lists found and read** (both published on the [SAPReF resources page](https://health.uct.ac.za/environmental-health-projects/sapref-resources), University of Cape Town)

| List | Contents | Date |
|---|---|---|
| [Banned pesticides in Mauritius, Dangerous Chemicals Control Act 2004](https://health.uct.ac.za/sites/default/files/media/documents/mauritius_-_banned_pesticides_in_mauritius_as_per_the_dangerous_chemicals_control_act_2004_2015__0.pdf) | **73 banned agricultural chemicals**, e.g. DDT, endosulfan, lindane, methamidophos, monocrotophos, phorate, zineb, captafol, carbosulfan | File created 2017 |
| [Agricultural chemicals being phased out by the DCCB](https://health.uct.ac.za/sites/default/files/media/documents/mauritus_hhp_list_of_agricultural_chemicals_being_phased_out_by_the_dccb_0.pdf) | **About 25 chemicals being phased out**, incl. chlorpyrifos, imidacloprid, acetamiprid, thiamethoxam, dimethoate, carbofuran, fipronil, methomyl, profenofos, atrazine | File created Sept 2023 |

The phase-out list has typos and repeats (e.g. "Imadachloprid", "Friponil", methiocarb listed twice), so clean names to their correct spelling when typing them in.

**Other sources**
- **Restricted products:** the farmers' cooperative shop [MCAF](https://mcafcoop.com/product-category/pesticides/) lists about 60 pesticides sold in Mauritius with active ingredients, and marks some as restricted, e.g. [Paraquat 276 SL](https://mcafcoop.com/product/paraquat-276-sl/) needs an MSIRI permit.
- **Recommended uses and doses:** FAREI Guide Agricole 2019.
- **No single official list of all registered products** was found. Registration is handled by the Dangerous Chemicals Control Board, and the Use of Pesticides Act 2018 set up a Pesticides Regulatory Office.
- **New rules:** four regulations under the Use of Pesticides Act, including mixing and application rules and pesticide-user certification, were sent for finalisation in October 2026 and are targeted for December 2026 ([article](https://mauritiusranking.com/four-new-pesticide-regulations-introduced-to-tighten-rules-in-mauritius/)). They are not yet in force, but are useful in the pitch: "our app is ready to follow the new rules".

**Statuses in the app**

| Status | Rule | Shown to farmer |
|---|---|---|
| **Banned** | On the 73-chemical banned list | Red: "Banned in Mauritius. Do not use." |
| **Being phased out** | On the DCCB phase-out list | Orange: "Being phased out. Use this alternative instead." |
| **Restricted** | Needs a permit (e.g. paraquat) | Orange: "Permit needed" |
| **Recommended** | In the FAREI guide and on neither list above | Green, with the dose |
| **Unknown** | Not in our data | Grey: "Not in our data. Ask FAREI." |

**Steps**
1. Type both lists into a `substance_status` table: active ingredient, status, list name, date.
2. Check every FAREI treatment's active ingredient against it. The 2019 guide may recommend chemicals that are now being phased out, such as imidacloprid or chlorpyrifos. Those are not recommended; the app offers a FAREI alternative for the same problem.
3. Add a **"Check my product"** screen: the farmer types the active ingredient from the bottle label and gets the status.
4. The app recommends only green products, and shows the organic option first when water is nearby.
5. Every result shows its source and date.

**Pitch point:** some of the most common insecticides are on the phase-out list, so a 2019-era recommendation can already be out of date. The app combines the dose guide with the newer lists.

**Scope:** this is a prototype, so cover **3 crops**: tomato, chilli and cabbage. These all appear in the Ministry's residue findings. That's about 4-5 problems and 15-20 rows per crop, all checked against the PDF. Start with tomato and add one crop at a time. See "Prototype scope" in ARCHITECTURE.md.

## Team meeting agenda

**Decide first (they block work)**
1. **Photo model:** decided 28 Nov, our own model (see [ml/README.md](ml/README.md)).
2. **Track:** which announced track we enter, and whether the idea is framed to fit it.
3. **Roles:** a name for each of the 5 roles below, plus a second person to check the pesticide data.
4. **Backend language:** Python expected (see ARCHITECTURE.md); confirm with whoever builds it.
5. **Crops:** decided 28 Nov, tomato, chilli and cabbage.

**Decide this week**
6. **App language:** English, French, Kreol or a mix. Many farmers prefer Kreol or French, and the FAREI guide is in French.
7. **Names:** team name and project or app name (needed for the submission form).
8. **Real users:** does anyone know a farmer or extension officer who could give us local photos, try the app or give a short quote for the pitch?
9. **Cloud account:** whose Oracle account holds the resources, who watches the $300 credit, and confirming everything is in UK South London.
10. **Shared passwords:** how to share database and cloud passwords safely (a password manager, not WhatsApp or GitHub).
11. **GitHub workflow:** one repo, branches and pull requests, and who reviews them.
12. **Daily check-in:** a fixed 15-minute time each day.
13. **Feature freeze:** agree that nothing new is added after 2 Dec.
14. **Pitch:** who presents which slide, who demos, who answers the judges, and who records the backup video.

## Photo model options

*Superseded 28 Nov: we trained our own model (see [ml/README.md](ml/README.md)). Kept as background.*

Both options count as Oracle technology. Using Google, OpenAI or Anthropic directly would not, so keep that as an emergency fallback only.

| | A. Ready-made via OCI Generative AI | B. Train our own in OCI Vision |
|---|---|---|
| How | Send photo plus a fixed list of possible problems; model picks one and gives confidence | Train an image classifier on labelled photos for our crops |
| Time | Hours | About 2-3 days of one person (photos, labels, training, retries) |
| Data | Datasets only for testing | 50-100+ labelled photos per problem |
| Pitch line | "Uses OCI Generative AI" | "We trained our own model on Oracle" |
| Risk | Can be confidently wrong, so show confidence and allow "unsure" | May not be accurate enough by 30 Nov |

**Recommendation:** A for the app, with one teammate trying B in parallel. Switch only if B tests more accurate.
**Check before the meeting:** which vision models OCI Generative AI offers in UK South London, and whether OCI Vision custom training is available there.

## Image datasets

Used to train and **test** the photo model, so we can show judges a real accuracy figure. What we used, and the results, are in [ml/README.md](ml/README.md).

| Dataset | What it is | Use | Licence |
|---|---|---|---|
| [PlantDoc](https://github.com/pratikkayal/PlantDoc-Dataset) | About 2,600 **real field** photos, 13 plant species, 17 diseases, incl. tomato, potato, pepper | **Main test set** (closest to farmer photos) | Listed as CC BY 4.0 on [Roboflow](https://universe.roboflow.com/hasintha-hewage/plantdoc-cbl3c); check repo |
| [PlantVillage](https://github.com/spMohanty/PlantVillage-Dataset) | About 54,000 leaf photos, 38 classes, also via [TensorFlow Datasets](https://www.tensorflow.org/datasets/catalog/plant_village) | Quick extra testing only (lab photos on plain backgrounds, too easy) | CC0 |
| [IP102](https://github.com/xpwu95/IP102) | 75,000+ photos of 102 crop **insect pests** | Test pest (not disease) recognition | Free for academic use only |
| **Our own photos** | Photos from farms or markets in Mauritius | Demo and final test, since they match real local conditions | Ours |

**Accuracy test:** pick 10 photos per problem for our chosen crops from PlantDoc and our own photos. Run them through the app, record correct and wrong answers in a table, and put the result in the README and on slide 4. This also shows how often the app should say "not sure, ask an officer".

**Similar projects** (for the "what makes it unique" answer)
- Apps like Plantix and [Agrio](https://apps.apple.com/gb/app/agrio/id1239193220) already diagnose from photos.
- Student projects combine detection with AI advice, e.g. [FarmTalk](https://guruvasanth-sureshkumar.github.io/CSCI5541F24-NLP-Nexus.io) (YOLOv8 + RAG) and a [Hugging Face demo](https://huggingface.co/spaces/Vidhi35/Smart-Pest-Disease-Detection-for-Crops/blob/main/app.py) where an LLM suggests remedies.
- **Our difference:** doses from Mauritius's official FAREI guide, not invented by AI; a banned-product check under Mauritian law; a sprayer-tank calculation; a water warning; and an officer dashboard on Oracle.

**Vector Search:** each row has a short symptom description (e.g. "brown rings on lower tomato leaves"). The farmer's **typed** symptoms are matched against these, and the query only returns rows for the selected crop. (The photo model names the problem itself.)

## Guideline check
Nothing is built yet, so "Planned" means covered by this design, not done.

| Guideline | How we meet it | Status |
|---|---|---|
| Team of 3 to 5 | 5 members | Met |
| Uses Autonomous AI Database | Core of the app | Planned |
| Theme: SDGs for Small Island Developing States | Food security and sustainable agriculture; SDG 2, supported by SDG 12 | Proposed, team to confirm |
| Slides emailed by 3 Dec 23:00 | See TASKS.md | To do |
| Indicators, assumptions, validation | See 5 slides below | Drafted |
| Team name | | **You fill in** |
| University / institution | | **You fill in** |
| Members with roles | Roles below | **Add names** |
| Hackathon track | Check the idea fits it | **You fill in** |
| Project title | | **You choose** |
| Description, max 200 words | Draft below | Drafted |
| 7 min pitch, 3 min questions | Timed rehearsal, shared Q&A | Planned |
| Max 5 slides | Outline below | Planned |
| GitHub repository link | Created; private for now, make public before submitting | Make public later |
| Deployed on OCI | Compute VM | Planned |
| APEX workspace | Officer dashboard | Planned |
| Uses Oracle technology | Table above | Planned |
| Judges can view prototype | Public HTTPS link, APEX demo login, backup video | Planned |
| Problem statement | Pesticides used on the wrong crop or above legal limits; health and water risks | Sources found (see Reported cases) |
| Solution and approach | Photo, diagnosis, verified dose, warnings | Planned |
| Innovation | Local verified data, banned-product check, amount per tank, water warning, officer view | Planned |
| Green economy | Less waste, lower cost, less pollution (expected, not yet proven) | Planned |
| Adoption of Oracle technology | Shown on slide 3 and in the demo | Planned |
| Clear, concise documentation | README: problem, architecture, setup, usage, data sources, limits | To do |

## Roles
1. Database: tables, Vector Search, PL/SQL dose calculation
2. Backend: photo upload, photo AI, database connection
3. Frontend: farmer screens, three taps, warnings
4. Cloud and dashboard: VM, deployment, HTTPS, APEX
5. Data, documentation and pitch: pesticide data and sources, README, slides

*Current roles are in [TASKS.md](TASKS.md).*

## Draft description
> Pesticide misuse can harm farmers, consumers and the waters around Mauritius. Our web app helps farmers treat crop problems more safely. A farmer photographs a diseased leaf or describes a pest. Our AI suggests the likely problem and the farmer confirms it. Oracle Autonomous AI Database matches typed symptoms with AI Vector Search, removes banned and phased-out pesticides, checks the harvest waiting time and calculates how much of FAREI's recommended treatment to mix in each sprayer tank. The app warns about spraying near water. Agricultural officers view Ministry residue test results on an Oracle APEX dashboard. Running on Oracle Cloud Infrastructure, the app aims to reduce unnecessary spraying, save farmers money and protect health and marine life.

Remove any feature from this text that is not working at submission.

## 5 slides (7 minutes)
Structure and timings are from the organisers' email (received 28 Nov). The contents are our proposal.

| Slide | Time | Must include | Our content |
|---|---|---|---|
| 1 Project overview | 0:45 | Title, track, institution, members and roles, SDGs, short description, opening statement | Opening: "In May-June 2026, 34 of 78 samples tested had a pesticide not recommended for that crop." Track: food security and sustainable agriculture. SDG 2, supported by SDG 12 |
| 2 Problem | 1:00 | Problem, users and stakeholders, why it matters for SIDS, evidence | Users: vegetable farmers. Also: FAREI, Pesticides Regulatory Office, consumers. Residue findings (7 of 78 above the legal limit). SIDS: limited land, runoff reaches the sea (find a source or say it's our reasoning) |
| 3 Solution and demo | 1:00 + 2:30 demo | Simple explanation, architecture, Oracle technology and why, prototype link, live demo | Diagram from ARCHITECTURE.md, Oracle table below |
| 4 Innovation and impact | 1:15 | Difference from existing apps, impact, SDG contribution, indicators, assumptions, validation | See below |
| 5 Next steps | 0:30 | Next steps, other SIDS, partners needed, take-home message | Data check with FAREI, farmer pilot, more crops, Kreol and French. Other islands: swap in their official guide and legal lists |

**Demo (2:30), only what works:** tomato leaf photo, confirm, three taps, result with a hidden product (1:15); typed whitefly symptoms, acetamiprid hidden as phased out (0:45); APEX dashboard (0:30).

**Explaining the dose** (use the same words in the pitch)

One line: "FAREI says how much to put in one litre. Our app calculates the amount for the farmer's sprayer, and only recommends sprays that are legal and safe for their harvest date."

"Safe for their harvest date" means FAREI's waiting time before harvest is respected. Don't say a spray is harmless. A spray the app doesn't offer is shown with the reason, e.g. "Needs 7 days before harvest".

Example: tomato early blight, 16 L sprayer (FAREI p.436):
- Azoxystrobine: 1 mL per litre × 16 L = **16 mL**. Keep people out for 24 hours; don't harvest for 3 days.
- Harvest in 3-6 days: azoxystrobine is shown; difénoconazole is hidden (it needs 7 days). The natural options (1-day wait, p.434-435) are also shown.
- Harvest in 1-2 days: both chemical sprays are hidden; only the natural options remain.

| If a judge asks | Answer |
|---|---|
| What about the field size? | Every tank gets the same amount. The farmer sprays until the leaves are wet and refills until the field is done. Counting tanks in advance needs FAREI's water test (p.34-39): our next step |
| What if they don't know how many tanks they need? | They mix one tank at a time; FAREI says never mix more than needed (p.29) |
| One farmer covers more ground with the same tank? | The rule is wet leaves, not dripping (p.35). The water test is how we would measure it, as a next step |
| Another sprayer size, or several people spraying? | Each mixes 1 mL per litre in their own sprayer: 20 L takes 20 mL |

These numbers are for this product only. Every product has its own dose in the database.

**Oracle technology and why not a simpler setup** (such as a small file database and our own code)

| Oracle part | Job | What it adds |
|---|---|---|
| Autonomous AI Database | All data and rules | Managed, one place for the web app and the dashboard |
| AI Vector Search with in-database embedding model | Matches typed symptoms by meaning | No separate vector store or outside AI service |
| PL/SQL | Legal filter and dose | Same rules for every app that uses the database |
| APEX | Officer dashboard | Dashboard on the same data without writing a second app |
| OCI Compute | Hosts app and photo AI | Public link, Always Free |

**Indicators** (targets are proposals; report only measured results)
- Photo AI: right answer in the top 3 for 56 of 69 tomato test photos (measured on a laptop).
- Symptom search: right problem in the top 3 for at least 16 of 20 sentences (target).
- Dose: every hand-worked test case matches FAREI (target).
- Safety: banned and phased-out products never recommended in tests (target).
- After a pilot: time to get an answer; share of residue samples with a non-recommended pesticide (long term).

**Assumptions:** farmers have a phone with internet and can read English; the 2019 guide is still current apart from the legal lists; farmers follow the advice.

**Validation:** automated tests; a second person checks the data against the PDF; then FAREI officers review the data and a small farmer pilot compares the app's advice with an officer's.

## Order of work
| Date | Goal |
|---|---|
| 28-30 Nov | See the current timeline in [TASKS.md](TASKS.md) |
| 1 Dec | APEX dashboard: **real PRO residue results** (crop, village, pesticide, above limit or not recommended) typed from the monthly reports, plus scans from our app (labelled as demo data) |
| 2 Dec | Documentation, slides, stop adding features |
| 3 Dec | Record backup video, rehearse |
| 4 Dec | Pitch |

**Fallbacks:** if photo results for a crop are unreliable, offer typing only. If pesticide data is incomplete, cover only 2 or 3 crops with verified data.

## Sources

Checked on 26 Nov 2026. "Read" means we opened the document and saw its contents; "Found" means it appeared in searches but we haven't checked it in detail.

**Event (files in this folder)**
- info.txt, the event poster (oracle x middlesex hackathon.jpg), the Project submission guidelines slide (shared in chat, kept out of GitHub)

**Pesticide doses and recommendations**
- FAREI Guide Agricole 2019, web version (Read: 4 crop pages, dose tables, pest tables appear copied from groundnut): https://farei.mu/apmis/guide/index.html
- FAREI Guide Agricole 2019, PDF (Read, see pages below; main source to type data from): https://farei.mu/farei2021/wp-content/uploads/2024/08/Guide_Agricole_2019.pdf
- FAREI Annual Report 2021/2022 (Found; tomato blight spray trials): https://farei.mu/farei2021/wp-content/uploads/2024/03/Audited-Annual-Report-2022.pdf

**Banned, phased-out and restricted pesticides**
- Banned pesticides in Mauritius, DCC Act 2004, 73 chemicals (Read): https://health.uct.ac.za/sites/default/files/media/documents/mauritius_-_banned_pesticides_in_mauritius_as_per_the_dangerous_chemicals_control_act_2004_2015__0.pdf
- Agricultural chemicals being phased out by the DCCB (Read): https://health.uct.ac.za/sites/default/files/media/documents/mauritus_hhp_list_of_agricultural_chemicals_being_phased_out_by_the_dccb_0.pdf
- SAPReF resources page, where both lists are published (Read): https://health.uct.ac.za/environmental-health-projects/sapref-resources
- Dangerous Chemicals Control Act 2004, full text (Found): https://faolex.fao.org/docs/pdf/mat62529.pdf
- Mauritius list of prohibited goods (Found): https://www.mauritiustrade.mu/ressources/pdf/list-of-prohibited-goods.pdf
- MCAF cooperative pesticide shop (Read: product list, restricted labels): https://mcafcoop.com/product-category/pesticides/ and https://mcafcoop.com/product/paraquat-276-sl/

**Law and new regulations**
- Pesticides Code of Practice for the Republic of Mauritius, Pesticides Regulatory Office (Read, all 25 pages): https://agriculture.govmu.org/Documents/Report/Pesticides%20Code%20of%20Practice%20(1).pdf
- Use of Pesticides Act 2018 (Found): https://www.macmap.org/OfflineDocument/NTM/MUS-5.pdf
- Use of Pesticides Bill 2018, with residue limits (Found): https://mauritiusassembly.govmu.org/mauritiusassembly/wp-content/uploads/2023/03/bill0618.pdf
- Four new pesticide regulations, Oct 2026 article (Read): https://mauritiusranking.com/four-new-pesticide-regulations-introduced-to-tighten-rules-in-mauritius/
- Mauritius pesticide residues, 2020 news article (Found; possible problem-slide source): https://allafrica.com/stories/202003100938.html

**Image datasets**
- PlantDoc (Found): https://github.com/pratikkayal/PlantDoc-Dataset and Roboflow copy https://universe.roboflow.com/hasintha-hewage/plantdoc-cbl3c
- PlantVillage (Found): https://github.com/spMohanty/PlantVillage-Dataset and https://www.tensorflow.org/datasets/catalog/plant_village
- IP102 insect pests (Found): https://github.com/xpwu95/IP102

**Similar projects**
- FarmTalk (Found): https://guruvasanth-sureshkumar.github.io/CSCI5541F24-NLP-Nexus.io
- Smart Pest Disease Detection, Hugging Face (Found): https://huggingface.co/spaces/Vidhi35/Smart-Pest-Disease-Detection-for-Crops
- Agrio app (Found): https://apps.apple.com/gb/app/agrio/id1239193220

**Green economy definition**
- UN Environment Programme, green economy: https://www.unep.org/regions/asia-and-pacific/regional-initiatives/supporting-resource-efficiency/green-economy (from general knowledge; open and confirm before quoting)

**Agriculture practice and safety (general)**
- FAO/WHO guidelines on personal protection when handling pesticides, 2020 (Found): https://www.who.int/publications/i/item/9789240000223
- Managing pesticide resistance, UC IPM (Found): https://ipm.ucanr.edu/agriculture/floriculture-and-ornamental-nurseries/Managing-Pesticide-Resistance
- Insecticide resistance management, IRAC (Found): https://irac-online.org/?p=65

**Mauritius residue evidence**
- Pesticides Regulatory Office residue report, May 2022 (Found): https://agriculture.govmu.org/Documents/Report/Pesticide%20Residue/Pesticide%20Residue%20Year%202022/Pesticide%20residues%20May%2022.pdf
- 16.18% non-recommended pesticides in local crops, Jan 2026 (Found, French): https://fr.allafrica.com/stories/202601190341.html
- Consumer association calls for stricter controls, Jan 2026 (Found, French): https://fr.allafrica.com/stories/202601270433.html
- Market residue study, Journal of Food Protection (Found): https://www.sciencedirect.com/science/article/pii/S0362028X22093280
- FAREI Annual Report 2024-2025, pest and disease trials (Found): https://farei.mu/farei2021/wp-content/uploads/2026/06/AR_2024-2025_Final_Web.pdf

**FAREI Guide Agricole 2019 PDF, pages read:** cover to p.5 (units, contents), p.27-42 (pesticide guide, environment, crop protection, sprayer calibration, pictograms), p.425-437 (tomato), p.446-455 (trade names, pest photos).

**Health, water and safety**
- Trends in cancer incidence in Mauritius 1991-2015 (Found, abstract): https://pubmed.ncbi.nlm.nih.gov/31590038/
- National Cancer Control Programme 2010-2014 (Found): https://health.govmu.org/health/wp-content/uploads/2023/03/National-Cancer-Control-Programme-and-Action-Plan-2010-2014.pdf
- Mauritius national report, land-based pollution (Found): https://nairobiconvention.org/clearinghouse/sites/default/files/Mauritius%20National%20Report%20-%20Phase%201-Integrated%20Problem%20Analysis.pdf
- Emergency numbers, UK travel advice (Found): https://gov.uk/foreign-travel-advice/mauritius/health

## Not yet done (team tasks)
- Read the chapters of the chosen crops (e.g. cabbage p.165, onion p.321, chilli p.364, potato p.392) and type their tables.
- Read the common diseases photo pages (p.462-473) for symptom descriptions.
- Confirm the emergency numbers.
- Find the 2022 National Audit Office pesticide report on nao.govmu.org.
- Check the Mauritius pesticide-per-hectare figure and year on Our World in Data.
- Look for the Ministry's Nov 2026 booklet of recommended substances on agriculture.govmu.org.
- Type 3-6 months of PRO residue reports into a table for the dashboard.

## Keep out of GitHub
- All passwords, keys and the `.env` file.
- A picture of the submission guidelines slide (it's marked "Confidential – Oracle Internal"). Listing its requirements, as this plan does, is fine.
- FAREI's photos and full guide PDF. Link to them instead.

## Verification
- Open the public link on a phone using mobile data and complete one scan.
- Check the calculated dose by hand against the source document.
- A second team member checks every treatment row against its PDF page.
- Confirm the scan appears on the APEX dashboard.
- Test an unclear photo, a banned product and "water nearby".
- Have someone outside the team follow the README and open the prototype.
- Tick every row of the guideline check before submitting.
