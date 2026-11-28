import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import {
  inlineRewardsCalculatorStyles,
  transformRewardsCalculatorStyles,
} from "../../scripts/build/rewards-calculator-style-delivery.mjs";
const cssPath = "/_astro/calculator.exact.css";
const originalNormal = "/_astro/newsreader-latin-wght-normal-site.EXAMPLE.woff2";
const originalFull = "/_astro/newsreader-latin-wght-normal.ORIGINAL.woff2";
const face = {siteHref: originalNormal, fullHref: originalFull};
const geist = "/_astro/geist-latin-wght-normal-site.GEIST.woff2";
const hint = (href: string) => '<link rel="preload" href="' + href + '" as="font" type="font/woff2" crossorigin>';
const css = ".dp-calc{display:grid}@font-face{font-family:Newsreader Variable;font-style:normal;src:url(" + originalFull + ")}"
  + "@font-face{font-family:Newsreader Variable;font-style:normal;src:url(" + originalNormal + ");unicode-range:U+0020-007E}"
  + "@font-face{font-family:Geist Variable;font-style:normal;src:url(" + geist + ")}";
const body = '<body><h1>UAE card rewards calculator</h1><astro-island component-url="/_astro/RewardsCalculator.Exact.js">'
  + '<form class="dp-calc-form" aria-label="Monthly spend by category"></form></astro-island>'
  + '<section id="methodology"><h2>Methodology</h2></section></body>';
const html = '<!doctype html><html><head><link rel="canonical" href="https://dubaipoints.ae/calculator/">'
  + '<meta name="description" content="Exact copy"><script type="application/ld+json">{}</script>'
  + '<link rel="stylesheet" href="' + cssPath + '">' + hint(originalNormal) + hint(geist)
  + '</head>' + body + '</html>';
const source = (href: string) => {
  assert.equal(href, cssPath);
  return css;
};

test("both existing Latin ranges share the exact original face and one matching preload", () => {
  const result = transformRewardsCalculatorStyles(html,source,face);
  assert.equal(result.inlinedCount,1);
  assert.equal(result.html.split("<body>")[1],html.split("<body>")[1]);
  const coalesced = css.replace(originalNormal,originalFull);
  const marker = '<style data-dp-manual-card-css="' + cssPath + '" data-dp-css-sha256="'
    + createHash("sha256").update(coalesced).digest("hex") + '">' + coalesced + '</style>';
  assert.equal(result.html.split(marker).length,2);
  assert.ok(result.html.includes(hint(originalFull) + hint(geist) + marker));
  assert.ok(result.html.includes(coalesced));
  assert.ok(result.html.endsWith("<!-- dp-rewards-calculator-original-latin --></head>" + body + "</html>"));
  assert.doesNotMatch(result.html,/rel="stylesheet"/);
  assert.equal(result.html.includes(hint(originalNormal)),false);
  const replay = transformRewardsCalculatorStyles(result.html,source,face);
  assert.equal(replay.inlinedCount,0);
  assert.equal(replay.html,result.html);
});

test("font, stylesheet and route identity drift fail closed", () => {
  assert.throws(() => transformRewardsCalculatorStyles(html.replace(hint(originalNormal),""),source,face),/preload identity/);
  assert.throws(() => transformRewardsCalculatorStyles(html,() => css.replace(originalFull,originalNormal),face),/original Latin CSS/);
  assert.throws(() => transformRewardsCalculatorStyles(html,() => css + "@import url(/);",face),/@import/);
  assert.throws(() => transformRewardsCalculatorStyles(html.replace(hint(originalNormal),hint(originalFull)),source,face),/preload identity/);
  assert.throws(() => transformRewardsCalculatorStyles(html.replace("/calculator/\"", "/calculator/interest/\""),source,face),/canonical mismatch/);
});

test("only the rewards calculator page changes; both font files and original CSS are unchanged", async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(),"dp-rewards-css-test-"));
  t.after(async () => {
    // The fixture contains only the files created by this test.
    const {rm} = await import("node:fs/promises");
    await rm(dir,{recursive:true,force:true});
  });
  for(const part of ["_astro","calculator","salary-transfer/calculator","cards"]) {
    await mkdir(path.join(dir,part),{recursive:true});
  }
  await writeFile(path.join(dir,"_astro/calculator.exact.css"),css);
  await writeFile(path.join(dir,"calculator/index.html"),html);
  await writeFile(path.join(dir,"salary-transfer/calculator/index.html"),"unchanged salary calculator");
  await writeFile(path.join(dir,"cards/index.html"),"unchanged directory");
  const shared = await readFile(new URL("../../src/assets/fonts/newsreader-latin-wght-normal-site.woff2",import.meta.url));
  const original = await readFile(new URL("../../node_modules/@fontsource-variable/newsreader/files/newsreader-latin-wght-normal.woff2",import.meta.url));
  await writeFile(path.join(dir,originalNormal),shared);
  await writeFile(path.join(dir,originalFull),original);
  assert.equal((await inlineRewardsCalculatorStyles(dir))[0].inlinedCount,1);
  assert.equal((await inlineRewardsCalculatorStyles(dir))[0].inlinedCount,0);
  assert.deepEqual(await readFile(path.join(dir,originalNormal)),shared);
  assert.deepEqual(await readFile(path.join(dir,originalFull)),original);
  assert.equal(await readFile(path.join(dir,"salary-transfer/calculator/index.html"),"utf8"),"unchanged salary calculator");
  assert.equal(await readFile(path.join(dir,"cards/index.html"),"utf8"),"unchanged directory");
  assert.equal(await readFile(path.join(dir,"_astro/calculator.exact.css"),"utf8"),css);
});
