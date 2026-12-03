import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const tokens = readFileSync(join(here, "src/styles/tokens.css"), "utf8");
const components = readFileSync(join(here, "src/styles/components.css"), "utf8");
const appStyles = readFileSync(join(here, "src/styles/app.css"), "utf8");
const navigation = readFileSync(join(here, "src/components/bottom-nav.ts"), "utf8");
const wording = readFileSync(join(here, "src/i18n/en.ts"), "utf8");
const frenchWording = readFileSync(join(here, "src/i18n/fr.ts"), "utf8");
const html = readFileSync(join(here, "design.html"), "utf8");

// Only the :root block: the reduced-motion block overrides durations.
const rootBlock = tokens.slice(tokens.indexOf(":root {"), tokens.indexOf("@media"));
const rawTokens = new Map(
  [...rootBlock.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((match) => [match[1], match[2].trim()]),
);

/** Follow `var(--x)` aliases (D-46 maps the old semantic names onto M3 roles). */
function resolveToken(name, seen = new Set()) {
  assert.ok(!seen.has(name), `token alias loop at --${name}`);
  seen.add(name);
  const value = rawTokens.get(name);
  assert.ok(value !== undefined, `missing token --${name}`);
  const alias = value.match(/^var\(--([\w-]+)\)$/);
  return alias ? resolveToken(alias[1], seen) : value;
}

const tokenValues = new Map(
  [...rawTokens.keys()]
    .map((name) => [name, resolveToken(name)])
    .filter(([, value]) => /^#[0-9a-f]{6}$/i.test(value)),
);

function mix(base, overlay, amount) {
  const a = base.slice(1).match(/../g).map((part) => Number.parseInt(part, 16));
  const b = overlay.slice(1).match(/../g).map((part) => Number.parseInt(part, 16));
  return `#${a.map((value, index) => Math.round(value * (1 - amount) + b[index] * amount).toString(16).padStart(2, "0")).join("")}`;
}

function luminance(hex) {
  const channels = hex
    .slice(1)
    .match(/../g)
    .map((part) => Number.parseInt(part, 16) / 255)
    .map((value) =>
      value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
    );
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function hexOf(nameOrHex) {
  if (nameOrHex.startsWith("#")) return nameOrHex;
  const value = tokenValues.get(nameOrHex);
  assert.ok(value, `token --${nameOrHex} is not a colour`);
  return value;
}

function contrast(foreground, background) {
  const first = luminance(hexOf(foreground));
  const second = luminance(hexOf(background));
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

const textPairs = [
  ["color-text", "color-background"],
  ["color-text-muted", "color-surface"],
  ["color-text-muted", "color-surface-disabled"],
  ["color-brand-text", "color-background"],
  ["color-brand-text", "color-brand-soft"],
  ["color-on-brand", "color-brand"],
  ["color-warning-text", "color-warning-background"],
  ["color-danger-text", "color-danger-background"],
  ["color-info-text", "color-info-background"],
  ["color-status-banned-text", "color-status-banned-background"],
  ["color-status-phase-out-text", "color-status-phase-out-background"],
  ["color-status-restricted-text", "color-status-restricted-background"],
  ["color-status-recommended-text", "color-status-recommended-background"],
  ["color-status-unknown-text", "color-status-unknown-background"],
  // D-46 Material 3 roles.
  ["md-sys-color-on-surface", "md-sys-color-surface"],
  ["md-sys-color-on-surface", "md-sys-color-surface-container-lowest"],
  ["md-sys-color-on-surface", "md-sys-color-surface-container-low"],
  ["md-sys-color-on-surface", "md-sys-color-surface-container"],
  ["md-sys-color-on-surface", "md-sys-color-surface-container-high"],
  ["md-sys-color-on-surface", "md-sys-color-surface-container-highest"],
  ["md-sys-color-on-surface-variant", "md-sys-color-surface-container-lowest"],
  ["md-sys-color-on-surface-variant", "md-sys-color-surface-container-low"],
  ["md-sys-color-on-surface-variant", "md-sys-color-surface-container-high"],
  ["md-sys-color-on-surface-variant", "md-sys-color-surface-container-highest"],
  ["color-brand-text", "color-surface"],
  ["md-sys-color-on-primary-container", "md-sys-color-primary-container"],
  ["md-sys-color-on-secondary-container", "md-sys-color-secondary-container"],
  ["md-sys-color-on-secondary", "md-sys-color-secondary"],
  ["md-sys-color-on-tertiary", "md-sys-color-tertiary"],
  ["md-sys-color-on-error", "md-sys-color-error"],
  ["md-sys-color-on-error-container", "md-sys-color-error-container"],
  ["md-sys-color-on-tertiary-container", "md-sys-color-tertiary-container"],
];

for (const [foreground, background] of textPairs) {
  const ratio = contrast(foreground, background);
  assert.ok(ratio >= 4.5, `${foreground}/${background} is only ${ratio.toFixed(2)}:1`);
}

// State layers (M3): text over the container plus the pressed overlay (the worst case).
const pressed = Number(resolveToken("md-sys-state-pressed-opacity"));
const hover = Number(resolveToken("md-sys-state-hover-opacity"));
assert.ok(pressed > hover && pressed <= 0.12, "pressed state layer must be stronger than hover and at most 12%");
const stateLayerPairs = [
  ["md-sys-color-on-primary", "md-sys-color-primary", "md-sys-color-on-primary"],
  ["md-sys-color-on-error", "md-sys-color-error", "md-sys-color-on-error"],
  ["color-brand-text", "color-background", "color-brand-text"],
  ["md-sys-color-on-primary-container", "md-sys-color-primary-container", "md-sys-color-on-primary-container"],
  ["color-brand-text", "color-brand-soft", "color-brand-text"],
  ["color-text", "color-background", "color-text"],
];
for (const [foreground, container, layer] of stateLayerPairs) {
  const background = mix(hexOf(container), hexOf(layer), pressed);
  const ratio = contrast(foreground, background);
  assert.ok(ratio >= 4.5, `${foreground} on pressed ${container} is only ${ratio.toFixed(2)}:1`);
}

// Borders, icons, indicators and focus: 3:1 against the surface beside them (WCAG 1.4.11).
const nonTextPairs = [
  ["color-border", "md-sys-color-surface-container-lowest"],
  ["color-border", "md-sys-color-surface"],
  ["color-border", "md-sys-color-surface-container-low"],
  ["color-border", "md-sys-color-surface-container-high"],
  ["color-border", "md-sys-color-surface-container-highest"],
  ["color-brand", "color-surface-disabled"],
  ["color-focus", "md-sys-color-surface-container-lowest"],
  ["color-focus", "md-sys-color-surface-container-low"],
  ["color-focus", "color-brand-soft"],
  ["color-focus", "md-sys-color-surface-container-highest"],
  ["color-warning-border", "color-warning-background"],
  ["color-danger-border", "color-danger-background"],
  ["color-info-border", "color-info-background"],
  ["color-status-phase-out-border", "color-status-phase-out-background"],
  ["color-status-restricted-border", "color-status-restricted-background"],
  ["color-status-unknown-border", "color-status-unknown-background"],
  ["color-status-banned-background", "color-background"],
  // #185 navigation bar: active indicator pill and update dot against the bar.
  ["color-brand", "md-sys-color-surface-container-low"],
  ["color-warning-border", "md-sys-color-surface-container-low"],
];
for (const [foreground, background] of nonTextPairs) {
  const ratio = contrast(foreground, background);
  assert.ok(ratio >= 3, `${foreground}/${background} is only ${ratio.toFixed(2)}:1`);
}

// D-32: UNKNOWN must never look green or approved.
const [ur, ug, ub] = hexOf("color-status-unknown-background").slice(1).match(/../g).map((part) => Number.parseInt(part, 16));
assert.ok(!(ug > ur && ug > ub), "the UNKNOWN chip background must not be green-tinted");
assert.notEqual(hexOf("color-status-unknown-background"), hexOf("color-status-recommended-background"));
// Banned is the strongest danger signal: a filled chip with white text.
assert.ok(
  contrast("color-status-banned-background", "color-background") >
    contrast("color-danger-border", "color-background"),
  "the banned chip must be darker than the general danger colour",
);

assert.equal(resolveToken("touch-target-min"), "3rem");
assert.equal(resolveToken("touch-target-gap"), "0.5rem");
assert.equal(resolveToken("font-size-body"), "1rem");
assert.equal(resolveToken("font-size-metric"), "1.5rem");
assert.equal(resolveToken("md-sys-typescale-label-large"), "1rem");
assert.match(tokens, /prefers-reduced-motion:\s*reduce/);

// Motion (D-46): every duration <= 250 ms, all set to 0 under reduced motion.
const durations = [...rawTokens.keys()].filter((name) => name.startsWith("md-sys-motion-duration-"));
assert.ok(durations.length >= 3, "expected short, medium and long motion durations");
for (const name of durations) {
  const ms = Number.parseFloat(resolveToken(name));
  assert.ok(ms > 0 && ms <= 250, `--${name} must be 1-250 ms`);
  assert.match(tokens.slice(tokens.indexOf("@media")), new RegExp(`--${name}:\\s*0ms`), `--${name} not zeroed under reduced motion`);
}
assert.match(components, /@starting-style/);
assert.match(components, /@media \(prefers-reduced-motion: no-preference\)\s*\{[^]*@starting-style/);
assert.match(components, /prefers-reduced-motion: reduce\)\s*\{[^}]*animation-duration:\s*0\.01ms/);
// Transitions animate only transform and opacity.
for (const css of [components, appStyles]) {
  for (const match of css.matchAll(/transition:\s*([^;]+);/g)) {
    for (const part of match[1].split(",")) {
      const property = part.trim().split(/\s+/)[0];
      assert.ok(["transform", "opacity"].includes(property), `transition on ${property} is not allowed (D-46)`);
    }
  }
}
assert.match(components, /min-block-size:\s*var\(--touch-target-min\)/);
assert.match(components, /gap:\s*var\(--touch-target-gap\)/);


// #185 shell: fixed M3 navigation bar above the safe area, body padded so content is never under it.
assert.match(components, /\.bottom-nav\s*\{[^}]*position:\s*fixed/s);
assert.match(components, /\.bottom-nav\s*\{[^}]*grid-template-columns:\s*repeat\(4,\s*minmax\(0,\s*1fr\)\)/s);
assert.match(components, /\.bottom-nav\s*\{[^}]*env\(safe-area-inset-bottom\)/s);
assert.match(appStyles, /body\s*\{[^}]*padding-block-end:\s*calc\([^)]*env\(safe-area-inset-bottom\)/s);
assert.match(navigation, /aria-current="page"/);
assert.match(navigation, /myReports\.updateBadge/);
// Shell colours come from tokens only (no hex in the shell rules).
const shellBlock = components.slice(components.indexOf("/*\n * App shell (#185)"));
assert.ok(shellBlock.length > 100, "components.css is missing the #185 app shell block");
assert.doesNotMatch(shellBlock.replace(/\/\*[^]*?\*\//g, ""), /#[0-9a-f]{3,6}\b/i, "shell styles must use tokens, not hex colours");
for (const rule of [/\.bottom-nav\s*\{/, /\.app-header\s*\{/, /\.bottom-nav__dot\s*\{/]) {
  const start = appStyles.search(rule);
  assert.equal(start, -1, `app.css must not override shell rule ${rule}`);
}
// View transitions: only inside no-preference, switched off under reduced motion, opacity/transform keyframes.
assert.match(components, /view-transition-name:\s*app-main/);
assert.match(components, /prefers-reduced-motion: no-preference\)\s*\{[^@]*::view-transition-new\(app-main\)/);
assert.match(components, /prefers-reduced-motion: reduce\)\s*\{\s*::view-transition-group\(\*\)[^}]*animation:\s*none/);
for (const name of ["md-screen-out", "md-screen-in"]) {
  const body = components.match(new RegExp(`@keyframes ${name}\\s*\\{([^]*?)\\}\\s*\\}`))?.[1] ?? "";
  assert.ok(body, `missing @keyframes ${name}`);
  for (const property of body.matchAll(/([\w-]+)\s*:/g)) {
    assert.ok(["opacity", "transform"].includes(property[1]), `${name} animates ${property[1]} (D-46)`);
  }
}
assert.match(navigation, /"home".*"report".*"my-reports".*"help"/s);
assert.ok(wording.includes('"nav.home"'));
assert.match(frenchWording, /TO REVIEW/);
assert.ok(frenchWording.includes('"advice.only": null'));

for (const text of [
  "Banned",
  "Being phased out",
  "Restricted",
  "Recommended",
  "Unknown",
  "No safe option in our data. Contact FAREI.",
  "Not given by FAREI",
  "Loading",
  "Something went wrong",
  "You are offline",
  "Spray until the leaves are evenly wet; stop before they drip.",
  "For a bigger field, refill and add the same amount each time.",
  "Wear a raincoat, gloves, boots, goggles, and a mask.",
  "Rinse empty containers three times and pour the rinse water into the sprayer.",
  "Pre-harvest wait",
  "Re-entry wait",
]) {
  assert.ok(html.includes(text), `design.html is missing: ${text}`);
}

assert.match(html, /name="viewport"/);
assert.match(html, /aria-live="polite"/);
assert.match(html, /aria-pressed="true"/);
for (const state of ["hover", "pressed", "focus"]) {
  assert.ok(html.includes(`data-state="${state}"`), `design.html is missing the ${state} state`);
}
assert.match(html, /<button[^>]*disabled/);
assert.match(html, /aria-invalid="true"/);
for (const variant of ["primary", "secondary", "tonal", "danger"]) {
  assert.ok(html.includes(`button--${variant}`), `design.html is missing button--${variant}`);
}
for (const status of ["banned", "phase-out", "restricted", "recommended", "unknown"]) {
  assert.match(html, new RegExp(`status-chip--${status}" data-status-label`), `design.html chip ${status} has no icon hook`);
}
for (const banner of ["warning", "water", "restricted", "danger", "info"]) {
  assert.ok(html.includes(`safety-banner--${banner}`), `design.html is missing safety-banner--${banner}`);
}
for (const part of ["bottom-nav__indicator", 'aria-current="page"', "bottom-nav__dot", "app-header", "language-control", "install-hint", "network-status--offline", "step-progress"]) {
  assert.ok(html.includes(part), `design.html is missing the shell part ${part}`);
}
for (const part of ["<details", "call-row", "wait-list", "spinner", "field-error", "text-action", "back-button"]) {
  assert.ok(html.includes(part), `design.html is missing ${part}`);
}

console.log(`${textPairs.length} text pairs and ${stateLayerPairs.length} pressed state-layer pairs passed at 4.5:1 or better.`);
console.log(`${nonTextPairs.length} border, icon and focus pairs passed at 3:1 or better.`);
console.log("Design tokens, required components, states, safety text and ARIA checks passed.");

// #186 diagnose flow screens (flow.css): tokens only, transform/opacity motion, new pairs checked.
const flow = readFileSync(join(here, "src/styles/flow.css"), "utf8");
const flowRules = flow.replace(/\/\*[^]*?\*\//g, "");
assert.doesNotMatch(flowRules, /#[0-9a-f]{3,6}\b/i, "flow.css must use tokens, not hex colours");
assert.doesNotMatch(flowRules, /rgb\(|hsl\(/i, "flow.css must use tokens, not raw colours");
for (const match of flowRules.matchAll(/transition:\s*([^;]+);/g)) {
  for (const part of match[1].split(",")) {
    const property = part.trim().split(/\s+/)[0];
    assert.ok(["transform", "opacity"].includes(property), `flow.css transition on ${property} is not allowed (D-46)`);
  }
}
// The "Other" tank reveal animates only under no-preference.
assert.match(flowRules, /prefers-reduced-motion: no-preference\)\s*\{[^@]*\.motion-reveal[^@]*@starting-style/);
// Empty waits read as a warning tile, never a number; product type is a neutral label, not a legal chip.
assert.match(flowRules, /\.wait-list__item--missing[^{]*\{[^}]*var\(--color-warning-background\)/);
assert.match(flowRules, /\.product-type-label\s*\{[^}]*var\(--color-border\)/);
assert.doesNotMatch(flowRules, /\.product-type-label[^{]*\{[^}]*status-(recommended|unknown)/);
// Safety, hidden products and Why are never collapsed: no hiding rules on them.
assert.doesNotMatch(flowRules, /\.(result-safety|hidden-products|result-why|result-section)[^{]*\{[^}]*(display:\s*none|visibility:\s*hidden)/);
const resultScreen = readFileSync(join(here, "src/screens/result.ts"), "utf8");
assert.doesNotMatch(resultScreen, /<details[^>]*>(?:(?!<\/details>).)*data-safety/s, "safety lines must not sit inside a disclosure");
// Confidence stays neutral/warning, never the green recommended colour (D-32).
assert.doesNotMatch(flowRules, /\.confidence[^{]*\{[^}]*(status-recommended|color-brand-soft)/);
const flowTextPairs = [["color-danger-text", "color-background"]];
const flowNonTextPairs = [
  ["color-brand", "color-background"],
  ["color-danger-border", "color-background"],
  ["color-warning-border", "md-sys-color-surface-container-low"],
  ["color-status-phase-out-border", "color-background"],
  ["color-status-restricted-border", "color-background"],
  ["color-status-recommended-border", "color-background"],
  ["color-status-unknown-border", "color-background"],
];
for (const [foreground, background] of flowTextPairs) {
  const ratio = contrast(foreground, background);
  assert.ok(ratio >= 4.5, `#186 ${foreground}/${background} is only ${ratio.toFixed(2)}:1`);
}
for (const [foreground, background] of flowNonTextPairs) {
  const ratio = contrast(foreground, background);
  assert.ok(ratio >= 3, `#186 ${foreground}/${background} is only ${ratio.toFixed(2)}:1`);
}
console.log(`#186 flow screens: ${flowTextPairs.length} text and ${flowNonTextPairs.length} non-text pairs passed; flow.css uses tokens and transform/opacity motion only.`);

// #187 Home, report, My Reports, report detail and Help screens (screens.css).
{
  const screens = readFileSync(join(here, "src/styles/screens.css"), "utf8");
  const screensCode = screens.replace(/\/\*[^]*?\*\//g, "");
  assert.doesNotMatch(screensCode, /#[0-9a-f]{3,8}\b/i, "#187 screens.css must use tokens, not hex colours");
  assert.doesNotMatch(screensCode, /\brgba?\(/i, "#187 screens.css must use tokens, not rgb() colours");
  // The old hard-coded Home and weather rules are gone from app.css.
  const appCode = appStyles.replace(/\/\*[^]*?\*\//g, "");
  for (const rule of [/\.home-[\w-]+[^{]*\{/, /\.weather-card[\w-]*[^{]*\{/, /\.help-topic[\w-]*[^{]*\{/]) {
    assert.doesNotMatch(appCode, rule, `#187 app.css must not style ${rule} (moved to screens.css)`);
  }
  for (const match of screensCode.matchAll(/transition:\s*([^;]+);/g)) {
    for (const part of match[1].split(",")) {
      const property = part.trim().split(/\s+/)[0];
      assert.ok(["transform", "opacity"].includes(property), `#187 transition on ${property} is not allowed (D-46)`);
    }
  }
  for (const match of screensCode.matchAll(/@keyframes\s+([\w-]+)\s*\{([^]*?)\}\s*\}/g)) {
    for (const property of match[2].matchAll(/([\w-]+)\s*:/g)) {
      assert.ok(["opacity", "transform"].includes(property[1]), `#187 @keyframes ${match[1]} animates ${property[1]} (D-46)`);
    }
  }
  // Every animation in screens.css runs only when reduced motion is off.
  const animated = [...screensCode.matchAll(/animation:\s*[\w-]+/g)].length;
  const guarded = [...screensCode.matchAll(/@media \(prefers-reduced-motion: no-preference\)\s*\{[^@]*?animation:/g)].length;
  assert.ok(animated > 0 && animated === guarded, "#187 screens.css animations must sit inside prefers-reduced-motion: no-preference");

  // Hero scrim: darkest-safe check. The brightest photo pixel (#FFFFFF) under the thinnest scrim,
  // and the scrim colour alone (no photo), must both keep the hero text >= 4.5:1.
  const hero = screensCode.match(/\.home-hero\s*\{([^}]*)\}/)?.[1] ?? "";
  const scrimToken = hero.match(/--home-hero-scrim:\s*var\(--([\w-]+)\)/)?.[1];
  const scrimMin = Number.parseFloat(hero.match(/--home-hero-scrim-min:\s*([\d.]+)%/)?.[1] ?? "NaN") / 100;
  const scrimMax = Number.parseFloat(hero.match(/--home-hero-scrim-max:\s*([\d.]+)%/)?.[1] ?? "NaN") / 100;
  assert.ok(scrimToken, "#187 .home-hero must name its scrim token");
  assert.ok(scrimMin >= 0.75 && scrimMax >= scrimMin && scrimMax <= 1, "#187 hero scrim strengths out of range");
  assert.match(hero, /background-color:\s*var\(--home-hero-scrim\)/, "#187 hero needs the solid scrim as its fallback");
  const scrim = hexOf(scrimToken);
  const worstCase = mix("#ffffff", scrim, scrimMin);
  const heroText = ["md-sys-color-on-primary", "md-sys-color-secondary-container"];
  for (const foreground of heroText) {
    for (const [label, background] of [["over a white pixel", worstCase], ["on the scrim alone", scrim]]) {
      const ratio = contrast(foreground, background);
      assert.ok(ratio >= 4.5, `#187 hero ${foreground} ${label} is only ${ratio.toFixed(2)}:1`);
    }
  }
  for (const used of heroText) {
    assert.ok(screensCode.includes(`var(--${used})`), `#187 hero text token --${used} is checked but not used`);
  }

  const screenTextPairs = [
    ["color-brand-text", "md-sys-color-surface-container-lowest"], // hero report action, notice links
    ["color-warning-text", "color-warning-background"], // draft state chip
    ["md-sys-color-on-surface", "md-sys-color-surface-container-high"], // closed reply reason
  ];
  for (const [foreground, background] of screenTextPairs) {
    const ratio = contrast(foreground, background);
    assert.ok(ratio >= 4.5, `#187 ${foreground}/${background} is only ${ratio.toFixed(2)}:1`);
  }
  // Timeline markers: the brand ring and filled dot against the card (WCAG 1.4.11).
  assert.ok(contrast("color-brand", "md-sys-color-surface-container-lowest") >= 3, "#187 timeline marker below 3:1");
  console.log(`#187 screens: hero text passes over a white pixel at ${Math.round(scrimMin * 100)}% scrim (${contrast("md-sys-color-on-primary", worstCase).toFixed(2)}:1 and ${contrast("md-sys-color-secondary-container", worstCase).toFixed(2)}:1); screens.css uses tokens and transform/opacity motion only.`);
}
