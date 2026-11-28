import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {BADGES,planDealIssuerBadge} from "../../scripts/build/deals-issuer-badge-delivery.mjs";
import {revealDealIssuerMarks} from "../../public/scripts/deal-issuer-art.mjs";

const route="/deals/adib-careem-food-30pct/";
const mark='<img src="/logos/banks/adib.svg" alt="Abu Dhabi Islamic Bank" loading="lazy" decoding="async">';
const merchant='<img class="dp-deal-logo-mark" src="/logos/partners/careem.svg" alt="Careem logo" loading="lazy">';
const before=`<!doctype html><html><head><link rel="canonical" href="https://dubaipoints.ae${route}"></head><body>` +
  '<main><article><p>Exact terms and attribution</p><div data-deal-artwork><span class="dp-deal-logo is-hero">' +
  `${merchant}<span class="dp-deal-logo-bank"><span class="dp-deal-logo-with">with</span>`;
const tail='</span></span></div>';
const after='<footer><a href="/source/">Source</a></footer></article></main></body></html>';

test("only the exact below-fold issuer mark changes delivery, with unchanged immediate art, terms, footer and no-JS bytes", () => {
  const html=before+mark+tail+after;
  const newHTML=planDealIssuerBadge(html,route);
  assert.deepEqual([...BADGES.keys()].sort(),[route,"/deals/adib-lulu-thursdays-20pct/","/deals/dib-mann-marzi-15pct/","/deals/enbd-yas-island-parks-30pct/","/deals/fab-binsina-3pct-cashback/"]);
  assert.equal(newHTML.html,before+'<span data-deal-issuer-art style="display:inline-grid;inline-size:80px;block-size:16px">' +
    `<template data-deal-issuer-template>${mark}</template><noscript>${mark}</noscript></span>` +
    tail+'<style data-dp-deal-badge-fallback>[data-deal-issuer-art]>noscript:has(>img){display:contents}</style>'+
    '<script type="module" src="/scripts/deal-issuer-art.mjs"></script>'+after);
  assert.equal(newHTML.changed,true);
  assert.deepEqual(planDealIssuerBadge(newHTML.html,route),{html:newHTML.html,changed:false});
  assert.throws(()=>planDealIssuerBadge(html,"/deals/citi-makemytrip-10pct-plus-10pct-wallet/"),/outside explicit scope/);
  assert.throws(()=>planDealIssuerBadge(html.replace("adib.svg","other.svg"),route),/source or semantics drift/);
  assert.ok(newHTML.html.includes('[data-deal-issuer-art]>noscript:has(>img){display:contents}'));
  assert.throws(()=>planDealIssuerBadge(newHTML.html.replace('<noscript><img','<noscript><img hidden'),route),/existing delivery drift/);
  assert.throws(()=>planDealIssuerBadge(newHTML.html.replace('noscript:has(>img)','noscript'),route),/existing delivery drift/);
  const postbuild=JSON.parse(readFileSync("package.json","utf8")).scripts.postbuild;
  assert.ok(postbuild.indexOf("pagefind --site dist") < postbuild.indexOf("deals-issuer-badge-delivery.mjs"));
});

test("marks switch to original content once at positive intersection, or immediately in an unsupported browser", () => {
  let mounted=0, observe=false;
  const content={};
  const slot={querySelector:()=>({content,replaceWith(value:unknown) {assert.equal(value,content);mounted++;}})};
  const root={querySelectorAll:()=>[slot]};
  let callback=(_entries:unknown[])=>{throw Error("missing observer");};
  class Observer {
    constructor(cb: typeof callback, opts: {threshold:number}) {assert.equal(opts.threshold,0.01);callback=cb;}
    observe(target:unknown){assert.equal(target,slot);observe=true;}
    unobserve(){observe=false;}
  }
  revealDealIssuerMarks(root,Observer);
  assert.equal(observe,true);
  callback([{target:slot,isIntersecting:true,intersectionRatio:0}]);
  assert.equal(mounted,0);
  callback([{target:slot,isIntersecting:true,intersectionRatio:0.1}]);
  callback([{target:slot,isIntersecting:true,intersectionRatio:0.1}]);
  assert.equal(mounted,1);
  assert.equal(observe,false);
  revealDealIssuerMarks(root,null);
  assert.equal(mounted,2);
});
