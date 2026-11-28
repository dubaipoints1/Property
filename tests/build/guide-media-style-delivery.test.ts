import assert from "node:assert/strict";
import test from "node:test";
import {guideMediaItalicFace,guideMediaTypography} from "../../scripts/build/guide-media-style-delivery.mjs";
import {GUIDE_MEDIA_ROUTES} from "../../scripts/build/guide-viewport-media-delivery.mjs";
import {GUIDE_COMPARISON_ART_ROUTES} from "../../src/lib/guideComparisonArtwork.mjs";
import proof from "../../src/assets/fonts/guide-media-italic.manifest.json" with {type:"json"};

const normal="/_astro/newsreader-latin-wght-normal-site.route.woff2";
const sans="/_astro/geist-latin-wght-normal-site.route.woff2";
const previous="/_astro/newsreader-latin-wght-italic-site.route.woff2";
const compiled=[normal,sans,previous].map(href=>`@font-face{font-family:test;src:url("${href}")}`).join("");
const body='<body><article class="dp-reading-shell"><h1>Original guide</h1></article></body></html>';
const start=(route:string)=>`<!doctype html><html><head><link rel="canonical" href="https://dubaipoints.ae${route}">`;
const fontHints=[normal,sans].map(href=>`<link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin>`).join("");

test("measured CSS and original fallback are kept in order, with only the validated same-source italic appended",async()=>{
  const font=await guideMediaItalicFace();
  const route=GUIDE_MEDIA_ROUTES[0];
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
  assert.deepEqual(Object.keys(proof.guides),GUIDE_MEDIA_ROUTES.filter(route=>!GUIDE_COMPARISON_ART_ROUTES.includes(route)));
  assert.deepEqual(proof.fallbackCodepoints,[]);
});

test("Expat Starter appends the face, never opens or rewrites its prior CSS",async()=>{
  const font=await guideMediaItalicFace();
  const route="/guides/expat-starter/";
  const original=start(route)+fontHints+'<style data-dp-expat-starter-css="/_astro/guide.css">'+compiled+'</style><script>const stable=1</script></head>'+body;
  const passthrough=()=>assert.fail("Expat stylesheet read");
  const after=guideMediaTypography(original,passthrough,font,route);
  assert.equal(after.inlinedCount,1);
  assert.equal(after.html.replace(font.css,""),original);
  assert.equal(guideMediaTypography(after.html,passthrough,font,route).html,after.html);
  assert.throws(()=>guideMediaTypography(original.replace("</head>",'<link rel="stylesheet" href="/_astro/extra.css"></head>'),passthrough,font,route),/existing CSS\/fallback identity/);
});
