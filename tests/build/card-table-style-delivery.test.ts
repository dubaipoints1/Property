import assert from "node:assert/strict";
import test from "node:test";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CARD_TABLE_STYLE_ROUTES, inlineCardTableStyles, tableFontDeclaration } from "../../scripts/build/card-table-style-delivery.mjs";
import { extractInlineScripts } from "../../scripts/build/csp-hashes.mjs";

test("table delivery changes only three verified heads, preserving CSS, scripts, data, and copy", async () => {
  const root = await mkdtemp(join(tmpdir(), "dp-card-table-"));
  const file = (route: string) => join(root, route, "index.html");
  const { decks, exact, asset, binary } = await tableFontDeclaration();
  const hints = ["/_astro/newsreader-latin-wght-normal-site.a.woff2", "/_astro/geist-latin-wght-normal-site.b.woff2"];
  const css = hints.map(href => `@font-face{font-family:test;src:url("${href}")}`).join("") + ".dp-compare-table{color:var(--ink)}";
  const scene = (route: string, deck = decks[route]) => `<!doctype html><html><head><link rel="canonical" href="https://dubaipoints.ae${route}">` +
    hints.map(href => `<link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin>`).join("") +
    '<link rel="stylesheet" href="/_astro/shared.css"><script>document.title="retained"</script></head><body>' +
    `<header class="dp-pagehead is-narrow dp-cmp-head"><h1>Cards</h1><p class="deck">${deck}</p></header>` +
    '<table class="dp-compare-table"><tbody><tr><th>Card</th><td>AED 0</td></tr></tbody></table></body></html>';
  const own = [...CARD_TABLE_STYLE_ROUTES];
  const untouched = ["/", "/cards/", "/cards/finder/", "/cards/fees/", "/cards/salary/"];
  try {
    await mkdir(join(root, "_astro"));
    await writeFile(join(root, "_astro/shared.css"), css);
    for (const r of [...own, ...untouched]) {
      await mkdir(join(root, r), { recursive: true });
      await writeFile(file(r), scene(r));
    }
    const last = own.at(-1)!;
    await writeFile(file(last), scene(last, "Unexpected text"));
    await assert.rejects(inlineCardTableStyles(root), /route identity mismatch/);
    assert.equal(await readFile(file(own[0]), "utf8"), scene(own[0]));
    await writeFile(file(last), scene(last));
    const fontFile=join(root,"_astro",asset);
    await writeFile(fontFile, "wrong font");
    await assert.rejects(inlineCardTableStyles(root), /asset collision/);
    assert.equal(await readFile(file(last),"utf8"),scene(last));
    await rm(fontFile);
    const rows = await inlineCardTableStyles(root);
    assert.deepEqual(rows.map(row => row.route), own);
    assert.ok(rows.every(row => row.inlinedCount === 1));
    assert.ok((await readFile(fontFile)).equals(binary));
    for (const r of own) {
      const text = await readFile(file(r), "utf8");
      assert.ok(text.includes(exact));
      assert.equal(text.match(/data-dp-card-table-css="[^"]+" data-dp-css-sha256="[a-f0-9]+">([^<]+)<\/style>/)?.[1], css);
      assert.equal(text.split("<body>")[1], scene(r).split("<body>")[1]);
      assert.deepEqual(extractInlineScripts(text), extractInlineScripts(scene(r)));
    }
    assert.ok((await inlineCardTableStyles(root)).every(row => row.inlinedCount === 0));
    for (const r of untouched) assert.equal(await readFile(file(r), "utf8"), scene(r));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
