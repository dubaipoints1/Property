import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { inlinePolandGuideStyles, polandGuideFaceBundle, POLAND_GUIDE, transformPolandGuideStyles } from "../../scripts/build/poland-guide-style-delivery.mjs";

const hrefA="/_astro/poland-style-a.css",hrefB="/_astro/poland-style-b.css";
const normal="/_astro/newsreader-latin-wght-normal-site.N.woff2",geist="/_astro/geist-latin-wght-normal-site.G.woff2";
const hint=(href:string)=>`<link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin>`;
const zh='Air Arabia lists December starts for Gdańsk and Katowice. Check which airport fits your trip, then compare your flight, baggage and onward travel.';
const body='<body><article class="dp-reading-shell"><header class="dp-reading-head"><div>'
  +'<h1>Flying from Sharjah to Poland in December? Pick your airport first</h1><p class="deck">'+zh+'</p>'
  +'</div></header><p>Gdańsk Lech Wałęsa Airport and Kraków</p><noscript><p>Full linked article.</p></noscript>'
  +'<a href="/guides/">Guides</a></article></body></html>';
const original='<html lang="en"><head><link rel="canonical" href="https://dubaipoints.ae'+POLAND_GUIDE+'">'
  +'<title>Article title</title><script type="application/ld+json">{"some":"schema"}</script>'
  +hint(normal)+hint(geist)+'<link rel="stylesheet" href="'+hrefA+'"><link rel="stylesheet" href="'+hrefB+'">'
  +'<script>window.testTracker="unchanged"</script></head>'+body;
const sha=(t:string)=>createHash("sha256").update(t).digest("hex");
const inlined=(href:string,css:string)=>`<style data-dp-manual-card-css="${href}" data-dp-css-sha256="${sha(css)}">${css}</style>`;
const fruit='@font-face{font-family:Fixture;src:url('+normal+')}@font-face{font-family:Fixture;src:url('+geist+')}';
const cssFor=(f:{family:string;style:string;weight:string;sourceHref:string;sourceRange:string})=>
  `@font-face{font-family:${f.family};font-style:${f.style};font-display:swap;font-weight:${f.weight};src:url(${f.sourceHref})format("woff2-variations");unicode-range:${f.sourceRange}}`;

test("original regional faces stay fallback; reduced WOFF2s declare the exact Polish glyphs in their original regions",async()=>{
  const f=await polandGuideFaceBundle();
  assert.equal(f.bundle.length,3);
  assert.deepEqual(f.bundle.slice(1).map(x=>x.unicodeRange),["U+0119,U+0142,U+0144","U+0119,U+0142,U+0144"]);
  assert.match(f.bundle[0].unicodeRange,/U\+00F3/);
  for(const s of ["U+0119","U+0142","U+0144"]) assert.ok(!f.bundle[0].unicodeRange.includes(s));
  assert.ok(f.bundle.reduce((n,face)=>n+face.sourceBytes-face.bytes,0)>68_000);
  const cssA=fruit+f.bundle.map(cssFor).join("");
  const cssB=".guide{max-inline-size:680px}";
  const transform=(_url:string)=>_url===hrefA?cssA:cssB;
  const out=transformPolandGuideStyles(original,transform,f);
  assert.equal(out.html,original.replace('<link rel="stylesheet" href="'+hrefA+'">',inlined(hrefA,cssA))
    .replace('<link rel="stylesheet" href="'+hrefB+'">',inlined(hrefB,cssB)).replace("</head>",f.css+"</head>"));
  assert.equal(out.inlinedCount,3);
  assert.deepEqual(transformPolandGuideStyles(out.html,()=>{throw Error("replay should not read CSS")},f).inlinedCount,0);
  assert.throws(()=>transformPolandGuideStyles(original,()=>fruit,f),/original region fell out/);
  assert.throws(()=>transformPolandGuideStyles(out.html.replace(f.css,f.css.replace("U+0119","U+0118")),transform,f),/scoped rules drift/);
});

test("the postbuild touches exactly the audited one guide and rejects source-byte drift",async t=>{
  const fs=await mkdtemp(path.join(tmpdir(),"dp-poland-scope-test-"));
  t.after(()=>rm(fs,{recursive:true,force:true}));
  const fonts=await polandGuideFaceBundle();
  const leaf=(route:string)=>path.join(fs,route,"index.html");
  const others=["/","/guides/","/guides/uae-airport-lounges-card-access-2026/","/guides/expat-starter-first-credit-card/"];
  for(const r of [POLAND_GUIDE,...others]){
    await mkdir(path.dirname(leaf(r)),{recursive:true});
    await writeFile(leaf(r),r===POLAND_GUIDE?original:"unaffected");
  }
  await mkdir(path.join(fs,"_astro"));
  await writeFile(path.join(fs,hrefA),fruit+fonts.bundle.map(cssFor).join(""));
  await writeFile(path.join(fs,hrefB),".guide{max-inline-size:680px}");
  for(const f of fonts.bundle){
    const p=f.sourcePrefix.endsWith("-site")?"../../src/assets/fonts/newsreader-latin-wght-italic-site.woff2"
      :"../../node_modules/@fontsource-variable/"+f.vendor+"/files/"+f.sourcePrefix+".woff2";
    await writeFile(path.join(fs,f.sourceHref),await readFile(new URL(p,import.meta.url)));
  }
  assert.deepEqual((await inlinePolandGuideStyles(fs)).map(r=>r.route),[POLAND_GUIDE]);
  for(const r of others) assert.equal(await readFile(leaf(r),"utf8"),"unaffected");
  const modified=await readFile(leaf(POLAND_GUIDE),"utf8");
  assert.equal(modified.slice(modified.indexOf("<body>")),body);
  for(const f of fonts.bundle) assert.deepEqual(await readFile(path.join(fs,"/_astro/",f.asset)),f.binary);
  const invalid=modified.replace("Gdańsk","Gdansk");
  await writeFile(leaf(POLAND_GUIDE),invalid);
  await assert.rejects(()=>inlinePolandGuideStyles(fs),/route identity mismatch/);
  await writeFile(leaf(POLAND_GUIDE),modified);
  await writeFile(path.join(fs,fonts.bundle[2].sourceHref),"not the pinned asset");
  await assert.rejects(()=>inlinePolandGuideStyles(fs),/compiled asset identity drift/);
  assert.equal(await readFile(leaf(POLAND_GUIDE),"utf8"),modified);
});
