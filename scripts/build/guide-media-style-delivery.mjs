// Exact Guide media cohort. No artwork, body, content or tracking mutations.
import { createHash } from "node:crypto";
import { lstat,readFile,realpath,writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath,pathToFileURL } from "node:url";
import { parseFragment } from "parse5";
import { GUIDE_MEDIA_ROUTES as VIEWPORT_ROUTES } from "./guide-viewport-media-delivery.mjs";
import viewportScope from "./guide-viewport-media-routes.json" with { type: "json" };
import { GUIDE_COMPARISON_ART_ROUTES } from "../../src/lib/guideComparisonArtwork.mjs";
import { inlineExactRouteStyles,STYLE_IDENTITY_TOKEN } from "./programme-style-delivery.mjs";
import { transformGuideMediaStyles } from "./home-style-delivery.mjs";

const INLINE_EXPAT="/guides/expat-starter/";
const GUIDE_MEDIA_ROUTES=VIEWPORT_ROUTES.filter(route=>!GUIDE_COMPARISON_ART_ROUTES.includes(route)&&
  viewportScope.routes[route].typographyUnchanged!==true);
const file="newsreader-latin-wght-italic-guide-media.woff2";
const sourceSha="48bc8861b9b2ca9300747cad4fd6a3b4ac3028d364df00bd1b72097baa75e509";
const assetDir=new URL("../../src/assets/fonts/",import.meta.url);
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
const attr=(n,k)=>n?.attrs?.find(a=>a.name===k)?.value;
const cls=(n,k)=>(attr(n,"class")??"").split(/\s+/).includes(k);
const text=n=>n.nodeName==="#text"?n.value:(n.childNodes??[]).map(text).join("");
function* descendants(n) {
  yield n;
  for(const child of n.childNodes??[]) yield* descendants(child);
}
const head=html=>{
  const match=/<head\b[^>]*>([\s\S]*?)<\/head\s*>/i.exec(html);
  if(!match) throw Error("Guide media normal head missing");
  return {markup:match[1],close:match.index+match[0].lastIndexOf("<")};
};
const tags=markup=>[...markup.matchAll(STYLE_IDENTITY_TOKEN)].map(([t])=>t);
const fontPreload=href=>`<link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin>`;

function expatItalicPreload(tokens,styles,font,alreadyCompact) {
  // Match the fully compiled original fallback, not a hard-coded Vite hash.
  const originalAsset=/url\(["']?(\/_astro\/newsreader-latin-wght-italic-site\.[A-Za-z0-9_-]+\.woff2)["']?\)/g;
  const urls=[...new Set(styles.flatMap(style=>[...style.matchAll(originalAsset)].map(([,href])=>href)))];
  if(urls.length!==1) throw Error("Expat Starter existing CSS/fallback identity drift");
  const original=fontPreload(urls[0]), compact=fontPreload(`/_astro/${font.asset}`);
  const hints=tokens.filter(t=>/^<link\b/i.test(t)&&/newsreader-latin-wght-italic-(?:site|guide-media)\./.test(t));
  if(hints.length!==1||hints[0]!== (alreadyCompact?compact:original)) {
    throw Error("Expat Starter italic preload identity drift");
  }
  return {original,compact};
}

export async function guideMediaItalicFace() {
  const [binary,raw,licence]=await Promise.all([readFile(new URL(file,assetDir)),
    readFile(new URL("guide-media-italic.manifest.json",assetDir),"utf8"),readFile(new URL("newsreader-OFL.txt",assetDir))]);
  const p=JSON.parse(raw), range=p.invariants?.unicodeRange;
  if(GUIDE_MEDIA_ROUTES.length!==14||Object.keys(p.guides??{}).join()!==GUIDE_MEDIA_ROUTES.join()||
     p.version!==1||p.file!==file||p.family!=="Newsreader Variable"||p.style!=="italic"||p.sourceSha256!==sourceSha||
     p.licence?.spdx!=="OFL-1.1"||p.licence.sha256!==sha(licence)||p.shaping?.allEqual!==true||
     p.invariants?.outlinesAndVariableAdvancesEqual!==true||p.widthMetricCodepoint!==0x30||!p.invariants.codepoints.includes(0x30)||
     GUIDE_MEDIA_ROUTES.some(r=>!p.proofTexts.includes(p.guides[r].deck))||
     binary.length!==p.bytes||binary.length>=32_000||sha(binary)!==p.sha256||binary.subarray(0,4).toString()!=="wOF2"||
     !/^U\+[A-F0-9]{4}(?:-[A-F0-9]{4})?(?:,U\+[A-F0-9]{4}(?:-[A-F0-9]{4})?)*$/.test(range)) {
    throw Error("Guide media italic source, route or verified asset drift");
  }
  const asset=file.replace(/\.woff2$/,`.${p.sha256.slice(0,16)}.woff2`);
  const css=`<style data-dp-guide-media-italic="${p.sha256}">@font-face{font-family:"Newsreader Variable";font-style:italic;font-weight:200 800;font-display:swap;src:url("/_astro/${asset}") format("woff2-variations");unicode-range:${range}}</style>`;
  return {asset,binary,css,proof:p.guides};
}

export function guideMediaTypography(html,readCss,font,route) {
  if(!GUIDE_MEDIA_ROUTES.includes(route)||
    tags(head(html).markup).filter(t=>t===`<link rel="canonical" href="https://dubaipoints.ae${route}">`).length!==1) {
    throw Error("Guide media typography route identity");
  }
  let result, preload;
  if(route===INLINE_EXPAT){
    // Earlier reviewed Expat CSS already ships inline and this pass
    // must not reread, rewrite, rearrange or duplicate those styles.
    const existing=tags(head(html).markup);
    const styles=existing.filter(t=>/^<style data-dp-expat-starter-css=/.test(t));
    if(existing.some(t=>/^<link\b[^>]*\brel="stylesheet"/i.test(t))||
      styles.length===0) {
      throw Error("Expat Starter existing CSS/fallback identity drift");
    }
    preload=expatItalicPreload(existing,styles,font,existing.some(t=>/^<style\b[^>]*\bdata-dp-guide-media-italic=/.test(t)));
    result={html,inlinedCount:0,cssBytes:0,fingerprint:sha(head(html).markup)};
  }else result=transformGuideMediaStyles(html,readCss);
  const {markup,close}=head(result.html);
  const tokens=tags(markup);
  const existing=tokens.filter(t=>/^<style\b[^>]*\bdata-dp-guide-media-italic=/.test(t));
  if(!tokens.some(t=>/^<style\b/i.test(t)&&t.includes("newsreader-latin-wght-italic-site."))||
     existing.length>1||existing.length===1&&(existing[0]!==font.css||!markup.endsWith(font.css))) {
    throw Error("Guide media italic declaration order or original fallback mismatch");
  }
  if(existing.length) return result;
  if(route!==INLINE_EXPAT&&result.inlinedCount===0) throw Error("Guide media stale assigned stylesheet markers");
  const updated=preload?markup.replace(STYLE_IDENTITY_TOKEN,t=>t===preload.original?preload.compact:t):markup;
  return {...result,html:result.html.slice(0,close-markup.length)+updated+font.css+result.html.slice(close),
    inlinedCount:result.inlinedCount+1,cssBytes:result.cssBytes+Buffer.byteLength(font.css),
    fingerprint:sha(result.fingerprint+"\0"+font.css+(preload?"\0"+preload.compact:""))};
}

export async function inlineGuideMediaStyles(dist) {
  const font=await guideMediaItalicFace();
  const directory=path.join(await realpath(dist),"_astro");
  if(!(await lstat(directory)).isDirectory()||await realpath(directory)!==directory) throw Error("Guide media font folder drift");
  const output=path.join(directory,font.asset);
  const verify=async()=>{
    if(!(await lstat(output)).isFile()||await realpath(output)!==output||!(await readFile(output)).equals(font.binary)){
      throw Error("Guide media font path collision");
    }
  };
  await verify().catch(error=>{if(error.code!=="ENOENT") throw error;});
  const results=await inlineExactRouteStyles(dist,{
    routes:GUIDE_MEDIA_ROUTES,label:"Guide media typography",
    transform(html,readCss) {
      const chosen=GUIDE_MEDIA_ROUTES.filter(r=>tags(head(html).markup).includes(
        `<link rel="canonical" href="https://dubaipoints.ae${r}">`));
      if(chosen.length!==1) throw Error("Guide media typography route identity");
      return guideMediaTypography(html,readCss,font,chosen[0]);
    },
    isExpectedBody(body,route) {
      const nodes=[...descendants(parseFragment(body))];
      const shell=nodes.filter(n=>n.tagName==="article"&&cls(n,"dp-reading-shell"));
      const decks=nodes.filter(n=>n.tagName==="p"&&cls(n,"deck")&&cls(n.parentNode?.parentNode,"dp-reading-head"));
      return shell.length===1&&decks.length===1&&
        text(decks[0]).replace(/[ \r\n\t\f]+/g," ").replace(/^ +| +$/g,"")===font.proof[route]?.deck;
    },
  });
  await writeFile(output,font.binary,{flag:"wx"}).catch(async error=>{if(error.code!=="EEXIST") throw error;await verify();});
  return results;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../..");
  inlineGuideMediaStyles(process.argv[2]??path.join(root,"dist"))
    .then(items=>console.log(`[guide-media-style] ${items.length} exact heads; Expat Starter italic only`))
    .catch(error=>{console.error(error.message);process.exitCode=1;});
}
