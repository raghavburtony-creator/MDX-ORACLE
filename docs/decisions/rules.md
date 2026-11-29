# Decisions: app rules

> **Part of:** [Decision log](README.md) · **Entries:** D-11 to D-18, Q-03 to Q-13 · **Details in:** [user-flow.md](../architecture/user-flow.md) (A3), [advice-rules.md](../architecture/advice-rules.md) (A7), [screens.md](../architecture/screens.md) (A9)

### D-11 Doses come only from the FAREI PDF

**Status:** Accepted. Dose per litre, re-entry hours and pre-harvest days come only from the FAREI Guide Agricole 2019 PDF, never from AI. The FAREI web version has copy errors, so don't use it. Printed page + 7 = PDF page. Detail: [A6](../architecture/database.md), [P5.1](../research/recommendations.md#p51-dosage-data-and-calculation).

### D-12 AI only suggests; the farmer confirms; the database chooses

**Status:** Accepted. Detail: [A3](../architecture/user-flow.md#a3-final-user-flow).

### D-13 Below 75% sure, the app warns "Not sure"

**Status:** Accepted, 28 Nov 2026. The suggestions are still listed. Which score the 75% uses is Q-03. Detail: [A3](../architecture/user-flow.md#a3-final-user-flow).

### D-14 Days to harvest: use the lower end; 14+ counts as 14

**Status:** Decided, 28 Nov 2026 (the user). 3-6 counts as 3. "14+" counts as 14, so products with a longer wait are hidden. Detail: [A7.1](../architecture/advice-rules.md#a71-rules-decided-on-28-nov).

### D-15 Legal filter: hide banned and phased-out, warn on restricted

**Status:** Decided, 28 Nov 2026 (the user). Banned and phased-out products are hidden, and the screen says why. Restricted products are **shown with a "Restricted" warning**. The wording is Q-09. Detail: [A7.1](../architecture/advice-rules.md#a71-rules-decided-on-28-nov).

### D-16 Show one product, the rest behind "More options"

**Status:** Decided, 28 Nov 2026 (the user). How the order is chosen is Q-04. Detail: [A7.1](../architecture/advice-rules.md#a71-rules-decided-on-28-nov).

### D-17 Check my product: the legal status wins

**Status:** Decided, 28 Nov 2026 (the user). Banned > Phasing out > Restricted > Recommended > Unknown. A product FAREI recommends that is being phased out (e.g. acetamiprid) shows "Phasing out". Detail: [A7.1](../architecture/advice-rules.md#a71-rules-decided-on-28-nov).

### D-18 16 m is our cautious trigger, not a legal distance

**Status:** Accepted. The Code of Practice gives no buffer distance in metres; never invent one. 16 m is the widest river reserve (3, 8, 16 m, Forestry Service); never call it a legal spraying distance. Detail: [A3](../architecture/user-flow.md#a3-final-user-flow), [P3](../research/code-of-practice.md).

### Q-03 Which score the 75% rule uses

**Status:** Open. Fact: the tested figure (24 of 30 right at 75% or more) uses the raw score returned by `diagnose()`, not rescaled within the crop (`ml/score_photos.py`, line 52). Keeping the raw score is the tested choice.

### Q-04 How the best product is chosen

**Status:** Open (the user: "still planning on it"). Until decided, `allowed_treatments` returns every allowed product in order and the screen shows the first.

### Q-05 What "0 days to harvest" shows

**Status:** Open. Nearly every product will be hidden.

### Q-06 What "Other" tank size accepts

**Status:** Open. A number in litres, and in what range.

### Q-07 What "None of these" does on the typing path

**Status:** Open. On the photo path it leads to typing; on the typing path it could loop.

### Q-08 When a scan is saved

**Status:** Open. Before or after the farmer confirms, and whether "Not sure" and "None of these" are saved too.

### Q-09 What the "Restricted" warning says

**Status:** Open. [P5.1](../research/recommendations.md#p51-dosage-data-and-calculation) proposes "Permit needed".

### Q-10 Show "you could use X if harvest is N days away"?

**Status:** Open. For products hidden because of their wait before harvest.

### Q-11 Spray intervals and "Alterner"

**Status:** Open. Whether to show the interval (e.g. every 7-14 days) and how FAREI's "Alterner" (alternate two products) appears.

### Q-12 Photos that aren't leaves, and pests chosen under "Spots on leaves"

**Status:** Open. The model always picks from its list, even for a photo of something else ([ml/README.md](../../ml/README.md)).

### Q-13 How officers log in to APEX

**Status:** Open. A10 asks for a demo login for judges.
