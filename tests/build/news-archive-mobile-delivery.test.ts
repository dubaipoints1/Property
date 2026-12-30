import assert from "node:assert/strict";
import test from "node:test";
import { isNewsDeskIndex, isSkopjeNewsBody, planNewsSupportingPhoto, SKOPJE_ARTICLE, skopjeItalicFace, transformSkopjeNewsStyles } from "../../scripts/build/news-archive-mobile-delivery.mjs";
import { transformNewsArchiveStyles } from "../../scripts/build/home-style-delivery.mjs";
import skopjeProof from "../../scripts/build/news-skopje-italic-proof.json" with { type: "json" };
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
  assert.ok(result.html.includes(`<template data-dp-news-photo-template>${img}</template><noscript>${img}</noscript>`));
  assert.ok(result.html.includes('[data-dp-news-supporting-photo]>noscript:has(>img){display:contents}'));
  assert.ok(result.html.includes("<p>Exact offer prose.</p>"));
  assert.deepEqual(planNewsSupportingPhoto(result.html,route,stock),{html:result.html,changed:false});
  assert.throws(()=>planNewsSupportingPhoto(result.html.replace('noscript:has(>img)','noscript'),route,stock),/prior transform drift/);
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

test("Skopje only: reuse the verified same-source italic without changing eager lead, scripts, or fallback",async()=>{
  const face=await skopjeItalicFace();
  assert.equal(face.binary.length,34_324);
  const source=css+`@font-face{font-family:Newsreader Variable;font-style:italic;font-display:swap;font-weight:200 800;src:url(${face.sourceHref})format("woff2-variations");unicode-range:${face.sourceRange}}`;
  const lead=img.replace(id,"news-"+SKOPJE_ARTICLE.split("/")[2]).replace('loading="lazy"','loading="eager"').replace('fetchpriority="low"','fetchpriority="high"');
  const body=`<article class="dp-reading-shell"><header class="dp-reading-head"><div><p class="deck">${skopjeProof.deck}</p></div></header>`
     +`<div data-reading-photo-lead>${lead}</div><figcaption>${skopjeProof.emphasis[0]}</figcaption><em>${skopjeProof.emphasis[1]}</em></article>`;
  const old=doc(body).replace(`https://dubaipoints.ae${route}`,`https://dubaipoints.ae${SKOPJE_ARTICLE}`);
  assert.ok(isSkopjeNewsBody(body));
  assert.equal(isSkopjeNewsBody(body.replace("North Macedonia","North Macédonia")),false);
  assert.equal(isSkopjeNewsBody(body.replace('loading="eager"','loading="lazy"')),false);
  const result=transformSkopjeNewsStyles(old,()=>source,face);
  const standard=transformNewsArchiveStyles(old,()=>source);
  assert.equal(result.html.replace(face.css,""),standard.html);
  assert.ok(result.html.includes(lead)&&result.html.includes(source));
  assert.equal(transformSkopjeNewsStyles(result.html,()=>{throw Error("CSS reopened")},face).html,result.html);
  assert.throws(()=>transformSkopjeNewsStyles(old,()=>css,face),/original italic fallback drift/);
  assert.throws(()=>transformSkopjeNewsStyles(doc(body),()=>source,face),/canonical mismatch/);
});

test("News index CSS requires the exact all-news desk, including a quiet edition", () => {
  const isAllNewsIndex = (body: string) => isNewsDeskIndex(body, "/news/");
  const markup = '<div class="dp-desk"><header><h1>What’s new in UAE travel and rewards</h1><nav class="dp-desk-tabs"><a href="/news/" aria-current="page">All news</a></nav></header></div>';
  assert.equal(isAllNewsIndex(markup), true);
  assert.equal(isAllNewsIndex(markup.replace('/news/', '/news/banking/')), false);
  assert.equal(isAllNewsIndex(markup.replace('dp-desk-tabs', 'other')), false);
  assert.equal(isAllNewsIndex(markup.replace('What’s new in UAE travel and rewards', 'Bank news')), false);
  assert.equal(isAllNewsIndex(markup + markup), false);
  assert.equal(isAllNewsIndex('<template>' + markup + '</template>'), false);
});

test("Airlines index delivery requires its own title and active tab, never an unrelated desk", () => {
  const desk = "/news/airlines/";
  const markup = '<div class="dp-desk"><header><h1>Airline news</h1><nav class="dp-desk-tabs"><a href="/news/airlines/" aria-current="page">Airlines</a></nav></header></div>';
  assert.equal(isNewsDeskIndex(markup, desk), true);
  assert.equal(isNewsDeskIndex(markup, "/news/"), false);
  assert.equal(isNewsDeskIndex(markup.replace(desk, "/news/"), desk), false);
  assert.equal(isNewsDeskIndex(markup.replace("Airline news", "Hotel news"), desk), false);
  assert.equal(isNewsDeskIndex(markup.replace(desk, "/news/hotels/").replace("Airline news", "Hotel news"), desk), false);
  assert.equal(isNewsDeskIndex(markup + markup, desk), false);
  assert.equal(isNewsDeskIndex('<template>' + markup + '</template>', desk), false);
});

test("Banking and Hotels require their own desk identity, never an arbitrary news slug", () => {
  const markup = (title: string, path: string) =>
    `<div class="dp-desk"><header><h1>${title}</h1><nav class="dp-desk-tabs"><a href="${path}" aria-current="page">Current</a></nav></header></div>`;
  for (const [desk, title] of [["/news/banking/", "Banking news"], ["/news/hotels/", "Hotel news"]]) {
    assert.equal(isNewsDeskIndex(markup(title, desk), desk), true);
    assert.equal(isNewsDeskIndex(markup(title, desk), "/news/"), false);
    assert.equal(isNewsDeskIndex(markup(title, "/news/"), desk), false);
    assert.equal(isNewsDeskIndex(markup("Airline news", desk), desk), false);
    assert.equal(isNewsDeskIndex(markup(title, desk).replace("aria-current", "data-current"), desk), false);
    assert.equal(isNewsDeskIndex(markup(title, route), route), false);
  }
});
