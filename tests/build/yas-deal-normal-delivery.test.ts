import assert from "node:assert/strict";
import test from "node:test";
import {dealsTrustFace,transformDealTrust} from "../../scripts/build/deals-trust-speed-delivery.mjs";
import {yasDealNormalFace,YAS_DEAL_ROUTE} from "../../scripts/build/yas-deal-normal-delivery.mjs";
import yas from "../../src/assets/fonts/yas-deal-normal.manifest.json" with { type:"json" };

test("exact Yas uses a proved upright subset and retains the shared fallback and all body bytes", async () => {
  const face=await yasDealNormalFace();
  const {declaration:italic}=await dealsTrustFace([YAS_DEAL_ROUTE]);
  const shared="/_astro/newsreader-latin-wght-normal-site.X.woff2";
  const sans="/_astro/geist-latin-wght-normal-site.Y.woff2";
  const css=`@font-face{font-family:"Newsreader Variable";src:url("${shared}")}@font-face{font-family:"Geist Variable";src:url("${sans}")}`;
  const header=`<!doctype html><html><head><link rel="canonical" href="https://dubaipoints.ae${YAS_DEAL_ROUTE}">` +
    [shared,sans].map(p=>`<link rel="preload" href="${p}" as="font" type="font/woff2" crossorigin>`).join("") +
    '<link rel="stylesheet" href="/_astro/shared.css"></head>';
  const body="<body>"+yas.displayTexts.map(line=>`<h2>${line}</h2>`).join("") +
    '<img src="/logos/partners/yas-island.png" alt="Yas Island logo"></body></html>';
  const out=transformDealTrust(header+body,()=>css,italic,face);
  assert.ok(out.html.endsWith(body));
  assert.ok(out.html.includes(face.declaration+italic+"</head>"));
  assert.ok(out.html.includes(`<link rel="preload" href="/_astro/${face.asset}" as="font"`));
  assert.ok(out.html.includes(`src:url("${shared}")`));
  assert.ok(!out.html.includes(`<link rel="preload" href="${shared}"`));
  assert.equal(transformDealTrust(out.html,()=>{throw Error("unexpected CSS read");},italic,face).html,out.html);
  assert.throws(()=>transformDealTrust(header+body.replace(/<h2>Offer at a glance/,"<h2>Other copy"),()=>css,italic,face),/corpus drift/);
  assert.throws(()=>transformDealTrust(header.replace(YAS_DEAL_ROUTE,"/about/")+body,()=>css,italic,face),/canonical mismatch/);
  assert.ok(yas.invariants.codepoints.includes(0x0030)&&yas.invariants.codepoints.includes(0x2014));
  assert.ok(yas.shaping.allEqual&&yas.shaping.stringsCompared>200);
});
