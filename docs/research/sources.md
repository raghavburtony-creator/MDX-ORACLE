# Sources

> **Part of:** [Research](README.md) · **Sections:** P8–P8.2 · **Read with:** [evidence.md](evidence.md) (P4), [../../NOTICE.md](../../NOTICE.md)

**At a glance**

- **What it is:** Every source we rely on, what is still to do, and what stays out of GitHub (P8).
- **In plain words:** Each claim in the docs and slides traces back to a source here; copyrighted material is never committed.
- **Related files:** [evidence.md (P4)](evidence.md) · [NOTICE.md](../../NOTICE.md) · [risks.md (A18.1)](../architecture/risks.md)

```mermaid
flowchart LR
  C["A claim"] --> S["Source in P8"]
  S --> N["Terms in NOTICE.md"]
  S -.->|not checked| V["[verify] in A18.1"]
```

## P8 Sources

Checked on 2 Dec 2026. "Read" means we opened the document and saw its contents; "Found" means it appeared in searches but we haven't checked it in detail.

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

**Symptom descriptions and text model**
- Tomato symptom sentences (29 Nov; read by the team's AI assistant, for some pages only as quotes from a page-reading tool; not yet checked by a person): university, government and Pacific island fact sheets (Wisconsin, Cornell, UC IPM, UConn, Florida IFAS, Pacific Pests, Pathogens & Weeds, EPPO), one link per sentence in [data/symptoms.csv](../../data/symptoms.csv)
- Oracle's page linking the `all_MiniLM_L12_v2` model for the database (Read through a page-reading tool; it links a `.zip`. Our script downloads a `.onnx` file from another Oracle storage link, which appears in Oracle's public GitHub code, e.g. `apps/oracle-rag/seed.py` in https://github.com/oracle-devrel/oracle-ai-developer-hub): https://docs.oracle.com/en/database/oracle/oracle-database/26/vecse/import-pretrained-models-onnx-format-vector-generation-database.html

**Satellite rainfall context (Issue #171)**
- NASA/GSFC, GPM IMERG Early Precipitation L3 1 day 0.1 degree V07 (GPM_3IMERGDE), DOI 10.5067/GPM/IMERGDE/DAY/07. The Early daily product is a satellite-derived daily mean precipitation rate in mm/day, on a global 0.1° grid; the dataset documentation describes approximately four-hour latency. Read the dataset description and caveats: https://catalog.data.gov/dataset/gpm-imerg-early-precipitation-l3-1-day-0-1-degree-x-0-1-degree-v07-gpm_3imergde
- NASA GPM data usage policy and citation instructions (data are freely available; source acknowledgement is requested): https://gpm.nasa.gov/data/policy
- NASA IMERG product information and latency explanation: https://gpm.nasa.gov/data/imerg
- NASA Giovanni in the Cloud time-series service, used with a server-side Earthdata bearer token: https://api.giovanni.earthdata.nasa.gov/timeseries
- NASA GES DISC tutorials (Giovanni Time Series API example): https://github.com/nasa/gesdisc-tutorials
- The service is queried at the already configured deployment reference coordinate. One point is one regional grid estimate, not a locality average or field measurement. Coastal and local microclimate limitations remain; no causal or crop-treatment conclusion is drawn. SMAP is not integrated.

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
- Pesticides Regulatory Office residue report, Oct 2025 (Read by the team's AI assistant on 29 Nov 2026; a person checked only the results above the limit): https://agriculture.govmu.org/Documents/Report/Pesticide%20Residue/Pesticide%20Residue%20Year%202025/Website%20%20REPORT%20PRA%20results%20OCT%202025.pdf
- Pesticides Regulatory Office residue report, May 2026 (Read by the team's AI assistant on 29 Nov 2026; a person checked only the results above the limit): https://agriculture.govmu.org/Documents/Report/Pesticide%20Residue/Pesticide%20Residue%20Year%202026/Pestisice_residue_May%202026_updated_08_09_2026.pdf
- Pesticides Regulatory Office residue report, June 2026 (Read by the team's AI assistant on 29 Nov 2026; a person checked only the results above the limit): https://agriculture.govmu.org/Documents/Report/Pesticide%20Residue/Pesticide%20Residue%20Year%202026/Pestiside%20Residue%20Analysis%20for%20June%202026%20.pdf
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

### P8.1 Not yet done (team tasks)

- Read the chapters of the chosen crops (e.g. cabbage p.165, onion p.321, chilli p.364, potato p.392) and type their tables.
- Compare our symptom sentences with the common diseases photo pages (p.462-473). Those pages have only captions, so the sentences come from the fact sheets above.
- Confirm the emergency numbers.
- Find the 2022 National Audit Office pesticide report on nao.govmu.org.
- Check the Mauritius pesticide-per-hectare figure and year on Our World in Data.
- Look for the Ministry's Nov 2026 booklet of recommended substances on agriculture.govmu.org.

### P8.2 Keep out of GitHub

- All passwords, keys and the `.env` file.
- A picture of the submission guidelines slide (it's marked "Confidential – Oracle Internal"). Listing its requirements, as this plan does, is fine.
- FAREI's photos and full guide PDF. Link to them instead.
