import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { transform } from "@astrojs/compiler";

const read = (file: string) => readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");
const filename = "src/components/HomeCardPicks.astro";
const source = read(filename);
const home = read("src/pages/index.astro");

test("the homepage mounts one compact picks rail following Quick tools without reviving any quadrant", async () => {
  const transformed = await transform(source, { filename });
  assert.equal(transformed.diagnostics.filter(diagnostic => diagnostic.severity === 1).length, 0);
  assert.equal((home.match(/<HomeCardPicks \/>/g) ?? []).length, 1);
  assert.ok(home.indexOf("<HomeJourneyHero />") < home.indexOf("<HomeEditorialStrip"));
  assert.ok(home.indexOf("<HomeEditorialStrip") < home.indexOf('id="tools"'));
  assert.ok(home.indexOf('id="tools"') < home.indexOf("<HomeCardPicks />"));
  assert.ok(home.indexOf("<HomeCardPicks />") < home.indexOf('<details class="hp-more-tools">'));
  assert.doesNotMatch(home, /<Home(?:Quadrants|Reporting|GuideQuadrant|SalaryQuadrant|CardExamples)\b/);
  assert.doesNotMatch(source, /data-home-quadrant|id="latest"|id="tools"/);
});

test("the rail uses only live unranked catalogue selections and manifest-backed issuer art", () => {
  assert.match(source, /selectHomeCardExamples\(getActiveCards\(\)\)/);
  assert.match(source, /art: getCardArt\(example\.slug\)/);
  assert.match(source, /<h2 id="hp-cards-h">Credit card picks<\/h2>/);
  assert.match(source, /Examples, not a ranking\./);
  assert.match(source, /href=\{pick\.reviewHref\} aria-labelledby=/);
  assert.match(source, /href="\/cards\/">All cards/);
  assert.match(source, /No card examples are available/);
  assert.match(source, /Issuer image unavailable/);
  assert.match(source, /Card image: \$\{pick\.bankName\}/);
  assert.match(source, /<template data-home-pick-photo><img/);
  assert.match(source, /<noscript><img/);
  assert.equal((source.match(/alt="" loading="lazy" decoding="async"/g) ?? []).length, 2);
  assert.equal((source.match(/\/scripts\/home-pick-art\.mjs/g) ?? []).length, 1);
  assert.doesNotMatch(source, /pick\.(?:facts|check|recordedLabel)|autoplay|setTimeout|setInterval|client:/);
});

test("reading, focus, swipe and review links do not depend on the deferred artwork script", () => {
  assert.match(source, /<ul\b[^>]*role="list"[^>]*tabindex="0"[^>]*data-home-picks-rail/);
  assert.match(source, /Swipe to browse/);
  assert.match(home, /\.dp-home-picks-rail\) \{[^}]*overflow-x: auto;[^}]*scroll-snap-type: inline mandatory/);
  assert.match(home, /\.dp-home-picks-rail > li\) \{[^}]*scroll-snap-align: center/);
  assert.match(home, /\.dp-home-picks :is\(a, ul, button\):focus-visible\)/);
  assert.match(home, /\.dp-home-picks-link\) \{[^}]*min-block-size: var\(--dp-ui-control, 44px\)/);
  assert.match(home, /\.dp-home-picks-art img\) \{[^}]*object-fit: contain/);
  assert.doesNotMatch(home, /\.dp-home-picks-art noscript\) \{[^}]*display:/,
    "Do not override the browser's no-script gating; with JS on the fallback HTML is literal text");
  assert.doesNotMatch(home.split("/* Keep the manual picks shelf")[1]?.split(".hp-more-tools")[0] ?? "",
    /scroll-behavior:\s*smooth|animation:|transition:|overflow:\s*hidden/);
});

test("the card artwork is unboxed; mobile arrows enhance rather than replace native swipe", () => {
  const linkStyles = home.match(/\.dp-home-picks-link\) \{([^}]+)}/)?.[1];
  assert.ok(linkStyles);
  assert.match(linkStyles, /justify-items: center/);
  assert.doesNotMatch(linkStyles, /\b(?:background|border|box-shadow)[\w-]*\s*:/);
  assert.match(source, /data-home-picks-nav hidden/);
  assert.match(source, /aria-label="Previous card" aria-controls="hp-cards-rail"/);
  assert.match(source, /aria-label="Next card" aria-controls="hp-cards-rail"/);
  assert.match(source, /<ul id="hp-cards-rail"\s/);
  assert.match(source, /role="status" data-home-picks-status/);
  assert.match(home, /\.dp-home-picks-status\) \{[^}]*overflow: clip;[^}]*clip-path: inset\(50%\)/);
  assert.match(home, /data-home-picks-enhanced\] > li:not\(\[data-home-pick-current\]\):not\(:focus-within\) \.dp-home-picks-copy\) \{ opacity: 0; }/);
});

test("keyboard browsing is scoped to the focused overflowing rail", () => {
  const loader = read("public/scripts/home-pick-art.mjs");
  assert.match(loader, /rail\.tabIndex = nav\.hidden \? -1 : 0/);
  assert.match(loader, /rail\.addEventListener\("keydown"/);
  assert.match(loader, /event\.target !== rail \|\| nav\.hidden/);
  for (const key of ["ArrowLeft", "ArrowRight", "Home", "End"]) assert.ok(loader.includes(`"${key}"`), key);
  assert.match(loader, /reducedMotion\.matches \? "instant" : "smooth"/);
});
