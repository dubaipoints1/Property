import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { GUIDE_COMPARISON_ART_ROUTES } from "../../src/lib/guideComparisonArtwork.mjs";
import { textGuideItalicFace, inlineTextGuideStyles, inlinePointsGuideStyles, IHG_POINTS_GUIDE } from "../../scripts/build/guide-text-style-delivery.mjs";
const routes: string[] = JSON.parse(readFileSync(new URL("../../scripts/build/guide-text-speed-routes.json",import.meta.url),"utf8"));
const serif="/_astro/newsreader-latin-wght-normal-site.NORMAL.woff2",italic="/_astro/newsreader-latin-wght-italic-site.ITALIC.woff2";
const geist="/_astro/geist-latin-wght-normal-site.SANS.woff2";
const hint=(href:string)=>'<link rel="preload" href="'+href+'" as="font" type="font/woff2" crossorigin>';
const cssA=[serif,italic,geist].map(f=>'@font-face{font-family:Fixture;src:url('+f+')}').join("");
const cssB=".guide{max-inline-size:680px}";
const assetA="/_astro/text-guide-a.css",assetB="/_astro/text-guide-b.css";
const body='<h2 id="terms">Published terms</h2><p>Exact date and author.</p><a href="/cards/finder/">Check your options</a>'
  +'<img src="/images/stock/original.webp" loading="lazy" width="680" height="420" alt="Original photograph">'
  +'<script>window.fixture = "unchanged";</script>';
const original=(route:string,deck:string)=>'<html><head><link rel="canonical" href="https://dubaipoints.ae'+route+'">'
  +'<title>Headline</title><script type="application/ld+json">{"name":"unchanged"}</script>'
  +'<link rel="stylesheet" href="'+assetA+'">'+hint(serif)+hint(geist)+'<link rel="stylesheet" href="'+assetB+'">'
  +'</head><body><article class="dp-reading-shell"><header class="dp-reading-head"><div><h1>Guide</h1><p class="deck">'+deck
  +'</p></div></header>'+body+'</article></body></html>';
const marker=(href:string,css:string)=>'<style data-dp-manual-card-css="'+href+'" data-dp-css-sha256="'
  +createHash("sha256").update(css).digest("hex")+'">'+css+'</style>';

test("IHG points guide: inline only exact CSS in order, retaining fonts, body and other routes", async t => {
  const d = await mkdtemp(path.join(tmpdir(), "dp-ihg-guide-"));
  t.after(() => rm(d, { recursive: true, force: true }));
  const leaf = path.join(d, IHG_POINTS_GUIDE, "index.html");
  const neighbour = path.join(d, "guides/index.html");
  await mkdir(path.dirname(leaf), { recursive: true });
  await mkdir(path.join(d, "_astro"));
  await writeFile(path.join(d, assetA), cssA);
  await writeFile(path.join(d, assetB), cssB);
  const before = original(IHG_POINTS_GUIDE, "Package points");
  await writeFile(leaf, before);
  await writeFile(neighbour, "not in scope");
  assert.equal((await inlinePointsGuideStyles(d))[0].inlinedCount, 2);
  const actual = await readFile(leaf, "utf8");
  assert.equal(actual, before.replace('<link rel="stylesheet" href="'+assetA+'">', marker(assetA,cssA).replace("manual-card-css","text-guide-css"))
    .replace('<link rel="stylesheet" href="'+assetB+'">', marker(assetB,cssB).replace("manual-card-css","text-guide-css")));
  assert.equal((await inlinePointsGuideStyles(d))[0].inlinedCount, 0);
  assert.equal(await readFile(neighbour, "utf8"), "not in scope");
  for (const wrong of [before.replace(IHG_POINTS_GUIDE,"/guides/"),before.replace("dp-reading-shell","another-shell"),before.replace("<head>","<head><template></template>")]) {
    await writeFile(leaf, wrong);
    await assert.rejects(inlinePointsGuideStyles(d), /identity|inert markup/);
    assert.equal(await readFile(leaf, "utf8"), wrong);
  }
});

test("28 exact text guides change delivery only; comparison guides, first-card and index untouched",async t=>{
  assert.equal(new Set(routes).size,28);
  assert.ok(routes.every(r=>!GUIDE_COMPARISON_ART_ROUTES.includes(r)&&!r.includes("first-credit-card")));
  const d=await mkdtemp(path.join(tmpdir(),"dp-text-guides-fixture-"));
  t.after(()=>rm(d,{recursive:true,force:true}));
  const font=await textGuideItalicFace();
  assert.ok(font.binary.length > 20_000 && font.binary.length < 29_000);
  const offscope=["/guides/",...GUIDE_COMPARISON_ART_ROUTES,"/guides/expat-starter-first-credit-card/"];
  const previous=Object.fromEntries(routes.map(r=>[r,original(r,font.decks[r].deck)]));
  const leaf=(route:string)=>path.join(d,route,"index.html");
  for(const route of [...routes,...offscope]){
    await mkdir(path.dirname(leaf(route)),{recursive:true});
    await writeFile(leaf(route),previous[route]??"untouched");
  }
  await mkdir(path.join(d,"_astro"),{recursive:true});
  await writeFile(path.join(d,assetA),cssA);
  await writeFile(path.join(d,assetB),cssB);
  const first=await inlineTextGuideStyles(d);
  assert.equal(first.length,28);
  assert.ok(first.every(r=>r.inlinedCount===3));
  assert.ok((await inlineTextGuideStyles(d)).every(r=>r.inlinedCount===0));
  for(const route of routes){
    const actual=await readFile(leaf(route),"utf8"),before=previous[route];
    assert.equal(actual.slice(actual.indexOf("</head>")),before.slice(before.indexOf("</head>")),route+" whole body");
    assert.ok(actual.includes(hint(serif)+hint(geist)+marker(assetA,cssA)+marker(assetB,cssB)+font.css));
  }
  for(const route of offscope)assert.equal(await readFile(leaf(route),"utf8"),"untouched");
  assert.deepEqual(await readFile(path.join(d,"_astro",font.asset)),font.binary);
  // A drifted deck cannot partially rewrite a route or generate another asset.
  const route=routes.at(-1)!;
  const changed=previous[route].replace(font.decks[route].deck,"changed deck");
  await writeFile(leaf(route),changed);
  await assert.rejects(()=>inlineTextGuideStyles(d),/identity|mismatch/);
  assert.equal(await readFile(leaf(route),"utf8"),changed);
});
