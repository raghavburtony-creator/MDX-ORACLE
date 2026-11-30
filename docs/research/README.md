# Research: technology, agriculture, law and evidence

**At a glance**

- **What it is:** Index of the research: technology, agriculture, the law, evidence, slides and sources (P1 to P8).
- **In plain words:** Background the specs rely on, with sources; marks what was actually read versus only found.
- **Related files:** [docs/overview.md](../overview.md) · [Architecture](../architecture/README.md) · [sources.md (P8)](sources.md)

```mermaid
flowchart LR
  P1["P1 technology"] --> A["Specs A1-A19"]
  P2["P2 agriculture, P3 code of practice"] --> A
  P5["P5 doses and legal lists"] --> A
  P4["P4 evidence"] --> S["P7 slides"]
  P8["P8 sources"] -.-> A
```

Our app lets Mauritian farmers photograph a crop problem and get FAREI's recommended treatment with the exact amount to mix, while blocking banned and phased-out pesticides. This research sets the technology, checks it against every hackathon guideline, and gathers the agriculture background and sources. Pitch: **4 December 2026**. Team of 5. Written 26 Nov 2026 (was `PLAN.md`).

> **What we build is fixed in [overview.md, "What we are building"](../architecture/overview.md#a1-what-we-are-building) (A1, agreed 28 Nov).** Ideas below that aren't on that list are research or next steps, not features.
>
> **Updated 28 Nov 2026:** this is the research folder. The official app flow and design are in [architecture/](../architecture/README.md); tasks are in [plan.md](../architecture/plan.md) (A15). Where research differs, the architecture spec wins.

"Read" means we opened the document and saw its contents; "Found" means it appeared in searches but we haven't checked it in detail (see [sources.md](sources.md), P8).

## Fragments

| File | Sections | Load this when… |
|---|---|---|
| [technology.md](technology.md) | P1–P1.1 | you need the technology choices or the hackathon guideline check |
| [agriculture.md](agriculture.md) | P2–P2.7 | you need farming basics, FAREI's rules, the safety screen or which crops have which problems |
| [code-of-practice.md](code-of-practice.md) | P3 | you need the Ministry's Code of Practice (water, rinsing, records) |
| [evidence.md](evidence.md) | P4–P4.2 | you need residue findings or what we can and can't claim |
| [recommendations.md](recommendations.md) | P5–P5.1 | you need how a treatment is chosen, the dose data or the legal lists |
| [photo-models.md](photo-models.md) | P6–P6.1 | you need the photo model options or image datasets |
| [slides.md](slides.md) | P7–P7.2 | you write the description, five-slide pitch, speaker notes or 2:30 backup-video script |
| [sources.md](sources.md) | P8–P8.2 | you cite a source, or check what must stay out of GitHub |

## Section map

| Section | Title | File |
|---|---|---|
| P1 | Technology | [technology.md](technology.md#p1-technology) |
| P1.1 | Guideline check | [technology.md](technology.md#p11-guideline-check) |
| P2 | Agriculture basics for the team | [agriculture.md](agriculture.md#p2-agriculture-basics-for-the-team) |
| P2.1 | Types of pesticide (p.27) | [agriculture.md](agriculture.md#p21-types-of-pesticide-p27) |
| P2.2 | What a crop chapter contains (tomato, p.425-437) | [agriculture.md](agriculture.md#p22-what-a-crop-chapter-contains-tomato-p425-437) |
| P2.3 | Rules from FAREI the app must follow | [agriculture.md](agriculture.md#p23-rules-from-farei-the-app-must-follow) |
| P2.4 | Products that need cross-checking | [agriculture.md](agriculture.md#p24-products-that-need-cross-checking) |
| P2.5 | Other things worth knowing | [agriculture.md](agriculture.md#p25-other-things-worth-knowing) |
| P2.6 | Safety screen | [agriculture.md](agriculture.md#p26-safety-screen) |
| P2.7 | Common problems by crop (for choosing the 3-5 demo crops) | [agriculture.md](agriculture.md#p27-common-problems-by-crop-for-choosing-the-3-5-demo-crops) |
| P3 | Official Pesticides Code of Practice (Ministry rules, read in full) | [code-of-practice.md](code-of-practice.md#p3-official-pesticides-code-of-practice-ministry-rules-read-in-full) |
| P4 | Evidence for the problem slide | [evidence.md](evidence.md#p4-evidence-for-the-problem-slide) |
| P4.1 | Reported cases in Mauritius (strongest evidence for the pitch) | [evidence.md](evidence.md#p41-reported-cases-in-mauritius-strongest-evidence-for-the-pitch) |
| P4.2 | What we can and can't claim about health and water | [evidence.md](evidence.md#p42-what-we-can-and-cant-claim-about-health-and-water) |
| P5 | What the app recommends, and how | [recommendations.md](recommendations.md#p5-what-the-app-recommends-and-how) |
| P5.1 | Dosage data and calculation | [recommendations.md](recommendations.md#p51-dosage-data-and-calculation) |
| P6 | Photo model options | [photo-models.md](photo-models.md#p6-photo-model-options) |
| P6.1 | Image datasets | [photo-models.md](photo-models.md#p61-image-datasets) |
| P7 | Draft description | [slides.md](slides.md#p7-draft-description) |
| P7.1 | 5 slides (7 minutes) | [slides.md](slides.md#p71-5-slides-7-minutes) |\n| P7.2 | Speaker notes and 2:30 backup-video script | [slides.md](slides.md#p72-speaker-notes-and-backup-video-script) |
| P8 | Sources | [sources.md](sources.md#p8-sources) |
| P8.1 | Not yet done (team tasks) | [sources.md](sources.md#p81-not-yet-done-team-tasks) |
| P8.2 | Keep out of GitHub | [sources.md](sources.md#p82-keep-out-of-github) |
