# Farmer app design language

> **Part of:** [Architecture spec](README.md) · **Sections:** A20 · **Implements:** [D-05](../decisions/scope.md), [D-13, D-15 to D-18](../decisions/rules.md) · **Read with:** [screens.md](screens.md) (A9), [user-flow.md](user-flow.md) (A3), [agriculture.md](../research/agriculture.md#p26-safety-screen) (P2.6)

**At a glance**

- **What it is:** The visual and interaction rules for every farmer-facing screen (A20).
- **In plain words:** Use large, high-contrast controls that work on a 360 px phone outdoors, and keep every safety line visible in words rather than colour alone.
- **Related files:** [tokens.css](../../frontend/src/styles/tokens.css) · [components.css](../../frontend/src/styles/components.css) · [component catalogue](../../frontend/design.html) · [screens.md (A9)](screens.md) · [design reviewer](../../.claude/agents/design-reviewer.md)

```mermaid
flowchart LR
  T["Tokens: colour, type, spacing"] --> C["Reusable components"]
  C --> S["Farmer screens"]
  R["Safety and accessibility rules"] --> C
  C --> V["360 px and keyboard checks"]
```

## A20 Farmer app design language

The tokens in `frontend/src/styles/tokens.css` are the source of truth. The live component examples are in `frontend/design.html`. Issue #7 and later screen tickets reuse these files rather than creating new colours or component styles.

![Buttons, cards, banners, status chips and states](assets/design-language-components.svg)

### Principles

1. Design for a 360 px-wide phone first, then allow the same content to grow to tablet width without hiding information.
2. Use a light theme for outdoor readability. Body text is at least 16 px. Amounts and waiting times are at least 24 px.
3. Every tap target is at least 48 × 48 px, with at least 8 px between adjacent targets. Put one main action at the bottom within thumb reach.
4. Use the system font stack. Do not download a web font.
5. Respect `prefers-reduced-motion`. Nothing important depends on animation.
6. Keep complete safety wording visible. Do not shorten it to fit a card.

### Approved colour pairs

Only these semantic foreground/background pairs are approved. Their exact values live in `tokens.css`, which also records the border and focus contrasts. Any new pairing needs its own contrast check and documentation.

| Use | Foreground | Background | Contrast |
|---|---:|---:|---:|
| Main text | `#1F2937` | `#FFFFFF` | 14.68:1 |
| Muted text | `#4B5563` | `#F3F4F6` | 6.87:1 |
| Disabled text | `#4B5563` | `#E5E7EB` | 6.10:1 |
| Brand text | `#14532D` | `#FFFFFF` | 9.11:1 |
| Brand text on soft green | `#14532D` | `#F0FDF4` | 8.70:1 |
| Primary button | `#FFFFFF` | `#166534` | 7.13:1 |
| Warning and restricted | `#663C00` | `#FFF4CC` | 8.62:1 |
| Danger | `#8A1C13` | `#FDECEA` | 8.14:1 |
| Information | `#164E8A` | `#EAF2FF` | 7.48:1 |
| Banned chip | `#FFFFFF` | `#9F1D16` | 7.89:1 |
| Being phased out chip | `#4A2A00` | `#FFE39A` | 10.30:1 |
| Recommended chip | `#14532D` | `#DCFCE7` | 8.30:1 |
| Unknown chip | `#1F2937` | `#E5E7EB` | 11.86:1 |

All normal-text pairs exceed 4.5:1. Borders, icons and the focus ring exceed 3:1 against the surface beside them.

### Components

- **Button:** one primary action per screen; secondary actions remain clearly visible; disabled controls include a disabled state rather than colour alone.
- **Choice card:** the whole card is a real button or labelled radio control. Selection has a check mark and `aria-pressed` or `aria-checked`, not only a green border.
- **Result card:** shows the treatment, amount per tank, re-entry and pre-harvest waits, interval or taking-turns note, both required spraying lines, the complete gear, mixing, weather, clean-up, disposal and storage steps from P2.3/P3, emergency numbers, and the complete FAREI source line. An empty waiting time reads **“Not in our data. Ask FAREI before spraying”**, never zero.
- **Safety banner:** icon, heading and full text. Variants cover Restricted, being phased out, water nearby, re-entry, pre-harvest, danger and information. The restricted text is: **“Restricted: a permit is needed to buy or use this. Check with FAREI before use.”**
- **Status chip:** words appear in the legal-status order `BANNED`, `PHASE_OUT`, `RESTRICTED`, `RECOMMENDED`, `UNKNOWN`. The visible `PHASE_OUT` wording is **“Being phased out”**, never “banned”.
- **States:** loading announces progress; empty says **“No safe option in our data. Contact FAREI.”**; error explains what to do; offline never displays stale treatment information as a fresh answer.

### Safety wording that must remain visible

- “Spray until the leaves are evenly wet; stop before they drip.”
- “For a bigger field, refill and add the same amount each time.”
- “Source: FAREI Guide Agricole 2019. Check with FAREI before use. The product label overrides the app.”
- For water: “Leave an unsprayed strip next to the water. Don’t mix or fill your sprayer near it. River reserves are 3 to 16 m on each bank.” Also state that the 16 m question is our cautious trigger, not a legal spraying distance.
- Emergency numbers are SAMU 114 or 999 **[verify before the demo]**.

### Screen integration checklist

- Import `components.css`; it imports `tokens.css`.
- Use semantic HTML before adding ARIA. Every form control has a visible label.
- Preserve logical focus order and the shared visible focus ring.
- Test at 360 × 740, keyboard only, and 200% text size. There must be no horizontal scrolling, clipped safety wording or overlapping controls.
- Use real backend values. The catalogue intentionally contains no example pesticide, dose or waiting time that could be mistaken for FAREI data.
