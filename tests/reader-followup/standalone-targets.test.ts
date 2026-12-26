// Source-level recurrence guards, not a browser or WCAG certification.
// The separate before/after render record checks actual target rectangles,
// native-radio interaction and header/hero geometry in the built pages.
// 44px is the house target; WCAG 2.1's 2.5.5 is AAA, with exceptions.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (file: string) => readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");
const header = read("src/components/Header.astro");
const footer = read("src/components/Footer.astro");
const home = read("src/pages/index.astro");
const strip = read("src/components/HomeEditorialStrip.astro");
const photo = read("src/styles/home-photo-edition.css");
const global = read("src/styles/global.css");
const homeGlobal = read("src/styles/home-global.css");

function rule(source: string, selector: string) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const matches = [...source.matchAll(new RegExp(`${escaped}\\s*\\{([^{}]*)\\}`, "g"))];
  assert.ok(matches.length, `Missing ${selector} rule`);
  return matches[0][1];
}

function houseTarget(css: string, inline = false) {
  assert.match(css, /display:\s*inline-flex\s*;/);
  assert.match(css, /align-items:\s*center\s*;/);
  assert.match(css, /min-block-size:\s*var\(--dp-ui-control\)\s*;/);
  if (inline) assert.match(css, /min-inline-size:\s*var\(--dp-ui-control\)\s*;/);
  assert.doesNotMatch(css, /position:\s*absolute|inset:\s*-/);
}

test("header wordmark enlarges the native anchor without changing the fixed header or lettering", () => {
  houseTarget(rule(header, ".dp-wordmark"));
  assert.match(rule(header, ".dp-header-inner"), /height:\s*56px\s*;/);
  assert.match(rule(header, ".dp-wordmark-text"), /font-size:\s*22px\s*;/);
  assert.match(header, /<a href="\/" class="dp-wordmark" aria-label="DubaiPoints home">/);
});

test("footer brand, short navigation and standalone contact use real non-overlapping link targets", () => {
  houseTarget(rule(footer, ".dp-footer-wordmark"));
  houseTarget(rule(footer, ".dp-footer-col a"), true);
  houseTarget(rule(footer, ".dp-footer-bottom a"));
  assert.match(footer, /<a href="mailto:info@dubaipoints\.ae">info@dubaipoints\.ae<\/a>/);
  assert.match(footer, /\.dp-footer a:focus-visible\s*\{[^}]*outline:/);
});

test("the retained editorial strip and the new Photo Edition keep house-sized links", () => {
  assert.match(rule(strip, "h3 a"), /display:\s*block;.*min-block-size:\s*var\(--dp-ui-control\)/);
  houseTarget(rule(strip, ".dp-home-editorial-archive"), true);
  houseTarget(rule(strip, ".dp-home-editorial-links a"));
  assert.match(strip, /a:focus-visible(?:\s*,[^{}]*)?\s*\{[^}]*outline:/);
  assert.match(rule(photo, ".dp-photo-title h3 a"), /display:\s*inline-block;[^}]*min-height:\s*44px/);
  assert.match(rule(photo, ":is(.dp-photo-verify, .dp-photo-section-head a, .dp-photo-all-guides, .dp-photo-links a)"), /display:\s*inline-flex;[^}]*min-height:\s*44px/);
  assert.match(rule(photo, ".dp-photo-tools a"), /display:\s*flex;[^}]*min-height:\s*47px/);
  assert.match(rule(photo, ":is(a, button, [tabindex]):focus-visible"), /outline: 2px solid var\(--green\)/);
});

test("goal labels, not invisible radio rectangles, own the touch area in both stylesheet deliveries", () => {
  const labels = rule(global, ".dps-pills label");
  houseTarget(labels);
  assert.equal(rule(homeGlobal, ".dps-pills label"), labels);
  const radio = rule(global, ".dps-radio");
  assert.match(radio, /opacity:\s*0\s*;/);
  assert.doesNotMatch(radio, /display:\s*none|visibility:\s*hidden/);
  for (const goal of ["travel", "cashback", "welcome", "first"]) {
    assert.doesNotMatch(home, /name="dps-goal"/, "the Photo Edition no longer mounts the strategy panel");
    assert.ok(global.includes(`#dps-${goal}:focus-visible ~ .dps-pills label[for="dps-${goal}"]`));
    assert.ok(global.includes(`#dps-${goal}:checked ~ .dps-panel.is-${goal}`));
  }
});
