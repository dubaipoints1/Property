import assert from "node:assert/strict";
import test from "node:test";
import { planNewsSupportingPhoto } from "../../scripts/build/news-archive-mobile-delivery.mjs";
import { transformNewsArchiveStyles } from "../../scripts/build/home-style-delivery.mjs";
import scope from "../../scripts/build/news-archive-mobile-routes.json" with { type: "json" };

const route="/news/adcb-365-cashback-earn-table-rebalance-2026/";
const id="news-adcb-365-cashback-earn-table-rebalance-2026";
const stock={slug:id,file:"images/stock/example.webp",source:"editorial",
  alt:"Existing editorial image",licence:"existing reviewed record",width:1200,height:800};
const img=`<img src="/${stock.file}" alt="${stock.alt}" width="1200" height="800" data-stock-slug="${id}" data-stock-source="editorial" class="article-hero-image" loading="lazy" decoding="async" fetchpriority="low">`;
const main=`<article class="dp-reading-shell"><div class="dp-article-body"><p>Exact offer prose.</p></div><div class="dp-reading-media dp-reading-column" data-reading-media>${img}</div></article>`;
const fonts=["/_astro/newsreader-latin-wght-normal-site.a.woff2","/_astro/geist-latin-wght-normal-site.b.woff2"];
const css=`@font-face{src:url("${fonts[0]}")}@font-face{src:url("${fonts[1]}")}`;
const head=`<head><link rel="canonical" href="https://dubaipoints.ae${route}"><link rel="stylesheet" href="/_astro/x.css">`+
  fonts.map(f=>`<link rel="preload" href="${f}" as="font" type="font/woff2" crossorigin>`).join("")+"</head>";
const doc=(body=main)=>`<!doctype html><html>${head}<body>${body}</body></html>`;

test("article-only scope; any photo wrapper preserves the full original and no-JavaScript fallback",()=>{
  assert.ok(scope[route].photo&&Object.keys(scope).every(x=>/^\/news\/[a-z0-9-]+\/$/.test(x)));
  const old=doc(),result=planNewsSupportingPhoto(old,route,stock);
  assert.equal(result.changed,true);
  assert.ok(result.html.includes(`<template data-dp-news-photo-template>${img}</template><noscript style="display:contents">${img}</noscript>`));
  assert.ok(result.html.includes("<p>Exact offer prose.</p>"));
  assert.deepEqual(planNewsSupportingPhoto(result.html,route,stock),{html:result.html,changed:false});
  assert.throws(()=>planNewsSupportingPhoto(result.html.replace(stock.alt,"Different image label"),route,stock),/fallback mismatch/);
  assert.throws(()=>planNewsSupportingPhoto(doc(main.replace("data-reading-media","data-reading-media data-reading-photo-lead")),route,stock),/not a lead/);
  assert.throws(()=>planNewsSupportingPhoto(old,"/news/",stock),/scope mismatch/);
  assert.throws(()=>planNewsSupportingPhoto(old,route,{...stock,alt:"Mismatch"}),/original attributes/);
  assert.throws(()=>planNewsSupportingPhoto(doc(main.replace('loading="lazy"','loading="eager"')),route,stock),/original attributes/);
});

test("News stylesheet delivery preserves the original cascade, body and analytics script",()=>{
  const src=doc().replace("</head>","<script>function tracker(){return true};</script></head>");
  const result=transformNewsArchiveStyles(src,href=>{assert.equal(href,"/_astro/x.css");return css;});
  assert.equal(result.inlinedCount,1);
  assert.equal(src.split("</head>")[1], result.html.split("</head>")[1]);
  assert.match(result.html,/<script>function tracker\(\)\{return true\};<\/script>/);
  assert.ok(result.html.includes(css));
  assert.equal(transformNewsArchiveStyles(result.html,()=>{throw Error("CSS reopened")}).html,result.html);
});
