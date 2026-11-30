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

const tokenValues = new Map(
  [...tokens.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map((match) => [
    match[1],
    match[2],
  ]),
);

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

function contrast(foreground, background) {
  const first = luminance(tokenValues.get(foreground));
  const second = luminance(tokenValues.get(background));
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
];

for (const [foreground, background] of textPairs) {
  const ratio = contrast(foreground, background);
  assert.ok(ratio >= 4.5, `${foreground}/${background} is only ${ratio.toFixed(2)}:1`);
}

assert.match(tokens, /--touch-target-min:\s*3rem;/);
assert.match(tokens, /--touch-target-gap:\s*0\.5rem;/);
assert.match(tokens, /--font-size-body:\s*1rem;/);
assert.match(tokens, /--font-size-metric:\s*1\.5rem;/);
assert.match(tokens, /prefers-reduced-motion:\s*reduce/);
assert.match(components, /min-block-size:\s*var\(--touch-target-min\)/);
assert.match(components, /gap:\s*var\(--touch-target-gap\)/);


assert.match(appStyles, /\.bottom-nav\s*\{[^}]*position:\s*fixed/s);
assert.match(appStyles, /grid-template-columns:\s*repeat\(4,\s*minmax\(0,\s*1fr\)\)/);
assert.match(appStyles, /env\(safe-area-inset-bottom\)/);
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

console.log(`${textPairs.length} contrast pairs passed at 4.5:1 or better.`);
console.log("Design tokens, required components, states, safety text and ARIA checks passed.");
