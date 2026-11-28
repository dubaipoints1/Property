import assert from "node:assert/strict";
import test from "node:test";
import {dealsTrustFace,transformDealTrust} from "../../scripts/build/deals-trust-speed-delivery.mjs";
import {MANN_DEAL_ROUTE,yasDealNormalFace,YAS_DEAL_ROUTE} from "../../scripts/build/yas-deal-normal-delivery.mjs";
import yas from "../../src/assets/fonts/yas-deal-normal.manifest.json" with { type:"json" };
import mann from "../../src/assets/fonts/mann-deal-normal.manifest.json" with { type:"json" };

for (const [route,proof] of [[YAS_DEAL_ROUTE,yas],[MANN_DEAL_ROUTE,mann]] as const) test(`exact ${route} uses a proved upright subset and retains the shared fallback and all body bytes`, async () => {
  const face=await yasDealNormalFace(route);
  const {declaration:italic}=await dealsTrustFace([route]);
  const shared="/_astro/newsreader-latin-wght-normal-site.X.woff2";
  const sans="/_astro/geist-latin-wght-normal-site.Y.woff2";
  const css=`@font-face{font-family:"Newsreader Variable";src:url("${shared}")}@font-face{font-family:"Geist Variable";src:url("${sans}")}`;
  const header=`<!doctype html><html><head><link rel="canonical" href="https://dubaipoints.ae${route}">` +
    [shared,sans].map(p=>`<link rel="preload" href="${p}" as="font" type="font/woff2" crossorigin>`).join("") +
    '<link rel="stylesheet" href="/_astro/shared.css"></head>';
  const body="<body>"+proof.displayTexts.map(line=>`<h2>${line}</h2>`).join("") +
    '<img src="/logos/partners/original.png" alt="Original partner mark"></body></html>';
  const out=transformDealTrust(header+body,()=>css,italic,face);
  assert.ok(out.html.endsWith(body));
  assert.ok(out.html.includes(face.declaration+italic+"</head>"));
  assert.ok(out.html.includes(`<link rel="preload" href="/_astro/${face.asset}" as="font"`));
  assert.ok(out.html.includes(`src:url("${shared}")`));
  assert.ok(!out.html.includes(`<link rel="preload" href="${shared}"`));
  assert.equal(transformDealTrust(out.html,()=>{throw Error("unexpected CSS read");},italic,face).html,out.html);
  assert.throws(()=>transformDealTrust(header+body.replace(/<h2>Offer at a glance/,"<h2>Other copy"),()=>css,italic,face),/corpus drift/);
  assert.throws(()=>transformDealTrust(header.replace(route,"/about/")+body,()=>css,italic,face),/canonical mismatch/);
  assert.ok(proof.invariants.codepoints.includes(0x0030)&&proof.invariants.codepoints.includes(0x2014));
  assert.ok(proof.shaping.allEqual&&proof.shaping.stringsCompared>200);
});
