import assert from "node:assert/strict";
import test from "node:test";
import {guideMediaItalicFace,guideMediaTypography} from "../../scripts/build/guide-media-style-delivery.mjs";
import {GUIDE_MEDIA_ROUTES} from "../../scripts/build/guide-viewport-media-delivery.mjs";
import {GUIDE_COMPARISON_ART_ROUTES} from "../../src/lib/guideComparisonArtwork.mjs";
import proof from "../../src/assets/fonts/guide-media-italic.manifest.json" with {type:"json"};
import viewportScope from "../../scripts/build/guide-viewport-media-routes.json" with {type:"json"};

const normal="/_astro/newsreader-latin-wght-normal-site.route.woff2";
const sans="/_astro/geist-latin-wght-normal-site.route.woff2";
const previous="/_astro/newsreader-latin-wght-italic-site.route.woff2";
const compiled=[normal,sans,previous].map(href=>`@font-face{font-family:test;src:url("${href}")}`).join("");
const body='<body><article class="dp-reading-shell"><h1>Original guide</h1></article></body></html>';
const start=(route:string)=>`<!doctype html><html><head><link rel="canonical" href="https://dubaipoints.ae${route}">`;
const hint=(href:string)=>`<link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin>`;
const fontHints=[normal,sans].map(hint).join("");

test("measured CSS and original fallback are kept in order, with only the validated same-source italic appended",async()=>{
  const font=await guideMediaItalicFace();
  const route=Object.keys(proof.guides)[0];
  const original=start(route)+'<link rel="stylesheet" href="/_astro/guide.css">'+fontHints+'<script>const original=1</script></head>'+body;
  const after=guideMediaTypography(original,()=>compiled,font,route);
  assert.equal(after.inlinedCount,2);
  assert.ok(after.html.endsWith(font.css+"</head>"+body));
  assert.ok(after.html.includes('<script>const original=1</script>'));
  assert.equal(after.html.match(/data-dp-guide-media-css="[^"]+" data-dp-css-sha256="[a-f0-9]+">([^<]+)<\/style>/)?.[1],compiled);
  assert.ok(after.html.indexOf(fontHints)<after.html.indexOf('data-dp-guide-media-css'));
  assert.equal(guideMediaTypography(after.html,()=>assert.fail("CSS reread"),font,route).html,after.html);
  assert.throws(()=>guideMediaTypography(after.html.replace("</head>","<!-- css moved --></head>"),()=>compiled,font,route),/declaration order/);
  assert.throws(()=>guideMediaTypography(original,()=>compiled,font,"/guides/expat-starter-first-credit-card/"),/route identity/);
  assert.ok(proof.shaping.allEqual&&proof.shaping.stringsCompared>=600&&proof.invariants.codepoints.includes(0x30));
  assert.deepEqual(Object.keys(proof.guides),GUIDE_MEDIA_ROUTES.filter(route=>!GUIDE_COMPARISON_ART_ROUTES.includes(route)&&
    !(viewportScope.routes as Record<string,{typographyUnchanged?:boolean}>)[route].typographyUnchanged));
  assert.deepEqual(proof.fallbackCodepoints,[]);
});

test("Expat Starter replaces one existing italic preload with its active subset, retaining the fallback and prior CSS bytes",async()=>{
  const font=await guideMediaItalicFace();
  const route="/guides/expat-starter/";
  const oldHint=hint(previous), compactHint=hint(`/_astro/${font.asset}`);
  const inert=`<script>const stable='${oldHint}'</script>`;
  const original=start(route)+inert+fontHints+oldHint+'<style data-dp-expat-starter-css="/_astro/guide.css">'+compiled+'</style></head>'+body;
  const passthrough=()=>assert.fail("Expat stylesheet read");
  const after=guideMediaTypography(original,passthrough,font,route);
  assert.equal(after.inlinedCount,1);
  assert.equal(after.html.replace(font.css,"").replace(compactHint,oldHint),original);
  assert.ok(after.html.includes(inert+fontHints+compactHint));
  assert.equal(guideMediaTypography(after.html,passthrough,font,route).html,after.html);
  assert.throws(()=>guideMediaTypography(original.replace(fontHints+oldHint,fontHints),passthrough,font,route),/italic preload identity/);
  assert.throws(()=>guideMediaTypography(original.replace(fontHints+oldHint,fontHints+oldHint+compactHint),passthrough,font,route),/italic preload identity/);
  assert.throws(()=>guideMediaTypography(after.html.replace(compactHint,oldHint),passthrough,font,route),/italic preload identity/);
  assert.throws(()=>guideMediaTypography(after.html.replace(compactHint,compactHint.replace(font.asset,"unexpected.woff2")),passthrough,font,route),/italic preload identity/);
  assert.throws(()=>guideMediaTypography(original.replace("</head>",'<link rel="stylesheet" href="/_astro/extra.css"></head>'),passthrough,font,route),/existing CSS\/fallback identity/);
});

test("the four exact text-guide photo fixes do not enrol them in a second typography cohort",async()=>{
  const font=await guideMediaItalicFace();
  const routes=["/guides/dubai-shopping-festival-2026/","/guides/dubai-brunch-on-credit-card-discounts/","/guides/expat-starter-avoid-mistakes/","/guides/uae-airport-lounges-card-access-2026/"] as const;
  assert.deepEqual(Object.entries(viewportScope.routes).filter(([,spec])=>"typographyUnchanged" in spec).map(([route])=>route),routes);
  for(const route of routes) {
    assert.equal(viewportScope.routes[route].typographyUnchanged,true);
    assert.ok(!Object.hasOwn(proof.guides,route));
    assert.throws(()=>guideMediaTypography(start(route)+"</head>"+body,()=>compiled,font,route),/route identity/);
  }
});
