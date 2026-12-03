# Farmer app design language

> **Part of:** [Architecture spec](README.md) · **Sections:** A20 · **Implements:** [D-05, D-46](../decisions/scope.md), [D-13, D-15 to D-18](../decisions/rules.md) · **Read with:** [screens.md](screens.md) (A9), [user-flow.md](user-flow.md) (A3), [agriculture.md](../research/agriculture.md#p26-safety-screen) (P2.6)

**At a glance**

- **What it is:** The visual and interaction rules for every farmer-facing screen (A20).
- **In plain words:** Use large, high-contrast controls that work on a 360 px phone outdoors, and keep every safety line visible in words rather than colour alone. The look is Material 3 Expressive, written by hand in plain CSS (D-46).
- **Related files:** [tokens.css](../../frontend/src/styles/tokens.css) · [components.css](../../frontend/src/styles/components.css) · [component catalogue](../../frontend/design.html) · [screens.md (A9)](screens.md) · [design reviewer](../../.claude/agents/design-reviewer.md)

```mermaid
flowchart LR
  T["Tokens: M3 colour roles, type, shape, elevation, motion"] --> C["Reusable components"]
  C --> S["Farmer screens"]
  R["Safety and accessibility rules"] --> C
  C --> V["360 px and keyboard checks"]
```

## A20 Farmer app design language

The tokens in `frontend/src/styles/tokens.css` are the source of truth. The live component examples are in `frontend/design.html`. Issue #7 and later screen tickets reuse these files rather than creating new colours or component styles.

Since D-46 (#184) the look is **Material 3 Expressive**, hand-derived in plain CSS: no framework, no `@material/web`, no Tailwind. `tokens.css` defines the M3 roles (`--md-sys-color-*`, `--md-sys-typescale-*`, `--md-sys-shape-corner-*`, `--md-sys-elevation-level*`, `--md-sys-motion-*`); the older semantic names (`--color-*`, `--radius-*`, `--font-size-*`, `--shadow-card`, `--motion-fast`) are aliases of them, so screens keep working. Skiper UI and Animate UI are visual and motion references only.

![Buttons, cards, banners, status chips and states](assets/design-language-components.svg)

### Principles

1. Design for a 360 px-wide phone first, then allow the same content to grow to tablet width without hiding information.
2. Use a light theme for outdoor readability. Body text is at least 16 px. Amounts and waiting times are at least 24 px.
3. Every tap target is at least 48 × 48 px, with at least 8 px between adjacent targets. Put one main action at the bottom within thumb reach.
4. Use the system font stack. Do not download a web font.
5. Respect `prefers-reduced-motion`. Nothing important depends on animation. Motion animates **transform and opacity only**, lasts **at most 250 ms** (short 100, medium 150, long 250 ms), and every duration becomes 0 under reduced motion (D-46).
6. Keep complete safety wording visible. Do not shorten it to fit a card.
7. Shape (M3 Expressive): buttons are pills; cards and choice cards use the large corner (24 px); fields, chips and metric tiles use small or medium corners (12 to 16 px). Status chips are deliberately **not** pill-shaped, so they never look like buttons.
8. Press feedback is a slight scale-down plus an M3 state layer (hover 8%, pressed 12% of the content colour); there is no ripple.

### Approved colour pairs

Only these semantic foreground/background pairs are approved. Their exact values live in `tokens.css`, which records every pair; `npm run test:design` checks each one. Any new pairing needs its own contrast check and documentation.

**Text (at least 4.5:1)**

| Use | M3 role (alias) | Foreground | Background | Contrast |
|---|---|---:|---:|---:|
| Main text on page and cards | on-surface (`--color-text`) / surface-container-lowest (`--color-background`) | `#1A1C19` | `#FFFFFF` | 17.16:1 |
| Main text on tinted surfaces | on-surface / surface … surface-container-highest | `#1A1C19` | `#F7FAF5` … `#DDE3DA` | 16.30 to 13.13:1 |
| Muted text | on-surface-variant (`--color-text-muted`) / surface-container-low (`--color-surface`) | `#424940` | `#EFF3EC` | 8.28:1 |
| Muted text on metric and wait tiles | on-surface-variant / surface-container-high (`--color-surface-high`) | `#424940` | `#E3E8E0` | 7.48:1 |
| Disabled text | on-surface-variant / surface-container-highest (`--color-surface-disabled`) | `#424940` | `#DDE3DA` | 7.12:1 |
| Brand text | `--color-brand-text` / white | `#14532D` | `#FFFFFF` | 9.11:1 |
| Brand text on selected and header | on-secondary-container / secondary-container (`--color-brand-soft`) | `#14532D` | `#DCF3E3` | 7.80:1 |
| Primary (filled) button | on-primary / primary (`--color-brand`) | `#FFFFFF` | `#166534` | 7.13:1 |
| Tonal button | on-primary-container / primary-container | `#0B3D20` | `#C8ECD3` | 9.63:1 |
| Danger button and call row | on-error / error | `#FFFFFF` | `#B42318` | 6.57:1 |
| Secondary role | on-secondary / secondary | `#FFFFFF` | `#4C6352` | 6.53:1 |
| Tertiary role | on-tertiary / tertiary | `#FFFFFF` | `#1D5FA7` | 6.47:1 |
| Warning, water and restricted | `--color-warning-text` / `--color-warning-background` | `#663C00` | `#FFF4CC` | 8.62:1 |
| Danger | on-error-container / error-container | `#8A1C13` | `#FDECEA` | 8.14:1 |
| Information | on-tertiary-container / tertiary-container | `#164E8A` | `#EAF2FF` | 7.48:1 |
| Banned chip | status-banned | `#FFFFFF` | `#9F1D16` | 7.89:1 |
| Being phased out chip | status-phase-out | `#4A2A00` | `#FFE39A` | 10.30:1 |
| Restricted chip | status-restricted | `#663C00` | `#FFF4CC` | 8.62:1 |
| Recommended chip | status-recommended | `#14532D` | `#DCFCE7` | 8.30:1 |
| Unknown chip (neutral grey, never green) | status-unknown | `#1F2937` | `#E5E7EB` | 11.86:1 |
| Hidden-product reason on its white row (#186) | on-error-container / surface-container-lowest | `#8A1C13` | `#FFFFFF` | 9.31:1 |
| Home hero title and intro over the field photo (#187), darkest-safe: a white photo pixel under the thinnest (80%) scrim; scrim alone in brackets | on-primary / on-primary-container scrim | `#FFFFFF` | `#3C644D` (`#0B3D20`) | 6.73:1 (12.33:1) |
| Home hero eyebrow, same worst case (#187) | secondary-container / on-primary-container scrim | `#DCF3E3` | `#3C644D` (`#0B3D20`) | 5.76:1 (10.56:1) |
| Closed reply reason (#187) | on-surface / surface-container-high | `#1A1C19` | `#E3E8E0` | 13.79:1 |

Pressed state layers (12%) keep every button and choice-card label at 5.41:1 or better (filled primary and danger are the worst case).

**Borders, icons, indicators and focus (at least 3:1)**

| Use | Colour | Against | Contrast |
|---|---:|---:|---:|
| Outline (fields, cards, choice cards) | `#6F786D` | `#FFFFFF` … `#DDE3DA` | 4.58 to 3.51:1 |
| Spinner and progress indicator | `#166534` | `#DDE3DA` | 5.46:1 |
| Focus ring | `#005FCC` | `#FFFFFF` / `#EFF3EC` / `#DCF3E3` / `#DDE3DA` | 5.98 / 5.33 / 5.12 / 4.58:1 |
| Warning border | `#9A5B00` | `#FFF4CC` | 4.93:1 |
| Danger border and danger icon | `#B42318` | `#FDECEA` | 5.75:1 |
| Information border | `#1D5FA7` | `#EAF2FF` | 5.74:1 |
| Phase-out chip border | `#8A5A00` | `#FFE39A` | 4.72:1 |
| Unknown chip dashed border | `#6B7280` | `#E5E7EB` | 3.90:1 |
| Banned chip against the card | `#9F1D16` | `#FFFFFF` | 7.89:1 |
| Navigation bar active pill (#185) | `#166534` | `#EFF3EC` | 6.35:1 |
| Navigation bar update dot (#185) | `#9A5B00` | `#EFF3EC` | 4.83:1 |
| Primary product card edge, photo-guide "Good" card (#186) | `#166534` | `#FFFFFF` | 7.13:1 |
| Photo-guide "Avoid" card dashed edge (#186) | `#B42318` | `#FFFFFF` | 6.57:1 |
| Safety section leading edge (#186) | `#9A5B00` | `#EFF3EC` | 4.83:1 |
| Check-product card top edge: phase-out / restricted / recommended / unknown (#186) | `#8A5A00` / `#9A5B00` / `#166534` / `#6B7280` | `#FFFFFF` | 5.93 / 5.43 / 7.13 / 4.83:1 |
| Report timeline marker ring and newest filled dot (#187) | `#166534` | `#FFFFFF` | 7.13:1 |

`outline-variant` (`#C2C9BD`) is decorative only, for dividers beside text that already carries the meaning.

### Components

The catalogue (`frontend/design.html`) shows each component in every state that applies: default, hover, pressed, focus, disabled and error. Its `data-state="hover|pressed|focus"` attributes are catalogue-only previews of those states.

- **Button:** pill shape, 48 px minimum, label 16 px bold. Variants: primary (filled), secondary (outlined), tonal, danger (also the emergency call row); plus `back-button` and `text-action` for text-style actions. Hover and press use an M3 state layer; press scales the button to 96%. Disabled uses a grey container, never colour alone. One primary action per screen.
- **Choice card:** the whole card is a real button or labelled radio control, with large corners. Selection has a check mark and `aria-pressed` or `aria-checked`, not only a green border; the mark pops in. Disabled cards are dashed and grey. A missing answer shows a written `field-error`.
- **Field:** M3 outlined field (text, number, textarea, select): outline border, darker on hover, green border plus the focus ring on focus, red border plus a written error on `aria-invalid="true"`, dashed grey when disabled. Every field has a visible label.
- **Result card:** shows the treatment, amount per tank, re-entry and pre-harvest waits, interval or taking-turns note, both required spraying lines, the complete gear, mixing, weather, clean-up, disposal and storage steps from P2.3/P3, emergency numbers, and the complete FAREI source line. Amounts and waits sit in tinted tiles at 24 px. An empty waiting time reads **“Not in our data. Ask FAREI before spraying”**, never zero.
- **Safety banner:** icon, heading and full text, with a thick leading edge. Variants cover Restricted, being phased out, water nearby, re-entry, pre-harvest, danger (filled icon) and information. The restricted text is: **“Restricted: a permit is needed to buy or use this. Check with FAREI before use.”**
- **Status chip:** words appear in the legal-status order `BANNED`, `PHASE_OUT`, `RESTRICTED`, `RECOMMENDED`, `UNKNOWN`. Legal-status chips (`data-status-label`) add an icon, so colour is never alone: ✕ banned (filled dark red, the strongest signal), ↓ being phased out, ! restricted, ✓ recommended, ? unknown (dashed neutral grey, never green or approved-looking, D-32). The visible `PHASE_OUT` wording is **“Being phased out”**, never “banned”. Report status pills are words in a pill.
- **States:** loading announces progress with a spinner (stopped under reduced motion); empty says **“No safe option in our data. Contact FAREI.”**; error explains what to do; offline never displays stale treatment information as a fresh answer.
- **Disclosure:** `<details>` (help topics, “More options”) with a large summary target and a turning arrow; the content fades in on open.
- **App shell (#185):** compact top app bar (eyebrow, title, subtitle; native language `<select>`) on surface-container-low; M3 navigation bar fixed above `env(safe-area-inset-bottom)` with an icon in an active-indicator pill (filled primary, white icon) and an always-visible label, `aria-current="page"` on the current tab and an update dot with the hidden words “New update”; skip link as a filled pill on focus; network line and offline screen in words with a decorative icon; install hint as a dismissible banner (“Not now”), never a modal; segmented step progress. Screen changes cross-fade the main area with the View Transitions API (opacity and transform, at most 250 ms); browsers without it, or reduced motion, get the instant swap.
- **Diagnose flow screens (#186):** crop and problem-type choices are large picture cards; the camera is a FAB-style filled action (extra-large corners, elevation 3, icon in a tonal tile) above upload and "Describe it instead"; the photo guide is three yes/no cards (solid green edge for "Good", dashed red edge for "Avoid", word plus mark). Confirm shows suggestion cards with the example photo and its source link, and the confidence in words ("Close match", "Possible match", "Weak match") above the percentage, never green. The three taps are segmented groups (tank, water) and wrapping choice chips (days); "Other" reveals the litres field with a fade and slide (off under reduced motion). The result's first product card has a thick primary edge; amount per tank sits in a primary-container tile at display size and the two waits in tiles beside it; an empty wait or amount is a warning tile with "!" and normal-size text, never a number. The product type (Biological, Chemical, Product) is a neutral outlined label, not a legal-status chip. Safety, hidden products and Why are always-open section cards (hidden products in danger colours, names struck through, reason in words). Check my product adds a status-coloured top edge per card and puts the explanation in a danger banner for banned, a warning banner for being phased out and a restricted banner for restricted; Recommended and Unknown stay plain text.
- **Enter motion:** result cards, safety banners, state cards and field errors (and anything with `.motion-enter`) fade and rise in once, using `@starting-style`; nothing is hidden and nothing moves under reduced motion.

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
