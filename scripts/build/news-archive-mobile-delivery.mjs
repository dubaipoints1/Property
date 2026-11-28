// Only routes with a saved public mobile miss are eligible.
import { lstat, readFile, realpath, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parse, parseFragment } from "parse5";
import { inlineExactRouteStyles } from "./programme-style-delivery.mjs";
import { transformNewsArchiveStyles } from "./home-style-delivery.mjs";
import scope from "./news-archive-mobile-routes.json" with { type: "json" };

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const scriptPath = "/scripts/news-supporting-photo.mjs";
const moduleTag = `<script type="module" src="${scriptPath}"></script>`;
const slotKey = "data-dp-news-supporting-photo";
const template = "data-dp-news-photo-template";
const attr = (n, k) => n?.attrs?.find(x=>x.name===k)?.value;
const cls = (n, k) => (attr(n,"class")??"").split(/\s+/).includes(k);
function* nodes(n) { yield n; for(const c of n.childNodes??[]) yield* nodes(c); }
const single = (list,label) => {
  if (list.length!==1) throw Error("News archive identity mismatch: "+label);
  return list[0];
};
const routePattern = /^\/news\/([a-z0-9]+(?:-[a-z0-9]+)*)\/$/;
const getEntry = (route) => {
  const slug=routePattern.exec(route)?.[1];
  const config=Object.hasOwn(scope,route)?scope[route]:null;
  if (!slug||!config||config.styles!==true||typeof config.photo!=="boolean") throw Error("News archive scope mismatch");
  return {slug,config};
};
const expectedBody = (body) => [...nodes(parseFragment(body))]
  .filter(n=>n.tagName==="article"&&cls(n,"dp-reading-shell")).length===1;

export function deliverNewsStyles(dist) {
  const routes=Object.keys(scope);
  routes.forEach(getEntry);
  return inlineExactRouteStyles(dist,{routes,label:"News archive",transform:transformNewsArchiveStyles,isExpectedBody:expectedBody});
}

export function planNewsSupportingPhoto(html,route,stock) {
  const {slug,config}=getEntry(route);
  const id="news-"+slug;
  if (!config.photo||!stock||stock.slug!==id||!stock.licence||!stock.alt||
      !/^images\/(?:stock|ai)\/[a-z0-9-]+\.(?:jpg|jpeg|png|webp|avif)$/.test(stock.file)||
      ![stock.width,stock.height].every(x=>Number.isSafeInteger(x)&&x>0)) throw Error("News photo source mismatch");
  const doc=[...nodes(parse(html,{sourceCodeLocationInfo:true}))];
  const canonical=single(doc.filter(n=>n.tagName==="link"&&attr(n,"rel")==="canonical"),"canonical");
  const body=single(doc.filter(n=>n.tagName==="body"),"body");
  const foundPhoto=doc.filter(n=>n.tagName==="img"&&attr(n,"data-stock-slug")===id);
  const foundSlot=doc.filter(n=>attr(n,slotKey)!==undefined);
  const foundModule=doc.filter(n=>n.tagName==="script"&&attr(n,"src")===scriptPath);
  if (attr(canonical,"href")!=="https://dubaipoints.ae"+route) throw Error("News photo canonical mismatch");
  const existing=Boolean(foundSlot.length||foundModule.length);
  const part=(n)=>html.slice(n.sourceCodeLocation?.startOffset,n.sourceCodeLocation?.endOffset);
  const span=`<span ${slotKey}="${id}" style="display:block;aspect-ratio:${stock.width}/${stock.height};max-block-size:440px">`;
  let node, image, original, tagHost;
  if (existing) {
    node=single(foundSlot,"existing slot");
    if (foundPhoto.length||part(single(foundModule,"existing module"))!==moduleTag||
        attr(node,slotKey)!==id||!part(node).startsWith(span)||!part(node).endsWith("</span>")) throw Error("News photo prior transform drift");
    const inside=part(node).slice(span.length,-7);
    const saved=inside.match(/^<template data-dp-news-photo-template>([\s\S]*)<\/template><noscript style="display:contents">([\s\S]*)<\/noscript>$/);
    if (!saved||saved[1]!==saved[2]) throw Error("News photo no-JavaScript fallback mismatch");
    original=saved[1];
    image=single(parseFragment(original).childNodes,"exact image");
    tagHost=node.parentNode;
  } else {
    node=image=single(foundPhoto,"source image");
    original=part(node);
    tagHost=node.parentNode;
  }
  if (image.tagName!=="img"||image.attrs.some(x=>/^on/i.test(x.name)||["style","srcdoc"].includes(x.name))||
      attr(image,"src")!=="/"+stock.file||attr(image,"alt")!==stock.alt||attr(image,"data-stock-source")!==stock.source||
      attr(image,"loading")!=="lazy"||attr(image,"decoding")!=="async"||attr(image,"fetchpriority")!=="low"||
      attr(image,"width")!==String(stock.width)||attr(image,"height")!==String(stock.height)||!cls(image,"article-hero-image")) {
    throw Error("News photo original attributes changed");
  }
  const media=cls(tagHost,"dp-ai-figure")?tagHost.parentNode:tagHost;
  const article=media?.parentNode;
  const bodyIndex=article?.childNodes?.findIndex(n=>cls(n,"dp-article-body"))??-1;
  if (!article||article.tagName!=="article"||!cls(article,"dp-reading-shell")||!cls(media,"dp-reading-media")||
      attr(media,"data-reading-media")===undefined||attr(media,"data-reading-photo-lead")!==undefined||
      bodyIndex<0||article.childNodes.indexOf(media)<=bodyIndex) throw Error("News photo must be supporting artwork, not a lead");
  if (existing) return {html,changed:false};
  const loc=node.sourceCodeLocation, end=body.sourceCodeLocation?.endTag?.startOffset;
  if (!loc||!Number.isInteger(end)||loc.endOffset>=end) throw Error("News photo source offsets missing");
  const replacement=`${span}<template ${template}>${original}</template><noscript style="display:contents">${original}</noscript></span>`;
  return {html:html.slice(0,loc.startOffset)+replacement+html.slice(loc.endOffset,end)+moduleTag+html.slice(end),changed:true};
}

export async function deliverNewsPhotos(dist) {
  const absolute=path.resolve(dist);
  if (!(await lstat(absolute)).isDirectory()) throw Error("News output root must be real");
  const build=await realpath(absolute);
  const realFile=async rel=>{
    const target=path.join(build,rel);
    if (!(await lstat(target)).isFile()||await realpath(target)!==target) throw Error("News output path drift");
    return target;
  };
  await realFile(scriptPath.slice(1));
  const stock=JSON.parse(await readFile(path.join(root,"data/stock/manifest.json"),"utf8")).entries;
  const entries=new Map(stock.map(x=>[x.slug,x]));
  if (entries.size!==stock.length) throw Error("News stock identity drift");
  const pending=[];
  for (const route of Object.keys(scope)) {
    const {slug,config}=getEntry(route);
    if (!config.photo) continue;
    const target=await realFile(`news/${slug}/index.html`);
    const raw=await readFile(target);
    const next=planNewsSupportingPhoto(new TextDecoder("utf-8",{fatal:true}).decode(raw),route,entries.get("news-"+slug));
    if (next.changed) pending.push({target,raw,next});
  }
  for (const {target,raw} of pending) if (!(await readFile(target)).equals(raw)) throw Error("News output drift before rewrite");
  for (const {target,next} of pending) await writeFile(target,next.html,"utf8");
  return pending.length;
}

if (process.argv[1] && import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href) {
  const step=process.argv[2];
  const action=step==="styles"?deliverNewsStyles:step==="photos"?deliverNewsPhotos:null;
  if (!action) throw Error("Expected styles or photos");
  action(process.argv[3]??path.join(root,"dist"))
    .then(result=>console.log(`[news-archive-mobile] ${step}: ${Array.isArray(result)?result.length:result} exact routes`))
    .catch(error=>{console.error(error.message);process.exitCode=1;});
}
