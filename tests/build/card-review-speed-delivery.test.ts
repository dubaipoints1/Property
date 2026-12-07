import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cardReviewItalicFace, inlineCardReviewSpeed, reviewSpeedPlan, transformCardReviewSpeed } from "../../scripts/build/card-review-speed-delivery.mjs";
import planned from "../../scripts/build/card-review-speed-routes.json" with { type: "json" };
import proof from "../../src/assets/fonts/card-review-italic.manifest.json" with { type: "json" };
import { extractInlineScripts } from "../../scripts/build/csp-hashes.mjs";

const hints = ["/_astro/newsreader-latin-wght-normal-site.normal.woff2", "/_astro/geist-latin-wght-normal-site.normal.woff2"];
const css = hints.map(href => `@font-face{font-family:test;src:url("${href}")}`).join("") +
  '.dp-cr-body{font-family:var(--font-editorial)}';
const fixtureFont = Buffer.from("wOF2fixture");
const fixtureAsset = `newsreader-latin-wght-italic-card-review.${createHash("sha256").update(fixtureFont).digest("hex").slice(0,16)}.woff2`;
const face = {
  asset: fixtureAsset,
  bytes: fixtureFont,
  html: `<style data-dp-card-review-italic="@fixture">@font-face{font-family:"Newsreader Variable";font-style:italic;src:url("/_astro/${fixtureAsset}")}</style>`,
  reviews: { "example-first": ["Pending"], "example-last": ["Pending"] },
};
const scope = { deferRelatedArt: ["example-first"], compactItalic: ["example-first", "example-last"], inlineCss: ["example-first"] };
const intro = '<h1>Card</h1><article class="dp-cr-body">Editorial content; never read this example as terms.</article>';
function scene(slug: string, options: { sku?: string; body?: string; css?: boolean; extra?: string } = {}) {
  const { sku = slug, body = intro, css = false, extra = "" } = options;
  return '<!doctype html><html><head>' + `<link rel="canonical" href="https://dubaipoints.ae/cards/${slug}/">` +
    '<script type="application/ld+json">' + JSON.stringify({ "@type": ["FinancialProduct", "Product"], sku }) + '</script>' +
    (css ? '<link rel="stylesheet" href="/_astro/review.css">' +
      hints.map(href => `<link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin>`).join("") : "") +
    '<script>document.title="retained"</script>' + extra + '</head><body>' + body + '</body></html>';
}

test("review delivery is exact, order-preserving and idempotent, with untouched routes", async () => {
  const root = await mkdtemp(join(tmpdir(), "dp-card-review-speed-"));
  const file = (slug: string) => join(root, "cards", slug, "index.html");
  const inputs = {
    "example-first": scene("example-first", { css: true }),
    "example-last": scene("example-last"),
    "example-other": scene("example-other", { css: true }),
  };
  try {
    await mkdir(join(root, "_astro"));
    await writeFile(join(root, "_astro/review.css"), css);
    for (const [slug, text] of Object.entries(inputs)) {
      await mkdir(join(root, "cards", slug), { recursive: true });
      await writeFile(file(slug), text);
    }
    const lateMismatch = [
      [scene("example-last", { sku: "example-other" }), /product identity mismatch/],
      [scene("example-other"), /route identity mismatch/],
      [scene("example-last", { body: `<noscript>${intro}</noscript>` }), /route identity mismatch/],
    ] as const;
    for (const [markup, expected] of lateMismatch) {
      await writeFile(file("example-last"), markup);
      await assert.rejects(inlineCardReviewSpeed(root, scope, face), expected);
      assert.equal(await readFile(file("example-first"), "utf8"), inputs["example-first"]);
    }
    await writeFile(file("example-last"), inputs["example-last"]);
    const rows = await inlineCardReviewSpeed(root, scope, face);
    assert.deepEqual(rows.map(row => [row.route, row.inlinedCount]), [["/cards/example-first/", 2], ["/cards/example-last/", 1]]);
    assert.deepEqual(await readFile(join(root, "_astro", fixtureAsset)), fixtureFont);
    for (const slug of ["example-first", "example-last"] as const) {
      const output = await readFile(file(slug), "utf8");
      assert.ok(output.includes(face.html + "</head>"));
      assert.equal(output.split("<body>")[1], inputs[slug].split("<body>")[1]);
      assert.deepEqual(extractInlineScripts(output), extractInlineScripts(inputs[slug]));
      if (slug === "example-first") {
        assert.equal(output.match(/data-dp-manual-card-css="[^"]+" data-dp-css-sha256="[a-f0-9]+">([^<]+)<\/style>/)?.[1], css);
        assert.ok(output.indexOf('rel="preload"') < output.indexOf('data-dp-manual-card-css'));
      }
    }
    assert.ok((await inlineCardReviewSpeed(root, scope, face)).every(row => row.inlinedCount === 0));
    assert.equal(await readFile(file("example-other"), "utf8"), inputs["example-other"]);
    await writeFile(join(root, "_astro", fixtureAsset), "wrong collision");
    await assert.rejects(inlineCardReviewSpeed(root, scope, face), /EEXIST/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("review delivery rejects duplicate scope, traversal, stale marker, order drift and missing proof", () => {
  assert.throws(() => reviewSpeedPlan({ ...scope, compactItalic: ["example-first", "example-first"] }), /Invalid card-review speed group/);
  assert.throws(() => reviewSpeedPlan({ ...scope, inlineCss: ["../../example-first"] }), /Invalid card-review speed group/);
  const policy = reviewSpeedPlan(scope)["/cards/example-last/"];
  const noRead = () => { throw Error("unexpected CSS read"); };
  const incorrectMarker = face.html.replace("@fixture", "@old");
  assert.throws(() => transformCardReviewSpeed(scene("example-last", { extra: incorrectMarker }), noRead, policy, face), /declaration identity or order mismatch/);
  assert.throws(() => transformCardReviewSpeed(scene("example-last", { extra: face.html + "<!--later-->" }), noRead, policy, face), /declaration identity or order mismatch/);
  assert.throws(() => transformCardReviewSpeed(scene("example-last"), noRead, policy, { ...face, reviews: {} }), /text proof missing/);
});

test("NBK UAE Visa Classic keeps related issuer faces deferred without changing its hero", async () => {
  assert.ok(planned.deferRelatedArt.includes("nbk-visa-classic"), "the related Gold asset previously exceeded Classic's measured mobile budget");
  const layout = await readFile(new URL("../../src/layouts/CardReviewLayout.astro", import.meta.url), "utf8");
  assert.match(layout, /<figure slot="media" class="dp-card-summary-figure">\s*<span[^>]+>\s*<img[\s\S]*?loading="eager"[\s\S]*?<figcaption>Card image: \{bankName\}<\/figcaption>/);
  assert.match(layout, /measuredRelatedArtDeferral && getCardArt\(c\.slug\)[\s\S]*?<template data-related-card-art>\s*<CardImage[\s\S]*?<noscript><CardImage/);
});

test("exact issued font has source equivalence, current corpus coverage and original fallbacks", async () => {
  const checked = await cardReviewItalicFace();
  const codepoints = new Set([...proof.invariants.codepoints, ...proof.fallbackCodepoints]);
  assert.ok(proof.bytes < 20_000 && proof.reviewCount === Object.keys(proof.reviews).length);
  assert.ok(proof.invariants.axesEqual && proof.invariants.cmapEqual && proof.invariants.outlinesAndVariableAdvancesEqual);
  assert.ok(proof.shaping.allEqual && proof.shaping.stringsCompared >= 100 && codepoints.has(0x30));
  assert.ok(checked.html.includes("font-family:\"Newsreader Variable\""));
  assert.ok(checked.html.includes(`url("/_astro/${checked.asset}")`) && !checked.html.includes("data:"));
  for (const slug of planned.compactItalic) {
    const phrases: string[] = checked.reviews[slug];
    assert.ok(phrases?.length, `no original display text for ${slug}`);
    for (const phrase of phrases) {
      assert.ok(proof.proofTexts.includes(phrase), `unproved string on ${slug}`);
      for (const char of phrase) assert.ok(codepoints.has(char.codePointAt(0)!), `unproved character in ${slug}`);
    }
  }
});
