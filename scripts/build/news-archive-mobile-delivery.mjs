// Only routes with a saved public mobile miss are eligible.
import { createHash } from "node:crypto";
import { lstat, readFile, realpath, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parse, parseFragment } from "parse5";
import { inlineExactRouteStyles, STYLE_IDENTITY_TOKEN } from "./programme-style-delivery.mjs";
import { transformNewsArchiveStyles } from "./home-style-delivery.mjs";
import { polandGuideFaceBundle } from "./poland-guide-style-delivery.mjs";
import scope from "./news-archive-mobile-routes.json" with { type: "json" };
import skopjeProof from "./news-skopje-italic-proof.json" with { type: "json" };

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const scriptPath = "/scripts/news-supporting-photo.mjs";
const moduleTag = `<script type="module" src="${scriptPath}"></script>`;
const slotKey = "data-dp-news-supporting-photo";
const template = "data-dp-news-photo-template";
// A JS-on <noscript> contains raw text. Only the real JS-off child may
// participate in layout; leave the browser's native hiding rule otherwise.
const fallbackStyle='<style data-dp-news-photo-fallback>[data-dp-news-supporting-photo]>noscript:has(>img){display:contents}[data-dp-news-supporting-photo]:has(>img,>noscript>img){--dp-photo-reserve:auto}</style>';
export const SKOPJE_ARTICLE = "/news/flydubai-dubai-skopje-three-weekly-from-1-april-2027/";
const skopjeCanon = `<link rel="canonical" href="https://dubaipoints.ae${SKOPJE_ARTICLE}">`;
const skopjeMarker = "data-dp-news-skopje-italic";
const attr = (n, k) => n?.attrs?.find(x=>x.name===k)?.value;
const cls = (n, k) => (attr(n,"class")??"").split(/\s+/).includes(k);
function* nodes(n) { yield n; for(const c of n.childNodes??[]) yield* nodes(c); }
const text = n=>n.nodeName==="#text"?n.value:(n.childNodes??[]).map(text).join("");
const clean = s=>s.replace(/\s+/g," ").trim();
const sha = s=>createHash("sha256").update(s).digest("hex");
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
function hasSkopjeCorpus(article) {
  const children = [...nodes(article)];
  const [lead,...extraLead] = children.filter(n=>attr(n,"data-reading-photo-lead")!==undefined);
  const photo = lead && [...nodes(lead)].filter(n=>n.tagName==="img"&&cls(n,"article-hero-image"));
  const img = photo?.length===1?photo[0]:null;
  const exactLead = !extraLead.length && attr(img,"loading")==="eager" && attr(img,"fetchpriority")==="high"
    && attr(img,"data-stock-slug")==="news-"+getEntry(SKOPJE_ARTICLE).slug;
  const decks = children.filter(n=>n.tagName==="p"&&cls(n,"deck")&&cls(n.parentNode?.parentNode,"dp-reading-head")).map(n=>clean(text(n)));
  const emphasis = children.filter(n=>["em","i","blockquote","figcaption"].includes(n.tagName))
    .map(n=>clean(text(n))).filter(Boolean);
  return exactLead && decks.length===1 && decks[0]===skopjeProof.deck &&
    JSON.stringify(emphasis)===JSON.stringify(skopjeProof.emphasis);
}
// Only desks with measured mobile misses get ordered CSS in the head.
// The article photo and font exceptions do not apply to these indexes.
const deskHeadings = new Map([
  ["/news/", "What’s new in UAE travel and rewards"],
  ["/news/airlines/", "Airline news"],
  ["/news/banking/", "Banking news"],
  ["/news/hotels/", "Hotel news"],
]);
export function isNewsDeskIndex(body, route) {
  if (!deskHeadings.has(route)) return false;
  const dom = [...nodes(parseFragment(body))];
  const desks = dom.filter(n=>n.tagName==="div" && cls(n,"dp-desk"));
  const headings = dom.filter(n=>n.tagName==="h1");
  const tabs = dom.filter(n=>n.tagName==="a" && cls(n.parentNode,"dp-desk-tabs") && attr(n,"aria-current")==="page");
  return desks.length===1 && headings.length===1 && clean(text(headings[0]))===deskHeadings.get(route)
    && tabs.length===1 && attr(tabs[0],"href")===route && desks[0]===tabs[0].parentNode.parentNode?.parentNode;
}
const expectedBody = (body,route) => {
  if (deskHeadings.has(route)) return isNewsDeskIndex(body,route);
  const articles=[...nodes(parseFragment(body))].filter(n=>n.tagName==="article"&&cls(n,"dp-reading-shell"));
  return articles.length===1 && (route!==SKOPJE_ARTICLE || hasSkopjeCorpus(articles[0]));
};
export const isSkopjeNewsBody=body=>expectedBody(body,SKOPJE_ARTICLE);
const isSkopjeHead = head => [...head.matchAll(STYLE_IDENTITY_TOKEN)].some(([token])=>token===skopjeCanon);

export async function skopjeItalicFace() {
  const {config}=getEntry(SKOPJE_ARTICLE);
  const {bundle}=await polandGuideFaceBundle();
  const face=single(bundle.filter(f=>f.sourcePrefix==="newsreader-latin-wght-italic-site"),"shared exact Latin italic");
  const region=face.unicodeRange.split(",").map(s=>s.slice(2).split("-").map(n=>Number.parseInt(n,16)));
  const corpus=[...skopjeProof.deck,...skopjeProof.emphasis.flatMap(s=>[...s]),...skopjeProof.widthMetricProbe];
  const cmap=new Set(face.invariants.codepoints);
  if(config.photo || skopjeProof.route!==SKOPJE_ARTICLE || skopjeProof.proof?.allEqual!==true || skopjeProof.proof?.shapingCases!==165
     || skopjeProof.proof?.licence!=="OFL-1.1" || face.sourceSha256!==skopjeProof.sourceSha256
     || face.sha256!==skopjeProof.replacementSha256 || face.sourceBytes!==skopjeProof.originalBytes
     || face.binary.length!==skopjeProof.replacementBytes || corpus.some(c=>{
       const p=c.codePointAt(0);
       return !cmap.has(p)||!region.some(([lo,hi=lo])=>p>=lo&&p<=hi);
     })) throw Error("News Skopje italic coverage or source drift");
  return {...face,css:`<style ${skopjeMarker}="${face.sha256}">${face.rule}</style>`};
}

export function transformSkopjeNewsStyles(html,readCss,face) {
  const h = /<head\b[^>]*>([\s\S]*?)<\/head>/i.exec(html);
  if(!h || !isSkopjeHead(h[1])) throw Error("News Skopje canonical mismatch");
  const prior = [...h[1].matchAll(new RegExp(`<style\\b[^>]*\\b${skopjeMarker}\\b[^>]*>[\\s\\S]*?<\\/style>`,"g"))];
  if(prior.length && (prior.length!==1 || prior[0][0]!==face.css || !h[1].endsWith(face.css))) throw Error("News Skopje prior rule drift");
  const result=transformNewsArchiveStyles(html,readCss);
  const next=/<head\b[^>]*>([\s\S]*?)<\/head>/i.exec(result.html);
  const styleCSS=[...next[1].matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map(m=>m[1]).join("\n");
  const original=[...styleCSS.matchAll(/@font-face\{([^{}]+)\}/g)].filter(m=>m[1].includes(`src:url(${face.sourceHref})`));
  if(!original.length || !original.every(m=>m[1].includes("font-family:Newsreader Variable;")
      && m[1].includes("font-style:italic;") && m[1].includes("font-weight:200 800;")
      && m[1].includes(`unicode-range:${face.sourceRange}`))) throw Error("News Skopje original italic fallback drift");
  if (prior.length) {
    if (result.html!==html) throw Error("News Skopje exact stylesheet order drift");
    return result;
  }
  const at=next.index+next[0].lastIndexOf("</head>"), updated=result.html.slice(0,at)+face.css+result.html.slice(at);
  return {...result,html:updated,htmlBytesAfter:Buffer.byteLength(updated),inlinedCount:result.inlinedCount+1,
    cssBytes:result.cssBytes+Buffer.byteLength(face.css),fingerprint:sha(result.fingerprint+"\0"+face.css)};
}

export async function deliverNewsStyles(dist) {
  const routes=Object.keys(scope);
  routes.forEach(getEntry);
  routes.push(...deskHeadings.keys());
  const face=await skopjeItalicFace(), build=await realpath(dist);
  // The Poland build step already emitted the content-addressed same-source
  // asset. Confirm both compiled resources rather than creating a second copy.
  for(const [rel,expected] of [[face.sourceHref.slice(1),face.sourceSha256],[`_astro/${face.asset}`,face.sha256]]) {
    const file=path.join(build,rel);
    if(!(await lstat(file)).isFile()||await realpath(file)!==file||sha(await readFile(file))!==expected) {
      throw Error("News Skopje compiled font identity drift");
    }
  }
  const transform=(html,readCss)=>isSkopjeHead(html.slice(0,html.indexOf("</head>")))
    ? transformSkopjeNewsStyles(html,readCss,face):transformNewsArchiveStyles(html,readCss);
  return inlineExactRouteStyles(dist,{routes,label:"News archive",transform,isExpectedBody:expectedBody});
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
  const foundFallback=doc.filter(n=>n.tagName==="style"&&attr(n,"data-dp-news-photo-fallback")!==undefined);
  if (attr(canonical,"href")!=="https://dubaipoints.ae"+route) throw Error("News photo canonical mismatch");
  const existing=Boolean(foundSlot.length||foundModule.length||foundFallback.length);
  const part=(n)=>html.slice(n.sourceCodeLocation?.startOffset,n.sourceCodeLocation?.endOffset);
  const span=`<span ${slotKey}="${id}" style="display:block;inline-size:100%;aspect-ratio:var(--dp-photo-reserve,${stock.width}/${stock.height});max-block-size:440px">`;
  let node, image, original, tagHost;
  if (existing) {
    node=single(foundSlot,"existing slot");
    if (foundPhoto.length||part(single(foundModule,"existing module"))!==moduleTag||
        part(single(foundFallback,"existing real-image fallback style"))!==fallbackStyle||
        attr(node,slotKey)!==id||!part(node).startsWith(span)||!part(node).endsWith("</span>")) throw Error("News photo prior transform drift");
    const inside=part(node).slice(span.length,-7);
    const saved=inside.match(/^<template data-dp-news-photo-template>([\s\S]*)<\/template><noscript>([\s\S]*)<\/noscript>$/);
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
  const replacement=`${span}<template ${template}>${original}</template><noscript>${original}</noscript></span>`;
  return {html:html.slice(0,loc.startOffset)+replacement+html.slice(loc.endOffset,end)+fallbackStyle+moduleTag+html.slice(end),changed:true};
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
