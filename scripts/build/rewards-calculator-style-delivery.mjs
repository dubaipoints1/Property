// Calculator-only delivery: the existing full Latin face covers both
// previous ranges, so the original two declarations can share one URL.
// Keep their order, ranges, metrics and all regional fallback rules.
import { createHash } from "node:crypto";
import { lstat,readFile,readdir,realpath } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath,pathToFileURL } from "node:url";
import { parse } from "parse5";
import { transformManualCardStyles } from "./home-style-delivery.mjs";
import { inlineExactRouteStyles } from "./programme-style-delivery.mjs";

const route="/calculator/";
const site=/^\/_astro\/newsreader-latin-wght-normal-site\.[A-Za-z0-9_-]+\.woff2$/;
const full=/^\/_astro\/newsreader-latin-wght-normal\.[A-Za-z0-9_-]+\.woff2$/;
const siteSha="09fc0ec520116f43150738903f71eca3d31b53da7c7d9010cde8ce99bddcd0c9";
const fullSha="62981321d9a3cc7a61a73792729043703fd6112da86e8ec848bb57f088578757";
const sha=value=>createHash("sha256").update(value).digest("hex");
const attr=(node,k)=>node.attrs?.find(a=>a.name===k)?.value;
const headOf=html=>{
  const m=/<head\b[^>]*>([\s\S]*?)<\/head\s*>/i.exec(html);
  if(!m) throw Error("Rewards calculator head missing");
  return {inner:m[1],start:m.index+m[0].indexOf(">")+1,end:m.index+m[0].lastIndexOf("<")};
};
const hint=href=>'<link rel="preload" href="'+href+'" as="font" type="font/woff2" crossorigin>';
const marker="<!-- dp-rewards-calculator-original-latin -->";
const styleRe=/<style data-dp-manual-card-css="(\/_astro\/[^"]+\.css)" data-dp-css-sha256="([a-f0-9]{64})">([\s\S]*?)<\/style>/g;
const count=(text,token)=>text.split(token).length-1;
function* nodes(node) {
  yield node;
  if (["script","style","template","noscript"].includes(node.tagName)) return;
  for(const child of node.childNodes??[]) yield* nodes(child);
}

export function transformRewardsCalculatorStyles(html,readCss,{siteHref,fullHref}) {
  if(!site.test(siteHref)||!full.test(fullHref)) throw Error("Rewards calculator normal face URL identity");
  const old=headOf(html), previous=count(old.inner,marker);
  const oldSrc="src:url("+siteHref+")", newSrc="src:url("+fullHref+")";
  if(count(old.inner,'<link rel="canonical" href="https://dubaipoints.ae'+route+'">')!==1) {
    throw Error("Rewards calculator canonical mismatch");
  }
  if(previous){
    const styles=[...old.inner.matchAll(styleRe)];
    if(previous!==1||!old.inner.endsWith(marker)||!styles.length||styles.some(m=>sha(m[3])!==m[2])||
       count(old.inner,hint(fullHref))!==1||count(old.inner,hint(siteHref))||count(old.inner,oldSrc)||
       count(old.inner,newSrc)!==2) throw Error("Rewards calculator repeat delivery drift");
    return {html,htmlBytesAfter:Buffer.byteLength(html),inlinedCount:0,cssBytes:0,fingerprint:sha(old.inner)};
  }
  if(count(old.inner,hint(siteHref))!==1||count(old.inner,hint(fullHref))||
     old.inner.includes("data-dp-rewards-calculator-normal")) throw Error("Rewards calculator normal preload identity");
  const inlined=transformManualCardStyles(html,readCss);
  const next=headOf(inlined.html);
  const styles=[...next.inner.matchAll(styleRe)];
  const matched=styles.filter(m=>count(m[3],oldSrc)>0);
  if(matched.length!==1||count(matched[0][3],oldSrc)!==1||
     count(next.inner,newSrc)!==1||sha(matched[0][3])!==matched[0][2]) {
    throw Error("Rewards calculator original Latin CSS identity");
  }
  const [tag,href,,css]=matched[0];
  const scope=css.replace(oldSrc,newSrc);
  const newTag='<style data-dp-manual-card-css="'+href+'" data-dp-css-sha256="'+sha(scope)+'">'+scope+"</style>";
  const converted=next.inner.replace(tag,newTag).replace(hint(siteHref),hint(fullHref))+marker;
  if(count(converted,newSrc)!==2||count(converted,hint(fullHref))!==1||count(converted,oldSrc)) {
    throw Error("Rewards calculator normal face coalescing mismatch");
  }
  const output=inlined.html.slice(0,next.start)+converted+inlined.html.slice(next.end);
  return {...inlined,html:output,htmlBytesAfter:Buffer.byteLength(output),fingerprint:sha(converted)};
}

export async function inlineRewardsCalculatorStyles(dist) {
  const target=path.join(await realpath(dist),"_astro");
  if(!(await lstat(target)).isDirectory()||await realpath(target)!==target) throw Error("Rewards calculator asset folder identity");
  const files=await readdir(target);
  const verify=async(pattern,digest)=>{
    const names=files.filter(file=>pattern.test("/_astro/"+file));
    if(names.length!==1) throw Error("Rewards calculator font asset identity");
    const location=path.join(target,names[0]);
    if(!(await lstat(location)).isFile()||await realpath(location)!==location||sha(await readFile(location))!==digest) {
      throw Error("Rewards calculator original Latin asset drift");
    }
    return "/_astro/"+names[0];
  };
  const [siteHref,fullHref]=await Promise.all([verify(site,siteSha),verify(full,fullSha)]);
  return inlineExactRouteStyles(dist,{
    routes:[route],label:"Rewards calculator",
    transform:(html,readCss)=>transformRewardsCalculatorStyles(html,readCss,{siteHref,fullHref}),
    isExpectedBody(body){
      const doc=[...nodes(parse(body))];
      const island=doc.filter(n=>n.tagName==="astro-island"&&/^\/_astro\/RewardsCalculator\.[\w-]+\.js$/.test(attr(n,"component-url")??""));
      const form=doc.filter(n=>n.tagName==="form"&&attr(n,"class")==="dp-calc-form");
      const methodology=doc.filter(n=>n.tagName==="section"&&attr(n,"id")==="methodology");
      return island.length===1&&form.length===1&&methodology.length===1;
    },
  });
}

if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../..");
  inlineRewardsCalculatorStyles(process.argv[2]??path.join(root,"dist"))
    .then(([row])=>console.log("[rewards-calculator-style-delivery] "+row.route+" "+row.inlinedCount+" exact deliveries"))
    .catch(error=>{console.error(error.message);process.exitCode=1;});
}
