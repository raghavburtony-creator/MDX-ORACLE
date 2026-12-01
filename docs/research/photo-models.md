# Photo model options and image datasets

> **Part of:** [Research](README.md) · **Sections:** P6–P6.1 · **Implements:** [D-09](../decisions/stack.md) · **Read with:** [../../ml/README.md](../../ml/README.md), [../architecture/photo-ai.md](../architecture/photo-ai.md) (A4)

**At a glance**

- **What it is:** Photo model options and image datasets (P6).
- **In plain words:** Background only, superseded on 28 Nov when we trained our own model: the options compared before then, and the image datasets considered. What was actually used is in [ml/README.md](../../ml/README.md).
- **Related files:** [ml/README.md](../../ml/README.md) · [photo-ai.md (A4)](../architecture/photo-ai.md) · [decisions: stack (D-09)](../decisions/stack.md)

```mermaid
flowchart LR
  O["Options compared: ready-made or OCI Vision"] --> S["Superseded: our own model, see ml/README.md"]
  D["P6.1 image datasets considered"] --> T["Training and testing"]
```

## P6 Photo model options

*Superseded 28 Nov: we trained our own model (see [ml/README.md](../../ml/README.md)). Kept as background.*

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

### P6.1 Image datasets

Used to train and **test** the photo model, so we can show judges a real accuracy figure. What we used, and the results, are in [ml/README.md](../../ml/README.md).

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
- **Our difference:** doses from Mauritius's official FAREI guide, not invented by AI; a banned-product check under Mauritian law; a sprayer-tank calculation; a water warning; and a public residue dashboard on Oracle.

**Vector Search:** each row has a short symptom description (e.g. "brown rings on lower tomato leaves"). The farmer's **typed** symptoms are matched against these, and the query only returns rows for the selected crop. (The photo model names the problem itself.)
