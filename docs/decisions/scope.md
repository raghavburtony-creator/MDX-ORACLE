# Decisions: scope

> **Part of:** [Decision log](README.md) · **Entries:** D-01 to D-06 · **Details in:** [overview.md](../architecture/overview.md) (A1), [user-flow.md](../architecture/user-flow.md) (A3)

**At a glance**

- **What it is:** Scope decisions D-01 to D-06: what we build and what we leave out.
- **In plain words:** Three crops, three taps, no crop age question, no GPS, and a list of things not in the prototype.
- **Related files:** [overview.md (A1)](../architecture/overview.md) · [user-flow.md (A3)](../architecture/user-flow.md) · [index](README.md)

```mermaid
flowchart LR
  D["D-01 to D-06"] --> A1["A1 what we build"]
  D --> A3["A3 flow"]
```

### D-01 What we build, and what we don't

**Status:** Accepted, 28 Nov 2026 (team). Every other document follows the list in [A1](../architecture/overview.md#a1-what-we-are-building): choose a crop; show the problem (photo or typing); confirm one of up to 3 suggestions; no spray for a virus or a healthy plant; three taps; safety checks; result; Check my product; officer dashboard in APEX.

### D-02 Prototype crops: tomato, chilli and cabbage

**Status:** Accepted, 28 Nov 2026. Build tomato end to end first. A crop shows "Coming soon" only if its data isn't checked in time. Don't hard-code tomato. Detail: [A1.1](../architecture/overview.md#a11-prototype-scope-what-we-actually-build-by-4-dec).

### D-03 No crop age question

**Status:** Accepted, 28 Nov 2026. Tomato late blight uses FAREI's "en cas d'attaque déclarée" products (p.436); chilli anthracnose gets FAREI's advice and "Contact FAREI" (p.372). Detail: [A1](../architecture/overview.md#a1-what-we-are-building).

### D-04 No Spatial or GPS: the app asks about water

**Status:** Accepted. The app asks "Is there a river, stream, pond or drain within 16 m?" instead of using a location. The 16 m is D-18. Detail: [A3](../architecture/user-flow.md#a3-final-user-flow).

### D-05 Three taps: tank size, days to harvest, water within 16 m

**Status:** Accepted, 28 Nov 2026. No questions for a virus, a healthy plant or a problem with no FAREI treatment. Detail: [A3](../architecture/user-flow.md#a3-final-user-flow).

### D-06 Not in the prototype

**Status:** Accepted, 28 Nov 2026. Spray diary, whole-field amounts, bee and weather reminders, the "don't repeat the same chemical family" check, French and Kreol. They are next steps. Detail: [A1](../architecture/overview.md#a1-what-we-are-building), [A13.2](../architecture/calculation.md#a132-whole-field-next-step-not-in-the-prototype).
