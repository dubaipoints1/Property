import path from "node:path";
import { fileURLToPath,pathToFileURL } from "node:url";
import { parseFragment } from "parse5";
import { inlineExactRouteStyles } from "./programme-style-delivery.mjs";
import { transformGuideMediaStyles, transformManualCardStyles } from "./home-style-delivery.mjs";

// These are the six remaining measured, non-editorial, text-first misses.
export const smallShellHeadings=Object.freeze({
  "/partnership/":"Where the money does and doesn't come from.",
  "/press/":"For journalists, editors and producers.",
  "/search/":"What are you looking for?",
  "/team/":"Who writes DubaiPoints — and how to reach us.",
  "/tip/":"Tell us what we missed.",
  "/valuations/methodology/":"What our points and miles values mean",
});
function* nodes(n){yield n;for(const child of n.childNodes??[])yield* nodes(child);}
const text=n=>n.nodeName==="#text"?n.value:(n.childNodes??[]).map(text).join("");
export function isMeasuredShell(body,route){
  if(!Object.hasOwn(smallShellHeadings,route))return false;
  const doc=[...nodes(parseFragment(body))],heads=doc.filter(x=>x.tagName==="h1");
  const cls=heads[0]?.parentNode?.attrs?.find(a=>a.name==="class")?.value.split(/\s+/);
  return heads.length===1&&heads[0].parentNode?.tagName==="header"&&
    cls?.includes(route==="/search/"?"dp-utility-head":"dp-trust-head")&&
    text(heads[0]).replace(/\s+/g," ").trim()===smallShellHeadings[route];
}
// The Guides index missed 95 on two hosted builds. Inline its existing
// styles in cascade order without changing the feature image or guide pages.
export function isGuidesIndex(body,route){
  if(route!=="/guides/")return false;
  const doc=[...nodes(parseFragment(body))],heads=doc.filter(x=>x.tagName==="h1");
  const parent=heads[0]?.parentNode;
  return heads.length===1&&text(heads[0]).trim()==="UAE points and banking guides"&&
    parent?.attrs?.some(a=>a.name==="class"&&a.value.split(/\s+/).includes("intel-pagehead-inner"))&&
    doc.some(x=>x.tagName==="section"&&x.attrs.some(a=>a.name==="data-guide-topic"));
}
export async function inlineSmallShellStyles(dist){
  const shells=await inlineExactRouteStyles(dist,{routes:Object.keys(smallShellHeadings),label:"Small-site shell",
    transform:transformManualCardStyles,isExpectedBody:isMeasuredShell});
  const guides=await inlineExactRouteStyles(dist,{routes:["/guides/"],label:"Guides index",
    transform:transformGuideMediaStyles,isExpectedBody:isGuidesIndex});
  return [...shells,...guides];
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../..");
  inlineSmallShellStyles(process.argv[2]??path.join(root,"dist"))
    .then(rows=>console.log(`[small-site-shell] ${rows.length} exact pages`))
    .catch(error=>{console.error(error.message);process.exitCode=1;});
}
