import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import sharp from "sharp";
import { transformGuideSupportingPhoto } from "../../scripts/images/guide-supporting-photo-delivery.mjs";
import { assetJob, referencedCompactAssets } from "../../scripts/images/build-compact-assets.mjs";

const read = (file: string) => readFileSync(new URL("../../"+file,import.meta.url));
const entries = new Map<string, {slug:string; source:string; width:number; height:number; alt:string; file:string}>(
  JSON.parse(read("data/stock/manifest.json").toString()).entries.map((e: {slug:string})=>[e.slug,e]));
const types = ["cashback","fuel"];
const routeFor = (type: string) => "/guides/best-"+type+"-cards-uae-2026/";
const slugFor = (type: string) => "guide-best-"+type+"-cards-uae-2026";
const fixture = (type:string) => {
  const slug=slugFor(type), route=routeFor(type), entry=entries.get(slug)!;
  const image='<img src="/'+entry.file+'" srcset="/images/stock/thumb/'+slug+'.webp 640w, /'+entry.file+' '+entry.width+'w"'
    +' sizes="(max-width: 720px) calc(100vw - 32px), 680px" alt="'+entry.alt+'" width="'+entry.width+'" height="'+entry.height
    +'" class="article-hero-image" loading="lazy" decoding="async" fetchpriority="low" data-stock-slug="'+slug+'" data-stock-source="pexels">';
  const html='<!doctype html><head><link rel="canonical" href="https://dubaipoints.ae'+route+'"></head>'
    +'<body><article class="dp-reading-shell"><h1>Guide</h1><p>Contents stay unchanged.</p>'
    +'<div class="dp-reading-media dp-reading-column" data-reading-media>'+image+'</div></article></body>';
  return {html,route,entry,image,slug};
};

test("the exact supporting images alone gain a native narrow AVIF and retain the original tag",()=>{
  for(const type of types){
    const {html,route,entry,image,slug}=fixture(type);
    const output=transformGuideSupportingPhoto(html,route,entry);
    assert.equal(transformGuideSupportingPhoto(output,route,entry),output);
    assert.equal(output.replace(/<picture data-dp-guide-supporting-picture[^>]+><source[^>]+>(<img[^>]+>)<\/picture>/,"$1"),html);
    assert.ok(output.includes(image));
    assert.match(output,/type="image\/avif" media="\(max-width: 632px\) and \(max-resolution: 2dppx\)"/);
    assert.deepEqual(referencedCompactAssets(output)
      .filter(src=>src.includes(slug)).map(src=>assetJob(src,entries)),
      [400,800,960,1200].map(width=>({source:entry.file,width,format:"avif"})));
    assert.throws(()=>transformGuideSupportingPhoto(html.replace('loading="lazy"','loading="eager"'),route,entry),/native lazy/);
    assert.throws(()=>transformGuideSupportingPhoto(html.replace(' data-reading-media>',' data-reading-media data-reading-photo-lead>'),route,entry),/never alter/);
    assert.throws(()=>transformGuideSupportingPhoto(html,"/guides/",entry),/route drift/);
  }
  const config=read("astro.config.mjs").toString();
  assert.match(config,/integrations: \[\s*guideSupportingPhotoDelivery\(\),(?:\s*\/\/[^\n]*\n)*\s*hotelDetailPhotoDelivery\(\),\s*compactAssets\(\)/);
});

test("the approved same-source 800w codec meets byte, no-crop geometry and pixel-quality bounds at LH device size", async ()=>{
  for(const type of types){
    const {entry}=fixture(type);
    const original=read("public/"+entry.file);
    const job=await sharp(original).rotate().resize({width:800,withoutEnlargement:true})
      .avif({quality:50,effort:6,chromaSubsampling:"4:4:4"}).toBuffer({resolveWithObject:true});
    assert.equal(job.info.width,800);
    assert.ok(Math.abs(job.info.height-800*entry.height/entry.width)<1);
    assert.ok(job.data.length < (type==="cashback"?33_000:19_000));
    const width=665, height=Math.round(width*entry.height/entry.width);
    const rgb=(p:Buffer)=>sharp(p).rotate().resize(width,height,{fit:"fill"}).removeAlpha().toColourspace("srgb").raw().toBuffer();
    const [a,b]=await Promise.all([rgb(original),rgb(job.data)]);
    assert.equal(a.length,b.length);
    const mse=a.reduce((sum,p,i)=>sum+(p-b[i])**2,0)/a.length;
    const psnr=10*Math.log10(255*255/mse);
    assert.ok(psnr>(type==="cashback"?34:38),String(psnr));
  }
});
