// Exact, post-Pagefind activation barriers for measured lower guide art.
// Original HTML remains available on every browser without scripting.
import assert from "node:assert/strict";
import { lstat,readFile,realpath,writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath,pathToFileURL } from "node:url";
import { parse,parseFragment } from "parse5";
import scope from "./guide-viewport-media-routes.json" with { type:"json" };

export const GUIDE_MEDIA_ROUTES = Object.freeze(Object.keys(scope.routes));
const runtime="/scripts/guide-viewport-media.mjs";
const script=`<script type="module" src="${runtime}"></script>`;
const attr=(n,key)=>n?.attrs?.find(a=>a.name===key)?.value;
const cls=(n,key)=>(attr(n,"class")??"").split(/\s+/).includes(key);
function* descendants(n) {
  yield n;
  for (const c of n.childNodes??[]) yield* descendants(c);
}
function ancestor(n,match) {
  for (let p=n.parentNode;p;p=p.parentNode) if(match(p)) return p;
}
const one=(values,identity)=>{
  if(values.length!==1) throw Error(`Guide media shape drift: ${identity}`);
  return values[0];
};
const sourceNode=(n)=>n.sourceCodeLocation;
const NODE_ID="data-dp-guide-media-slot";
const COMPARE_RESERVED="data-card-art-reserved";
const FALLBACK_STYLE="data-dp-guide-media-nojs";
// A scripted browser parses noscript as raw text: never expose it as a
// flex/grid item. Only the unscripted original <img> makes this rule match.
const fallback=`<style ${FALLBACK_STYLE}>[${NODE_ID}]>noscript:has(>img){display:contents}[${NODE_ID}^="supporting:"]:has(>img,>noscript>img){--dp-photo-reserve:auto}</style>`;
const token=(kind,id)=>`${kind}:${id}`;
const wrapped=raw=>`<template data-dp-guide-media-template>${raw}</template><noscript>${raw}</noscript>`;
const previous=/^<template data-dp-guide-media-template>([\s\S]+?)<\/template><noscript>([\s\S]+?)<\/noscript>$/;

function inspectImage(n,kind,id,stocks,cards) {
  if(n.tagName!=="img"||attr(n,"loading")!=="lazy"||attr(n,"decoding")!=="async"||
      n.attrs.some(a=>/^on/i.test(a.name)||a.name==="style"||a.name==="srcdoc")) throw Error("Guide media image attribute drift");
  if(kind==="supporting"){
    const stock=stocks.get(id);
    if(!stock||stock.slug!==id||!["pexels","editorial","ai-generated"].includes(stock.source)||
       !/^images\/(?:stock|ai)\/[a-z0-9-]+\.(?:jpg|jpeg|png|webp|avif)$/.test(stock.file)||!stock.alt||!stock.licence||
       !Number.isSafeInteger(stock.width)||stock.width<=0||!Number.isSafeInteger(stock.height)||stock.height<=0||
       attr(n,"src")!=="/"+stock.file||attr(n,"alt")!==stock.alt||attr(n,"width")!==String(stock.width)||
       attr(n,"height")!==String(stock.height)||attr(n,"data-stock-slug")!==id||attr(n,"data-stock-source")!==stock.source||
       attr(n,"fetchpriority")!=="low"||!cls(n,"article-hero-image")) throw Error("Guide supporting artwork manifest drift");
    return stock;
  }
  const art=cards[id], key=kind==="compare"?"data-compare-card-art":"data-card-art";
  if(!Object.hasOwn(cards,id)||art.file!==`images/cards/${id}.webp`||!Number.isInteger(art.width)||!Number.isInteger(art.height)||
      attr(n,"src")!=="/"+art.file||attr(n,"width")!==String(art.width)||attr(n,"height")!==String(art.height)||attr(n,key)!==id||
      (kind==="compare"?attr(n,"alt")!=="":!attr(n,"alt")?.trim())) throw Error("Guide card-art manifest drift");
  return art;
}

function inspectPlacement(node,kind,id) {
  const host=node.parentNode;
  if(kind==="supporting"){
    const media=cls(host,"dp-ai-figure")?host.parentNode:host;
    const article=media.parentNode;
    if(!cls(media,"dp-reading-media")||attr(media,"data-reading-media")===undefined||
      attr(media,"data-reading-photo-lead")!==undefined||!cls(article,"dp-reading-shell")||article.tagName!=="article"||
      !article.childNodes.some(x=>cls(x,"dp-article-body"))||article.childNodes.indexOf(media)<=article.childNodes.findIndex(x=>cls(x,"dp-article-body"))) {
      throw Error("Guide media must be supporting art after article body, never a lead");
    }
    if(cls(host,"dp-ai-figure")&&host.childNodes.filter(x=>attr(x,"data-image-ai-label")!==undefined).length!==1){
      throw Error("Guide media existing attribution drift");
    }
    return;
  }
  if(kind==="related"){
    if(!cls(node,"dp-card-art")||!cls(node,"is-thumb")||host.tagName!=="a"||attr(host,"href")!==`/cards/${id}/`||
      !ancestor(node,x=>cls(x,"dp-guide-cards"))||!ancestor(node,x=>cls(x,"dp-reading-shell"))){
      throw Error("Guide related card artwork identity drift");
    }
  } else {
    const heading=host.parentNode;
    if(node.tagName!=="span"||host.tagName!=="span"||!cls(node,"dp-compare-card-imagebox")||
        !cls(host,"dp-compare-card-art")||attr(host,"data-size")!=="identity"||attr(host,"data-finder-art-viewport")!==undefined||
        !cls(heading,"dp-comparison-heading")||!ancestor(node,x=>cls(x,"dp-prose"))||
        (host.childNodes??[]).filter(n=>cls(n,"dp-compare-card-imagebox")).length!==1) {
      throw Error("Guide comparison artwork identity drift");
    }
    return host;
  }
}

const photoSlot=(id,stock)=>`<span ${NODE_ID}="${token("supporting",id)}" style="display:block;inline-size:100%;aspect-ratio:var(--dp-photo-reserve,${stock.width}/${stock.height});max-block-size:440px">`;

export function planGuideViewportMedia(html,route,stocks,cards) {
  const cfg=Object.hasOwn(scope.routes,route)?scope.routes[route]:null;
  if(!cfg) throw Error("Route outside exact measured Guide media scope");
  const root=parse(html,{sourceCodeLocationInfo:true});
  const nodes=[...descendants(root)];
  const canonical=one(nodes.filter(n=>n.tagName==="link"&&attr(n,"rel")==="canonical"),"canonical");
  const body=one(nodes.filter(n=>n.tagName==="body"),"body");
  if(attr(canonical,"href")!=="https://dubaipoints.ae"+route) throw Error("Guide media canonical drift");
  const sets=[...(cfg.supporting?[["supporting",cfg.supporting]]:[]),...(cfg.related??[]).map(id=>["related",id]),
    ...(cfg.compare??[]).map(id=>["compare",id])];
  const already=nodes.filter(n=>attr(n,NODE_ID)!==undefined);
  const scripts=nodes.filter(n=>n.tagName==="script"&&attr(n,"src")===runtime);
  const styles=nodes.filter(n=>n.tagName==="style"&&attr(n,FALLBACK_STYLE)!==undefined);
  if(already.length||scripts.length||styles.length){
    if(already.length!==sets.length||scripts.length!==1||styles.length!==1||
       styles[0].parentNode!==body||scripts[0].parentNode!==body||
       sourceNode(scripts[0])?.endOffset!==sourceNode(body)?.endTag?.startOffset||
       html.slice(sourceNode(styles[0])?.startOffset,sourceNode(scripts[0])?.endOffset)!==fallback+script)
      throw Error("Guide media partial or unknown delivery");
    for (const [kind,id] of sets){
      const n=one(already.filter(x=>attr(x,NODE_ID)===token(kind,id)),id);
      const loc=sourceNode(n);
      const match=previous.exec(html.slice(loc?.startTag?.endOffset,loc?.endTag?.startOffset).trim());
      if(!match||match[1]!==match[2]) throw Error("Guide media no-JS source drift");
      const original=one(parseFragment(match[1]).childNodes??[],id+" original");
      const asset=inspectImage(original,kind,id,stocks,cards);
      const compareHost=inspectPlacement(n,kind,id);
      if(kind==="compare"&&(attr(compareHost,COMPARE_RESERVED)!==""||
        !html.slice(sourceNode(compareHost)?.startOffset,sourceNode(compareHost)?.startTag?.endOffset).endsWith(` ${COMPARE_RESERVED}>`))) {
        throw Error("Guide comparison artwork reservation drift");
      }
      if(kind==="supporting"&&html.slice(loc.startOffset,loc.startTag.endOffset)!==photoSlot(id,asset)) {
        throw Error("Guide media supporting dimensions drift");
      }
    }
    return {html,wrapped:0};
  }
  const changes=[];
  for(const [kind,id] of sets){
    const idKey=kind==="supporting"?"data-stock-slug":kind==="compare"?"data-compare-card-art":"data-card-art";
    const n=one(nodes.filter(x=>x.tagName==="img"&&attr(x,idKey)===id),id);
    const art=inspectImage(n,kind,id,stocks,cards);
    const loc=sourceNode(n);
    if(!Number.isInteger(loc?.startOffset)||!Number.isInteger(loc.endOffset)) throw Error("Guide media original offsets missing");
    const raw=html.slice(loc.startOffset,loc.endOffset);
    if(kind==="supporting"){
      inspectPlacement(n,kind,id);
      changes.push([loc.startOffset,loc.endOffset,photoSlot(id,art)+wrapped(raw)+"</span>"]);
    }else{
      const host=n.parentNode;
      const compareHost=inspectPlacement(host,kind,id);
      const children=(host.childNodes??[]).filter(x=>x.tagName);
      if(children.length!==1||children[0]!==n) throw Error("Guide card artwork no longer a single image inside its box");
      const start=sourceNode(host)?.startTag?.endOffset-1;
      if(!Number.isInteger(start)||html[start]!==">") throw Error("Guide media card box offsets missing");
      changes.push([start,start,` ${NODE_ID}="${token(kind,id)}"`]);
      if(kind==="compare") {
        // The established component hides empty frames without this marker.
        // Its authored dimensions must exist before IntersectionObserver can
        // see the inner slot; source/credit/fallback markup stay byte-identical.
        const outer=sourceNode(compareHost)?.startTag?.endOffset-1;
        if(attr(compareHost,COMPARE_RESERVED)!==undefined||!Number.isInteger(outer)||html[outer]!==">") {
          throw Error("Guide comparison artwork reservation drift");
        }
        changes.push([outer,outer,` ${COMPARE_RESERVED}`]);
      }
      changes.push([loc.startOffset,loc.endOffset,wrapped(raw)]);
    }
  }
  const close=sourceNode(body)?.endTag?.startOffset;
  if(!Number.isInteger(close)) throw Error("Guide media body close missing");
  changes.push([close,close,fallback+script]);
  let out=html;
  for(const [from,to,value] of changes.sort((a,b)=>b[0]-a[0])) out=out.slice(0,from)+value+out.slice(to);
  return {html:out,wrapped:sets.length};
}

export async function deliverGuideViewportMedia(dist) {
  const input=path.resolve(dist);
  if(!(await lstat(input)).isDirectory()) throw Error("Guide media output requires a real root");
  const root=await realpath(input);
  const regular=async rel=>{
    const file=path.join(root,rel);
    if(!(await lstat(file)).isFile()||await realpath(file)!==file) throw Error("Guide media output identity drift");
    return file;
  };
  await regular(runtime.slice(1));
  const [manifest,cards]=await Promise.all([
    readFile(new URL("../../data/stock/manifest.json",import.meta.url),"utf8").then(JSON.parse),
    readFile(new URL("../../data/card-art/manifest.json",import.meta.url),"utf8").then(JSON.parse),
  ]);
  const stocks=new Map(manifest.entries.map(e=>[e.slug,e]));
  assert.equal(stocks.size,manifest.entries.length,"unique approved stock sources");
  const pending=[];
  for(const route of GUIDE_MEDIA_ROUTES){
    const file=await regular(route.slice(1)+"index.html");
    const raw=await readFile(file);
    const plan=planGuideViewportMedia(new TextDecoder("utf-8",{fatal:true}).decode(raw),route,stocks,cards);
    pending.push({file,raw,plan});
  }
  for(const p of pending) if(!(await readFile(p.file)).equals(p.raw)) throw Error("Guide media input drift");
  for(const p of pending) if(p.plan.wrapped) await writeFile(p.file,p.plan.html,"utf8");
  return pending.reduce((sum,p)=>sum+p.plan.wrapped,0);
}

if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../..");
  deliverGuideViewportMedia(process.argv[2]??path.join(root,"dist"))
    .then(n=>console.log(`[guide-viewport-media] ${n} exact original renderings after Pagefind`))
    .catch(error=>{console.error(error.message);process.exitCode=1;});
}
