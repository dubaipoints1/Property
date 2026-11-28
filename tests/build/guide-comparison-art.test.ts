import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { GUIDE_COMPARISON_ART_ROUTES, guideComparisonArtworkEnabled } from "../../src/lib/guideComparisonArtwork.mjs";
import { guideComparisonItalicFace, inlineGuideComparisonStyles, transformGuideComparisonStyles } from "../../scripts/build/guide-comparison-style-delivery.mjs";

const read = (name: string) => readFileSync(new URL("../../" + name,import.meta.url),"utf8");
const programme = read("public/scripts/guide-comparison-art.mjs");
const art = read("src/components/cards/CompareCardArt.astro");

test("only the seven measured guides opt in, retaining original art and photo components", () => {
  assert.equal(new Set(GUIDE_COMPARISON_ART_ROUTES).size,7);
  for(const route of GUIDE_COMPARISON_ART_ROUTES) {
    assert.ok(guideComparisonArtworkEnabled(route));
    assert.equal(guideComparisonArtworkEnabled(route + "?x=1"),false);
    assert.equal(guideComparisonArtworkEnabled(route.slice(0,-1)),false);
    const body=read("src/content"+route.slice(0,-1)+".mdx");
    assert.equal([...body.matchAll(/<CardComparison\b[^>]*\bshowArt\s*\/>/g)].length,2);
  }
  for(const route of ["/guides/","/guides/best-grocery-cards-uae-2026/","/guides/expat-starter/","/cards/compare/","/guides/best-premium-cards-2026/"]) {
    assert.equal(guideComparisonArtworkEnabled(route),false);
  }
  const comparison=read("src/components/cards/CardComparison.astro");
  assert.match(comparison,/const deferGuideArt = showArt && guideComparisonArtworkEnabled\(Astro\.url\.pathname\)/);
  assert.match(comparison,/data-dp-guide-comparison-art=\{deferGuideArt \|\| undefined\}/);
  assert.match(comparison,/<CompareCardArt slug=\{slug\} size="identity" finderViewportDeferred=\{deferGuideArt\} showNoscriptArt=\{deferGuideArt\} \/>/);
  assert.match(art,/<template[^>]+><img \{\.\.\.image\} \/><\/template>/);
  assert.match(art,/<noscript><img \{\.\.\.image\} \/><\/noscript>/);
  assert.match(art,/sizes: srcset \? \(size === "identity" \? "\(max-width: 640px\) 128px, 144px"/);
  assert.match(art,/object-fit: contain/);
  const route=read("src/pages/guides/[slug].astro");
  assert.match(route,/<Content \/>\{deferGuideComparisonArt && <script is:inline type="module" src="\/scripts\/guide-comparison-art\.mjs"><\/script>\}/);
  assert.match(route,/showHero\s+heroSlug=/);
});

function harness(hasObserver: boolean) {
  const observed: number[]=[];
  const unobserved: number[]=[];
  const revealed: number[]=[];
  const scope: string[]=[];
  let listener: ((entries: unknown[]) => void) | undefined;
  let opts: unknown;
  const slots = Array.from({length:4},(_,i)=>{
    const template={content:{cloneNode: (deep: boolean) => {
      assert.equal(deep,true);
      return i;
    }},replaceWith: (id: number) => revealed.push(id)};
    return {i,querySelector: (selector: string) => {
      assert.equal(selector,"template[data-finder-art-template]");
      return revealed.includes(i) ? null : template;
    }};
  });
  class Observer {
    constructor(callback: (entries: unknown[])=>void, settings: unknown) {listener=callback;opts=settings;}
    observe(slot: {i: number}) {observed.push(slot.i);}
    unobserve(slot: {i: number}) {unobserved.push(slot.i);}
  }
  runInNewContext(programme,{
    document:{querySelectorAll: (selector: string)=>{scope.push(selector); return slots;}},
    window:hasObserver?{IntersectionObserver:Observer}:{},
    IntersectionObserver:Observer,
  });
  return {observed,unobserved,revealed,scope,opts,
    appear(slot: number,visible: boolean,ratio: number) {
      listener?.([{target:slots[slot],isIntersecting:visible,intersectionRatio:ratio}]);
    },
  };
}

test("multiple tables reveal only sufficiently visible images, and do not duplicate artwork", ()=>{
  const h=harness(true);
  assert.deepEqual(h.scope,["table[data-dp-guide-comparison-art] [data-finder-art-viewport]"]);
  assert.deepEqual(h.observed,[0,1,2,3]);
  assert.equal(JSON.stringify(h.opts),'{"threshold":0.1}');
  assert.deepEqual(h.revealed,[]);
  h.appear(0,false,1);
  h.appear(1,true,.09);
  assert.deepEqual(h.revealed,[]);
  h.appear(2,true,.1);
  h.appear(2,true,1);
  h.appear(3,true,.9);
  assert.deepEqual(h.revealed,[2,3]);
  assert.deepEqual(new Set(h.unobserved),new Set([2,3]));
});

test("without IntersectionObserver the original native-lazy images are materialised", ()=>{
  const h=harness(false);
  assert.deepEqual(h.observed,[]);
  assert.deepEqual(h.revealed,[0,1,2,3]);
});

const cssHref="/_astro/guide.original.css";
const serif="/_astro/newsreader-latin-wght-normal-site.NORMAL.woff2";
const italic="/_astro/newsreader-latin-wght-italic-site.ITALIC.woff2";
const sans="/_astro/geist-latin-wght-normal-site.GEIST.woff2";
const hint=(href: string)=>'<link rel="preload" href="'+href+'" as="font" type="font/woff2" crossorigin>';
const css=[serif,italic,sans].map(h=>'@font-face{font-family:Fixture;src:url('+h+')}').join("");
const document=(route: string,deck: string)=>'<html><head><link rel="canonical" href="https://dubaipoints.ae'+route+'">'
  +'<link rel="stylesheet" href="'+cssHref+'">'+hint(serif)+hint(sans)+'</head><body><article class="dp-reading-shell">'
  +'<header class="dp-reading-head"><div><h1>Guide</h1><p class="deck">'+deck+'</p></div></header>'
  +'<picture><source srcset="/images/stock/hard-pinned.webp"><img src="/images/stock/hard-pinned.webp" width="680" height="340" loading="eager"></picture>'
  +'<table class="dp-card-comparison" data-dp-guide-comparison-art="true"></table>'.repeat(2)
  +'<script type="module" src="/scripts/guide-comparison-art.mjs"></script></article></body></html>';

test("exact style delivery is scoped, preserves the original cascade, and validates the font identity",async t=>{
  const dir=await mkdtemp(path.join(tmpdir(),"dp-guide-comparison-fixture-"));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const face=await guideComparisonItalicFace();
  const font=readFileSync(new URL("../../src/assets/fonts/newsreader-latin-wght-italic-guide-comparisons.woff2",import.meta.url));
  assert.deepEqual(face.binary,font);
  const inputs=new Map<string,string>(GUIDE_COMPARISON_ART_ROUTES.map(r=>[r,document(r,face.decks[r].deck)]));
  for(const [route,markup] of inputs){
    const leaf=path.join(dir,route);
    await mkdir(leaf,{recursive:true});
    await writeFile(path.join(leaf,"index.html"),markup);
  }
  await mkdir(path.join(dir,"_astro"),{recursive:true});
  await writeFile(path.join(dir,cssHref),css);
  await writeFile(path.join(dir,"guides/index.html"),"protected guide index");
  const first=await inlineGuideComparisonStyles(dir);
  assert.equal(first.length,7);
  assert.ok(first.every(x=>x.inlinedCount===2));
  assert.ok((await inlineGuideComparisonStyles(dir)).every(x=>x.inlinedCount===0));
  assert.deepEqual(await readFile(path.join(dir,"_astro",face.asset)),font);
  assert.equal(await readFile(path.join(dir,"guides/index.html"),"utf8"),"protected guide index");
  const marker='<style data-dp-manual-card-css="'+cssHref+'" data-dp-css-sha256="'+createHash("sha256").update(css).digest("hex")+'">'+css+'</style>';
  for(const [route,old] of inputs){
    const current=await readFile(path.join(dir,route,"index.html"),"utf8");
    assert.equal(current.slice(current.indexOf("</head>")),old.slice(old.indexOf("</head>")),route+" original heading, data, hero and body bytes");
    assert.ok(current.includes(hint(serif)+hint(sans)+marker));
    assert.ok(current.includes(face.css+"</head>"));
    assert.throws(()=>transformGuideComparisonStyles(current.replace(face.css,face.css.replace("font-style:italic","font-style:normal")),()=>css,face),/italic marker drift/);
  }
});
