import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {parse} from "parse5";
import {planGuideViewportMedia, GUIDE_MEDIA_ROUTES} from "../../scripts/build/guide-viewport-media-delivery.mjs";
import {initialiseGuideViewportMedia} from "../../public/scripts/guide-viewport-media.mjs";
import scope from "../../scripts/build/guide-viewport-media-routes.json" with {type:"json"};
import textTypography from "../../scripts/build/guide-text-speed-routes.json" with {type:"json"};

const stockRoute="/guides/best-grocery-cards-uae-2026/";
const stock={slug:"guide-best-grocery-cards-uae-2026",source:"pexels",file:"images/stock/guide-best-grocery-cards-uae-2026.jpg",
  width:1880,height:1254,alt:"Original photograph",licence:"pexels original"};
const stocks=new Map([[stock.slug,stock]]);
const crop=`<img class="article-hero-image" src="/${stock.file}" alt="${stock.alt}" width="${stock.width}" height="${stock.height}" loading="lazy" fetchpriority="low" decoding="async" data-stock-slug="${stock.slug}" data-stock-source="${stock.source}">`;
const doc=(route:string,inner:string)=>`<!doctype html><html><head><link rel="canonical" href="https://dubaipoints.ae${route}"></head><body><main><article class="dp-reading-shell">${inner}</article></main></body></html>`;
const scopedStyle='<style data-dp-guide-media-nojs>[data-dp-guide-media-slot]>noscript:has(>img){display:contents}[data-dp-guide-media-slot^="supporting:"]:has(>img,>noscript>img){--dp-photo-reserve:auto}</style>';
const delivery=scopedStyle+'<script type="module" src="/scripts/guide-viewport-media.mjs"></script>';

test("supporting photo stays the original on both paths and never captures a lead or rewriting credits",()=>{
  const lead='<div class="dp-reading-media dp-reading-photo-lead" data-reading-media data-reading-photo-lead><img src="/lead.jpg" loading="eager"></div>';
  const startPart=`<div class="dp-article-body">${lead}<p>Original editorial copy.</p></div><footer><a href="/sources/">Sources</a></footer>`;
  const clip='<div class="dp-reading-media dp-reading-column" data-reading-media>';
  const safe=doc(stockRoute,startPart+clip+crop+'</div>');
  const next=planGuideViewportMedia(safe,stockRoute,stocks,{});
  assert.equal(next.wrapped,1);
  const original='<template data-dp-guide-media-template>'+crop+'</template><noscript>'+crop+'</noscript>';
  assert.ok(next.html.includes(clip+`<span data-dp-guide-media-slot="supporting:${stock.slug}" style="display:block;inline-size:100%;aspect-ratio:var(--dp-photo-reserve,1880/1254);max-block-size:440px">`+original+'</span></div>'));
  const onlyWrapper=next.html.replace(/<span data-dp-guide-media-slot=[^>]+>/,"").replace(original,crop).replace("</span></div></article>","</div></article>")
    .replace(delivery,"");
  assert.equal(onlyWrapper,safe);
  assert.deepEqual(planGuideViewportMedia(next.html,stockRoute,stocks,{}),{html:next.html,wrapped:0});
  assert.throws(()=>planGuideViewportMedia(safe.replace('loading="lazy"','loading="eager"'),stockRoute,stocks,{}),/image attribute drift/);
  assert.throws(()=>planGuideViewportMedia(doc(stockRoute,clip+crop+'</div>'+startPart),stockRoute,stocks,{}),/after article body/);
  assert.throws(()=>planGuideViewportMedia(next.html.replace('<noscript><img','<noscript><img hidden'),stockRoute,stocks,{}),/no-JS source drift/);
  assert.throws(()=>planGuideViewportMedia(next.html.replace(scopedStyle,""),stockRoute,stocks,{}),/partial or unknown delivery/);
  assert.throws(()=>planGuideViewportMedia(next.html.replace(scopedStyle,scopedStyle+scopedStyle),stockRoute,stocks,{}),/partial or unknown delivery/);
  assert.throws(()=>planGuideViewportMedia(next.html.replace("noscript:has(>img)","noscript"),stockRoute,stocks,{}),/partial or unknown delivery/);
  assert.throws(()=>planGuideViewportMedia(safe,"/guides/expat-starter-first-credit-card/",stocks,{}),/outside exact/);
});

test("comparison only touches the exact measured existing card image boxes underneath the guide body",()=>{
  const path="/guides/best-cashback-cards-uae-2026/";
  const ids=scope.routes[path].compare;
  const cards=Object.fromEntries(ids.map(id=>[id,{file:`images/cards/${id}.webp`,width:320,height:200}]));
  const markup=ids.map(id=>`<div class="dp-comparison-heading"><a href="/cards/${id}/">Original label</a><span class="dp-compare-card-art" data-size="identity"><span class="dp-compare-card-imagebox"> <img src="/images/cards/${id}.webp" width="320" height="200" alt="" loading="lazy" decoding="async" data-compare-card-art="${id}"> </span><small class="dp-compare-card-credit">Original credit</small></span></div>`).join("");
  const content=doc(path,`<div class="dp-article-body"><div class="dp-prose">${markup}<img src="/unmeasured-photo.jpg" alt="Leave this alone" loading="lazy"></div></div>`);
  const result=planGuideViewportMedia(content,path,new Map(),cards);
  assert.equal(result.wrapped,4);
  assert.equal((result.html.match(/data-dp-guide-media-slot=/g)??[]).length,4);
  assert.equal((result.html.match(/data-card-art-reserved>/g)??[]).length,4);
  for(const id of ids)assert.ok(result.html.includes(`<span class="dp-compare-card-art" data-size="identity" data-card-art-reserved><span class="dp-compare-card-imagebox" data-dp-guide-media-slot="compare:${id}"> <template`));
  assert.equal(result.html.replaceAll(' data-card-art-reserved','').replace(/ data-dp-guide-media-slot="compare:[a-z0-9-]+"/g,"")
    .replace(/<template data-dp-guide-media-template>([\s\S]+?)<\/template><noscript>\1<\/noscript>/g,"$1")
    .replace(delivery,""),content);
  assert.equal((result.html.match(/unmeasured-photo.jpg/g)??[]).length,1);
  assert.deepEqual(planGuideViewportMedia(result.html,path,new Map(),cards),{html:result.html,wrapped:0});
  assert.throws(()=>planGuideViewportMedia(content.replace("dp-prose","unrecognised-holder"),path,new Map(),cards),/comparison artwork identity/);
  assert.throws(()=>planGuideViewportMedia(content.replace('data-size="identity"','data-size="small"'),path,new Map(),cards),/comparison artwork identity/);
  assert.throws(()=>planGuideViewportMedia(content.replace('data-size="identity"','data-size="identity" data-card-art-reserved'),path,new Map(),cards),/artwork reservation drift/);
  assert.throws(()=>planGuideViewportMedia(result.html.replace(' data-card-art-reserved',''),path,new Map(),cards),/artwork reservation drift/);
});

test("related art leaves noscript text inert with scripting on and unwraps only a real fallback image",()=>{
  const route="/guides/skywards-business-class-redemptions-2026/";
  const spec=scope.routes[route];
  const photo={...stock,slug:spec.supporting,file:`images/stock/${spec.supporting}.jpg`};
  const localStocks=new Map([[photo.slug,photo]]);
  const supporting=crop.replace(stock.file,photo.file).replace(stock.slug,photo.slug);
  const [id]=spec.related;
  const file=`images/cards/${id}.webp`;
  const image=`<img src="/${file}" alt="Original card art" width="320" height="200" loading="lazy" decoding="async" data-card-art="${id}">`;
  const raw=doc(route,`<div class="dp-article-body"><p>Original copy.</p></div><div class="dp-reading-media" data-reading-media>${supporting}</div>`+
    `<div class="dp-guide-cards"><a href="/cards/${id}/"><span class="dp-card-art is-thumb">${image}</span>Original card</a></div>`);
  const {html}=planGuideViewportMedia(raw,route,localStocks,{[id]:{file,width:320,height:200}});
  assert.ok(html.includes(`data-dp-guide-media-slot="related:${id}"><template data-dp-guide-media-template>${image}</template><noscript>${image}</noscript>`));
  assert.ok(html.endsWith(delivery+"</body></html>"));
  type Tree={nodeName:string;childNodes?:Tree[]};
  const scan=(n:Tree):Tree[]=>[n,...(n.childNodes??[]).flatMap(scan)];
  for(const scriptingEnabled of [true,false]){
    const fallback=scan(parse(html,{scriptingEnabled})).filter(n=>n.nodeName==="noscript");
    assert.equal(fallback.length,2);
    assert.ok(fallback.every(n=>n.childNodes?.length===1&&n.childNodes[0].nodeName===(scriptingEnabled?"#text":"img")));
  }
});

test("filter-independent viewport reveal is once-only and keeps keyboard card activation and old browser fallback",()=>{
  function slot() {
    let calls=0;const content={};
    const el={
      hidden:false,closest:()=>el.hidden?el:null,
      querySelector:()=>({content,replaceWith(x:unknown){assert.equal(x,content);calls++;}}),
      calls:()=>calls,
    };
    return el;
  }
  const photo=slot(), card=slot(), hidden=slot(), outside=slot();
  hidden.hidden=true;
  let callback=(_rows:unknown[])=>assert.fail("not attached");
  const observed=new Set();
  class Observer{
    constructor(cb:typeof callback,opt:{threshold:number}) {assert.equal(opt.threshold,0.01);callback=cb;}
    observe(el:unknown){observed.add(el);}
    unobserve(el:unknown){observed.delete(el);}
  }
  let focus=(_e:unknown)=>assert.fail("not attached");
  const root={querySelectorAll:()=>[photo,card,hidden],addEventListener(name:string,fn:typeof focus){assert.equal(name,"focusin");focus=fn;}};
  initialiseGuideViewportMedia(root,Observer);
  callback([{target:photo,isIntersecting:true,intersectionRatio:0},{target:hidden,isIntersecting:true,intersectionRatio:0.3}]);
  assert.equal(photo.calls()+hidden.calls(),0);
  callback([{target:photo,isIntersecting:true,intersectionRatio:0.3}]);
  assert.equal(photo.calls(),1);
  assert.ok(!observed.has(photo));
  const event={target:{closest:()=>({querySelectorAll:()=>[card,outside]})}};
  focus(event);focus(event);
  assert.equal(card.calls(),1);assert.equal(outside.calls(),0);
  initialiseGuideViewportMedia({...root,querySelectorAll:()=>[outside]},null);
  assert.equal(outside.calls(),1);
});

test("scope is 25 measured guide leaves and is applied strictly after Pagefind and link audit",()=>{
  assert.equal(GUIDE_MEDIA_ROUTES.length,25);
  assert.equal(Object.values(scope.routes).filter(r=>"supporting" in r).length,19);
  assert.equal(Object.values(scope.routes).filter(r=>"compare" in r).length,8);
  assert.deepEqual(scope.routes["/guides/dubai-shopping-festival-2026/"],{
    supporting:"guide-dubai-shopping-festival-2026",typographyUnchanged:true,
  });
  assert.ok(textTypography.includes("/guides/dubai-shopping-festival-2026/"),"DSF keeps its existing text-guide font proof");
  assert.deepEqual(scope.routes["/guides/uae-airport-lounges-card-access-2026/"],{
    supporting:"guide-uae-airport-lounges-card-access-2026",
    related:["hsbc-live-plus","citi-cashback"],
    typographyUnchanged:true,
  });
  assert.ok(textTypography.includes("/guides/uae-airport-lounges-card-access-2026/"),"The lounge guide keeps its existing text-guide font proof");
  assert.equal(scope.routes["/guides/uae-credit-card-eligibility-2026/"].supporting,"guide-uae-credit-card-eligibility-2026");
  assert.equal(scope.routes["/guides/best-no-annual-fee-cards-uae-2026/"].supporting,"guide-best-no-annual-fee-cards-uae-2026");
  assert.equal(scope.routes["/guides/dubai-brunch-on-credit-card-discounts/"].supporting,"guide-dubai-brunch-on-credit-card-discounts");
  assert.equal(scope.routes["/guides/expat-starter-avoid-mistakes/"].supporting,"guide-expat-starter-avoid-mistakes");
  for(const r of GUIDE_MEDIA_ROUTES) assert.match(r,/^\/guides\/[a-z0-9-]+\/$/);
  const post=JSON.parse(readFileSync("package.json","utf8")).scripts.postbuild;
  const delivery=post.indexOf("guide-viewport-media-delivery.mjs");
  assert.ok(post.indexOf("pagefind --site dist")<delivery&&post.indexOf("scripts/ci/check-links.mjs")<delivery);
});
