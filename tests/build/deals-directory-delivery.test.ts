import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { inlineDealsDirectoryStyles } from "../../scripts/build/deals-directory-style-delivery.mjs";
import { planDealsDirectoryArtwork } from "../../scripts/build/deals-directory-art-delivery.mjs";
import { initialiseDealListingArt } from "../../src/scripts/dealListingArt.mjs";

test("Deal directory keeps featured original eager, and wraps exactly the secondary artwork with identical no-JS slots", () => {
  const page=readFileSync("src/pages/deals/index.astro","utf8");
  const postbuild=JSON.parse(readFileSync("package.json","utf8")).scripts.postbuild;
  const featured=page.slice(page.indexOf("{featured &&"),page.indexOf("{endingSoon.length > 0"));
  assert.match(featured,/<DealVisual[\s\S]+loading="eager"/);
  const visual=readFileSync("src/components/deals/DealVisual.astro","utf8");
  assert.match(visual,/const bankLoading = Astro\.url\.pathname === "\/deals\/" \? "lazy" : loading;/);
  assert.match(visual,/class="dp-deal-logo-mark"[^>]+loading=\{loading\}/);
  assert.match(visual,/<img src=\{bank\.src\}[^>]+loading=\{bankLoading\}/);
  assert.doesNotMatch(featured,/data-deal-art-slot/);
  assert.equal((page.match(/data-deal-listing-art data-deal-art-slot/g) ?? []).length,2);
  assert.doesNotMatch(page,/<template data-deal-art>/);
  assert.ok(postbuild.indexOf("pagefind --site dist") < postbuild.indexOf("deals-directory-art-delivery.mjs"));
  assert.match(page,/\[data-deal-art-slot\] \{ box-sizing: content-box; aspect-ratio: 1\.8; \}/);
  assert.match(page,/\[data-deal-art-slot\] \{ box-sizing: content-box; aspect-ratio: 1\.5; \}/);
  assert.match(page,/\[data-deal-art-slot\] \{ aspect-ratio: 1; \}/);
});

test("post-index artwork delivery copies only exact authored lower art and refuses drift", () => {
  const original='<img src="/logos/partners/example.png" alt="Approved mark"><span>Image credit</span>';
  const slot='<span class="dp-deal-listing-art" data-deal-listing-art data-deal-art-slot>'+original+'</span>';
  const start='<!doctype html><html><head><link rel="canonical" href="https://dubaipoints.ae/deals/"></head><body>' +
    '<div class="runway-deals-grid" data-deal-directory><a class="intel-featured" href="/deals/first/"><img src="/original.svg" alt=""></a>' +
    '<a class="intel-card" href="/deals/second/" aria-labelledby="terms"><p id="terms">Exact terms</p>';
  const end='</a></div></body></html>';
  const html=start+slot+end;
  const output=planDealsDirectoryArtwork(html);
  assert.equal(output.wrapped,1);
  assert.equal(output.html,start+slot.replace(original,`<template data-deal-art>${original}</template><noscript>${original}</noscript>`)+end);
  assert.deepEqual(planDealsDirectoryArtwork(output.html),{html:output.html,wrapped:0});
  assert.throws(()=>planDealsDirectoryArtwork(output.html.replace('<noscript><img','<noscript><img data-drift')),/no-JS artwork drift/);
  assert.throws(()=>planDealsDirectoryArtwork(html.replace('class="intel-card"','class="intel-featured"')),/secondary slot identity/);
  assert.throws(()=>planDealsDirectoryArtwork(html.replace('Approved mark">','Approved mark" onload="bad">')),/artwork markup drift/);
});

function makeSlot() {
  let revealed = 0;
  const content = {};
  const slot = {
    hidden:false,
    closest:()=>slot.hidden ? slot : null,
    querySelector:()=>revealed ? null : {
      content,
      replaceWith(value:unknown) {
        assert.equal(value, content);
        revealed++;
      }
    },
    revealed:()=>revealed,
  };
  return slot;
}

test("secondary art is inert until intersecting or focused, resumes after filter reveal and falls back if unsupported", () => {
  const seen = new Set();
  const first = makeSlot(), hidden = makeSlot(), keyboard = makeSlot(), unrelated = makeSlot();
  hidden.hidden=true;
  let observeCallback: (entries:unknown[])=>void = () => assert.fail("observer not created");
  class FakeObserver {
    constructor(cb: typeof observeCallback, options: { threshold: number }) {
      assert.deepEqual(options,{ threshold: 0.01 });
      observeCallback = cb;
    }
    observe(s:unknown) { seen.add(s); }
    unobserve(s:unknown) { seen.delete(s); }
  }
  let focus = (_e:unknown) => assert.fail("focus listener not created");
  const card = { closest:()=>null, querySelectorAll:()=>[keyboard,unrelated] };
  const directory = { querySelectorAll:()=>[first,hidden,keyboard], contains:(node:unknown)=>node===card,
    addEventListener(type:string,fn: typeof focus) { assert.equal(type,"focusin"); focus=fn; } };
  initialiseDealListingArt(directory,FakeObserver);
  assert.deepEqual([...seen],[first,hidden,keyboard]);
  observeCallback([{target:first,isIntersecting:true,intersectionRatio:0},{target:hidden,isIntersecting:true,intersectionRatio:0.2}]);
  assert.equal(first.revealed()+hidden.revealed(),0);
  observeCallback([{target:first,isIntersecting:true,intersectionRatio:0.3}]);
  assert.equal(first.revealed(),1);
  assert.equal(seen.has(first),false);
  hidden.hidden=false;
  observeCallback([{target:hidden,isIntersecting:true,intersectionRatio:0.2}]);
  assert.equal(hidden.revealed(),1);
  focus({target:{closest:()=>card}});
  focus({target:{closest:()=>card}});
  assert.equal(keyboard.revealed(),1);
  assert.equal(unrelated.revealed(),0);
  const fallback=makeSlot();
  initialiseDealListingArt({...directory,querySelectorAll:()=>[fallback]},null);
  assert.equal(fallback.revealed(),1);
});

test("Deals directory CSS surgery preserves entire body and scopes to the exact canonical", async () => {
  const tmp=await mkdtemp(join(tmpdir(),"dp-deals-directory-"));
  const file=(route:string)=>join(tmp,route,"index.html");
  const hints=["/_astro/newsreader-latin-wght-normal-site.n.woff2","/_astro/geist-latin-wght-normal-site.g.woff2"];
  const css=hints.map(href=>`@font-face{font-family:test;src:url("${href}")}`).join("") + ".specified{display:grid}";
  const fixture=(route:string)=>`<!doctype html><html><head><link rel="canonical" href="https://dubaipoints.ae${route}">` +
    '<link rel="stylesheet" href="/_astro/contract.css">' +
    hints.map(href=>`<link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin>`).join("") +
    '<script>const unchanged=1</script></head><body>' +
    '<header class="intel-pagehead runway-deals-head"><h1>Current deals.</h1></header>' +
    '<div class="intel-grid runway-deals-grid" data-deal-directory>' +
    '<a href="/deals/foo/" data-deal data-issuer="example" data-sector="travel">Exact deal terms</a>' +
    '<span data-deal-art-slot><template data-deal-art><img src="/original.svg" alt=""></template><noscript><img src="/original.svg" alt=""></noscript></span>' +
    '</div></body></html>';
  try {
    await mkdir(join(tmp,"_astro"));
    await writeFile(join(tmp,"_astro","contract.css"),css);
    for(const r of ["/deals/","/deals/foo/","/calculator/"]){
      await mkdir(join(tmp,r),{recursive:true});
      await writeFile(file(r),fixture(r));
    }
    await writeFile(file("/deals/"),fixture("/deals/").replace("data-deal-directory","data-not-directory"));
    await assert.rejects(inlineDealsDirectoryStyles(tmp),/route identity mismatch/);
    await writeFile(file("/deals/"),fixture("/deals/"));
    assert.equal((await inlineDealsDirectoryStyles(tmp))[0].inlinedCount,1);
    const h=await readFile(file("/deals/"),"utf8");
    assert.equal(h.split("<body>")[1],fixture("/deals/").split("<body>")[1]);
    assert.ok(h.includes('<script>const unchanged=1</script>'));
    assert.equal(h.match(/data-dp-deals-directory-css="[^"]+" data-dp-css-sha256="[a-f0-9]+">([^<]+)<\/style>/)?.[1],css);
    assert.equal((await inlineDealsDirectoryStyles(tmp))[0].inlinedCount,0);
    assert.equal(await readFile(file("/deals/foo/"),"utf8"),fixture("/deals/foo/"));
    assert.equal(await readFile(file("/calculator/"),"utf8"),fixture("/calculator/"));
  } finally {
    await rm(tmp,{recursive:true,force:true});
  }
});
