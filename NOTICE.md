# Notice: what is licensed under what

The project's own code and docs are under the **MIT licence** ([LICENSE](LICENSE), [Q-15](docs/decisions/process.md#q-15-project-licence)). This file says which terms apply to the parts that come from others; those parts keep their own terms.

| Part | Terms |
|---|---|
| Treatments, doses and waiting times typed from the **FAREI Guide Agricole 2019** (in `data/`; treatment and crop rows carry the page number) | FAREI's own terms. FAREI says its information is indicative (p.vii). The PDF and its photos are **never committed**; we link to them. Credit: "Source: FAREI Guide Agricole 2019. Check with FAREI before use." |
| Banned list (DCC Act 2004) and DCCB phase-out list, from the UCT SAPReF resources page | Public lists; their source pages are cited in [sources.md](docs/research/sources.md) (P8) |
| Pesticide residue results (`data/residue_samples.csv`, `data/residue_detections.csv`) | The Ministry's Pesticides Regulatory Office monthly reports, extracted from the PDFs by a script; the report link is on each sample row |
| Tomato symptom sentences in `data/symptoms.csv` | Our own words, written from university, government and Pacific island fact sheets; the source page is linked on each row. Those pages keep their own terms (not checked) |
| Oracle's `all_MiniLM_L12_v2` text model (not stored here; downloaded into the database by `db/04_embeddings.sql`) | Its own licence (not checked) |
| Training photos (not committed; downloaded by `ml/get_test_photos.py` and `ml/train.py`) | PlantDoc (Singh et al. 2020, CC BY 4.0); Mendeley `wzc6r6w5w5` (Biswas, Hossain, Hasan, CC BY 4.0, its description also says non-commercial); Mendeley `sjmgzhwrxv` (Ayawli et al., CC BY 4.0). Details in [ml/README.md](ml/README.md) |
| Farmer confirmation example photos (not committed; loaded at runtime from Wikimedia Commons by `frontend/src/example-images.ts`) | [Early blight](https://commons.wikimedia.org/wiki/File:Early_blight_on_tomato_leaves_(7871930010).jpg), [late blight](https://commons.wikimedia.org/wiki/File:Late_blight_on_tomato_leaf_(7871756748).jpg) and [healthy tomato leaves](https://commons.wikimedia.org/wiki/File:Healthy_tomato_leaves_(7871755330).jpg): Dwight Sipler, CC BY 2.0; [tomato mosaic virus](https://commons.wikimedia.org/wiki/File:Leaf_with_ToMV.jpg): RosieScienceGal, CC BY-SA 4.0; [whitefly](https://commons.wikimedia.org/wiki/File:Whitefly.jpg): Sabamohammad, CC BY 4.0. Each credit and source link is also shown beside the image in the app. |
| The trained model in `ml/models/` | Our own training on the photos above; their attribution terms apply |
| The 18 agent definitions in `.claude/agents/` imported from VoltAgent (the files whose project note names it) | MIT, as imported from [VoltAgent/awesome-claude-code-subagents](https://github.com/VoltAgent/awesome-claude-code-subagents) at commit `ed74d11`. Licence text: [.claude/THIRD_PARTY_LICENSES/voltagent-awesome-claude-code-subagents.txt](.claude/THIRD_PARTY_LICENSES/voltagent-awesome-claude-code-subagents.txt) |
| The repo structure, docs layout and skill design | Modelled on [0ffrian/SphereX](https://github.com/0ffrian/SphereX) (BSD-3-Clause code, CC-BY-4.0 docs). Our skills and agents are rewritten for this project, not copied |
| Oracle MCP servers (`oci-cloud`, `oci-api`), run with `uvx` and not stored here | Their own licence, from [oracle/mcp](https://github.com/oracle/mcp) |

When you add data, a dataset or an imported file, add its row here (related files map in [docs/README.md](docs/README.md#related-files)).
