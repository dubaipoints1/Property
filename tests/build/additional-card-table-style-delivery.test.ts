import assert from "node:assert/strict";
import test from "node:test";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  ADDITIONAL_CARD_TABLE_STYLE_ROUTES, additionalCardTableFontDeclaration, inlineAdditionalCardTableStyles,
} from "../../scripts/build/additional-card-table-style-delivery.mjs";
import { CARD_TABLE_STYLE_ROUTES } from "../../scripts/build/card-table-style-delivery.mjs";
import { extractInlineScripts } from "../../scripts/build/csp-hashes.mjs";

test("additional card table artwork reuses the observer on six exact routes only", async () => {
  const layout = await readFile(new URL("../../src/layouts/ComparisonTableLayout.astro", import.meta.url), "utf8");
  const routes = layout.match(/const additionalViewportArtwork = \[([\s\S]*?)\]\.includes\(Astro\.url\.pathname\)/)?.[1];
  assert.ok(routes);
  assert.deepEqual([...routes.matchAll(/"(\/cards\/[^\"]+)"/g)].map(match => match[1]), ADDITIONAL_CARD_TABLE_STYLE_ROUTES);
  assert.deepEqual(ADDITIONAL_CARD_TABLE_STYLE_ROUTES, [
    "/cards/salary/5000/", "/cards/salary/8000/", "/cards/salary/12000/",
    "/cards/salary/20000/", "/cards/salary/30000/", "/cards/perks/lounge-access/",
  ]);
  assert.match(layout, /\]\.includes\(Astro\.url\.pathname\) \|\| additionalViewportArtwork;/);
});

test("six verified decks use exact styles and the original italic subset with dynamic counts", async () => {
  const root = await mkdtemp(join(tmpdir(), "dp-additional-card-table-"));
  const file = (route: string) => join(root, route, "index.html");
  const { decks, patterns, exact, asset, binary } = await additionalCardTableFontDeclaration();
  const hints = ["/_astro/newsreader-latin-wght-normal-site.a.woff2", "/_astro/geist-latin-wght-normal-site.b.woff2"];
  const css = hints.map(href => `@font-face{font-family:test;src:url("${href}")}`).join("") + ".dp-compare-table{color:var(--ink)}";
  const deckFor = (route: string) => (decks[route] ?? "Other table.").replace("{count}", "109");
  const scene = (route: string, deck = deckFor(route)) => `<!doctype html><html><head><link rel="canonical" href="https://dubaipoints.ae${route}">` +
    hints.map(href => `<link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin>`).join("") +
    '<link rel="stylesheet" href="/_astro/shared.css"><script>document.title="retained"</script></head><body>' +
    `<header class="dp-pagehead is-narrow dp-cmp-head"><h1>Cards</h1><p class="deck">${deck}</p></header>` +
    '<div class="dp-compare-wrap" data-dp-comparison-artwork="true">' +
    '<table class="dp-compare-table"><tbody><tr><th>Card</th><td>AED 0</td></tr></tbody></table></div>' +
    '<p><em>published</em></p><script type="module" src="/scripts/card-category-art.mjs"></script></body></html>';
  const own = [...ADDITIONAL_CARD_TABLE_STYLE_ROUTES];
  const untouched = ["/", "/cards/", "/cards/salary/", "/cards/salary/5001/", "/cards/perks/golf/",
    "/cards/perks/travel-insurance/", "/salary-transfer/", ...CARD_TABLE_STYLE_ROUTES];
  const salary = own[0], lounge = own.at(-1)!;
  assert.ok(patterns[salary].test(decks[salary].replace("{count}", "0")));
  assert.ok(patterns[salary].test(decks[salary].replace("{count}", "214")));
  assert.ok(!patterns[salary].test(decks[salary].replace("{count}", "01")));
  assert.ok(!patterns[salary].test(decks[salary].replace("{count}", "9").replace("5,000", "8,000")));
  assert.ok(!patterns[lounge].test(decks[lounge].replace("annual fee", "fees")));
  try {
    await mkdir(join(root, "_astro"));
    await writeFile(join(root, "_astro/shared.css"), css);
    for (const route of [...own, ...untouched]) {
      await mkdir(join(root, route), { recursive: true });
      await writeFile(file(route), scene(route));
    }
    await writeFile(file(lounge), scene(lounge, "Changed copy") + `<!--${scene(lounge)}-->`);
    await assert.rejects(inlineAdditionalCardTableStyles(root), /route identity mismatch/);
    assert.equal(await readFile(file(salary), "utf8"), scene(salary));
    await writeFile(file(lounge), scene(lounge));
    const font = join(root, "_astro", asset);
    await writeFile(font, "wrong font");
    await assert.rejects(inlineAdditionalCardTableStyles(root), /asset collision/);
    assert.equal(await readFile(file(salary), "utf8"), scene(salary));
    await rm(font);
    const rows = await inlineAdditionalCardTableStyles(root);
    assert.deepEqual(rows.map(row => row.route), own);
    assert.ok(rows.every(row => row.inlinedCount === 1));
    assert.ok((await readFile(font)).equals(binary));
    for (const route of own) {
      const text = await readFile(file(route), "utf8");
      assert.ok(text.includes(exact));
      assert.equal(text.match(/data-dp-card-table-css="[^\"]+" data-dp-css-sha256="[a-f0-9]+">([^<]+)<\/style>/)?.[1], css);
      assert.equal(text.split("<body>")[1], scene(route).split("<body>")[1]);
      assert.deepEqual(extractInlineScripts(text), extractInlineScripts(scene(route)));
      assert.ok(!text.includes(`rel="preload" href="/_astro/${asset}"`));
    }
    assert.ok((await inlineAdditionalCardTableStyles(root)).every(row => row.inlinedCount === 0));
    for (const route of untouched) assert.equal(await readFile(file(route), "utf8"), scene(route));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
