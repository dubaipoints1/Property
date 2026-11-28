import assert from "node:assert/strict";
import test from "node:test";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { dealsTrustFace, inlineDealsTrust, transformDealTrust } from "../../scripts/build/deals-trust-speed-delivery.mjs";
import routes from "../../scripts/build/deals-trust-speed-routes.json" with { type: "json" };
import proof from "../../src/assets/fonts/deals-trust-italic.manifest.json" with { type: "json" };

const scoped = ["/about/", "/deals/citi-dubai-parks-15pct/"];
const hints = ["/_astro/newsreader-latin-wght-normal-site.n.woff2","/_astro/geist-latin-wght-normal-site.g.woff2"];
const css = hints.map(href => `@font-face{font-family:test;src:url("${href}")}`).join("") + ".deck{font-style:italic}";
const fixture = (route: string, extra = "", wrongStructure = false) => {
  const article = route.startsWith("/deals/");
  const head = `<header class="dp-pagehead ${article ? "dp-reading-head" : "dp-trust-head"}"><h1>Example</h1><p class="deck">Deck source retained.</p></header>`;
  const deal = `<article class="dp-reading-shell">${head}<section data-deal-terms>Example terms</section><div data-deal-artwork><img src="/logos/partners/example.svg" alt=""></div></article>`;
  const trust = `${head}<article class="dp-trust-body"><a href="mailto:editor@example.invalid">Example contact</a></article>`;
  return '<!doctype html><html><head>' +
    `<link rel="canonical" href="https://dubaipoints.ae${route}"><link rel="stylesheet" href="/_astro/deal.css">` +
    hints.map(href => `<link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin>`).join("") +
    '<script>const unchanged=1</script>' + extra + '</head><body>' +
    (wrongStructure ? `<noscript>${deal}</noscript>` : article ? deal : trust) + '</body></html>';
};

test("Deal/Trust head delivery keeps assets, data, links and copy exact, and refuses partial HTML writes on identity drift", async () => {
  const root = await mkdtemp(join(tmpdir(),"dp-deals-trust-"));
  const file = (route: string) => join(root, route, "index.html");
  try {
    await mkdir(join(root, "_astro"));
    await writeFile(join(root, "_astro","deal.css"), css);
    for (const r of [...scoped, "/deals/", "/calculator/"]) {
      await mkdir(join(root, r), { recursive: true });
      await writeFile(file(r), fixture(r));
    }
    const {asset,binary,declaration} = await dealsTrustFace(scoped);
    await writeFile(file(scoped[1]),fixture(scoped[1],"",true));
    await assert.rejects(inlineDealsTrust(root, scoped), /route identity mismatch/);
    assert.equal(await readFile(file(scoped[0]),"utf8"),fixture(scoped[0]));
    await assert.rejects(readFile(join(root,"_astro",asset)),/ENOENT/);
    await writeFile(file(scoped[1]),fixture(scoped[1]));
    assert.ok((await inlineDealsTrust(root, scoped)).every(r => r.inlinedCount === 1));
    assert.deepEqual(await readFile(join(root,"_astro",asset)),binary);
    for (const route of scoped) {
      const result = await readFile(file(route),"utf8");
      assert.equal(result.split("<body>")[1],fixture(route).split("<body>")[1]);
      assert.ok(result.includes(declaration + "</head>"));
      assert.ok(result.includes('<script>const unchanged=1</script>'));
      assert.equal(result.match(/data-dp-deals-trust-css="[^"]+" data-dp-css-sha256="[a-f0-9]+">([^<]+)<\/style>/)?.[1], css);
    }
    assert.ok((await inlineDealsTrust(root, scoped)).every(r => r.inlinedCount === 0));
    for (const r of ["/deals/", "/calculator/"]) assert.equal(await readFile(file(r),"utf8"),fixture(r));
    await writeFile(join(root,"_astro",asset),"collision");
    await assert.rejects(inlineDealsTrust(root, scoped), /font collision/);
  } finally {
    await rm(root,{recursive:true,force:true});
  }
});

test("exact same-source font covers selected decks and current/archived date forms", async () => {
  const {declaration,asset} = await dealsTrustFace();
  const covered = new Set([...proof.invariants.codepoints,...proof.fallbackCodepoints]);
  assert.ok(proof.shaping.allEqual && proof.shaping.stringsCompared >= 100 && proof.invariants.axesEqual);
  for (const text of [...Object.values(proof.routes).flatMap(record => [record.deck,...record.other]),...proof.fixtures]) {
    assert.ok(proof.proofTexts.includes(text));
    for (const ch of text) assert.ok(covered.has(ch.codePointAt(0)!));
  }
  assert.ok(routes.every(route => Object.hasOwn(proof.routes,route)));
  assert.ok(declaration.includes(`url("/_astro/${asset}")`) && !declaration.includes("data:"));
  await assert.rejects(dealsTrustFace(["/deals/"]),/route scope/);
  await assert.rejects(dealsTrustFace(["/about/","/about/"]),/route scope/);
  await assert.rejects(dealsTrustFace(["/deals/nonexistent/"]),/proof, asset or route mismatch/);
  const first = transformDealTrust(fixture("/about/"),()=>css,declaration);
  assert.throws(()=>transformDealTrust(first.html.replace(declaration,declaration+"<!-- moved -->"),()=>css,declaration),/order mismatch/);
});
