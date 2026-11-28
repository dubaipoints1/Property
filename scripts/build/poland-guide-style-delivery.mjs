// One audited guide only. Keep the exact CSS cascade, both existing normal
// preloads and the original region fallback; nothing changes in the body.
import { createHash } from "node:crypto";
import { lstat, readFile, realpath, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parse } from "parse5";
import { transformManualCardStyles } from "./home-style-delivery.mjs";
import { inlineExactRouteStyles } from "./programme-style-delivery.mjs";

export const POLAND_GUIDE = "/guides/air-arabia-poland-choose-your-airport/";
const title = "Flying from Sharjah to Poland in December? Pick your airport first";
const deck = "Air Arabia lists December starts for Gdańsk and Katowice. Check which airport fits your trip, then compare your flight, baggage and onward travel.";
const marker = "data-dp-poland-guide-regions";
const pins = [
  ["newsreader", "Newsreader Variable", "italic", "200 800", "newsreader-latin-wght-italic-site", "b4d40d3f23b47f050244fd47ab4c3de4fcafb0fbbded129268b0b6340afa991f"],
  ["newsreader", "Newsreader Variable", "italic", "200 800", "newsreader-latin-ext-wght-italic", "d8c263970d52e0b94b3d5d4250d5962fe39f8f3b6fa9ad13b406d73ff3f4b036"],
  ["geist", "Geist Variable", "normal", "100 900", "geist-latin-ext-wght-normal", "824f485b5d26e2f2da3c2b236132ece1bc8e4e43373452950bb0e40548b4313f"],
];
const pl = [..."ęłń"].map(c => c.codePointAt(0));
const sha = value => createHash("sha256").update(value).digest("hex");
const attr = (node,key) => node?.attrs?.find(a=>a.name === key)?.value;
const hasClass = (node,name) => attr(node,"class")?.split(/\s+/).includes(name);
const text = node => node.nodeName === "#text" ? node.value : (node.childNodes ?? []).map(text).join("");
function* nodes(node) { yield node; for (const n of node.childNodes ?? []) yield* nodes(n); }
function ranges(range) {
  if (typeof range !== "string" || !/^U\+[A-F0-9]{1,6}(?:-[A-F0-9]{1,6})?(?:,U\+[A-F0-9]{1,6}(?:-[A-F0-9]{1,6})?)*$/.test(range)) {
    throw Error("Poland guide has invalid face-region ranges");
  }
  const intervals = range.split(",").map(r => r.slice(2).split("-").map(t => Number.parseInt(t,16)));
  if (intervals.some(([a,b=a]) => a>b || b>0x10ffff)) throw Error("Poland guide has invalid face-region codepoints");
  return c => intervals.some(([a,b=a]) => c>=a && c<=b);
}
function codepointRanges(points) {
  const intervals = [];
  for (const point of points) {
    const last = intervals.at(-1);
    if (last && point === last[1]+1) last[1] = point;
    else intervals.push([point,point]);
  }
  const code = n => n.toString(16).toUpperCase().padStart(4,"0");
  return intervals.map(([a,b])=>"U+"+code(a)+(a===b ? "" : "-"+code(b))).join(",");
}

export async function polandGuideFaceBundle() {
  const pathToFont = value => new URL("../../src/assets/fonts/" + value, import.meta.url);
  const raw = await readFile(pathToFont("poland-guide-regions.manifest.json"));
  const proof = JSON.parse(raw);
  if (proof.version !== 1 || proof.route !== POLAND_GUIDE || proof.faces?.length !== pins.length
      || proof.polishCodepoints?.join() !== pl.join()) throw Error("Poland guide font proof identity drift");
  let total = 0;
  const bundle = [];
  for (const [i,[vendor,family,style,weight,prefix,hash]] of pins.entries()) {
    const found = proof.faces[i], name = prefix.replace(/-site$/,"") + "-poland-guide.woff2";
    const covered = ranges(found.unicodeRange), prior = ranges(found.sourceRange);
    const points = found.invariants?.codepoints;
    if (found.vendor !== vendor || found.family !== family || found.style !== style || found.weight !== weight
        || found.sourcePrefix !== prefix || found.sourceSha256 !== hash
        || !new RegExp(`^/_astro/${prefix}\\.[A-Za-z0-9_-]+\\.woff2$`).test(found.sourceHref)
        || found.file !== name || found.licence?.spdx !== "OFL-1.1" || found.licence?.file !== vendor+"-OFL.txt"
        || sha(await readFile(pathToFont(vendor+"-OFL.txt"))) !== found.licence.sha256
        || found.shaping?.allEqual !== true || found.invariants?.outlinesAndVariableAdvancesEqual !== true
        || !points || codepointRanges(points.filter(prior)) !== found.unicodeRange
        || !pl.every(c => i ? covered(c) : !covered(c))
        || (i>0 && found.polishShapingCases < 8)) throw Error(`Poland guide region proof drift: ${prefix}`);
    const binary = await readFile(pathToFont(name));
    if (sha(binary) !== found.sha256 || binary.length !== found.bytes || binary.subarray(0,4).toString() !== "wOF2") {
      throw Error(`Poland guide regional WOFF2 drift: ${prefix}`);
    }
    total += binary.length;
    const asset = name.replace(/\.woff2$/, "."+found.sha256.slice(0,16)+".woff2");
    const rule = `@font-face{font-family:"${family}";font-style:${style};font-display:swap;font-weight:${weight};src:url("/_astro/${asset}") format("woff2-variations");unicode-range:${found.unicodeRange}}`;
    bundle.push({...found,asset,binary,rule});
  }
  if (total >= 43_000 || bundle.reduce((bytes,f)=>bytes+f.sourceBytes,0)-total < 64_000) {
    throw Error("Poland guide regional WOFF2s exceed the reviewed margin");
  }
  const css = `<style ${marker}="${sha(raw)}">${bundle.map(f=>f.rule).join("")}</style>`;
  return {bundle,css};
}

export function transformPolandGuideStyles(html, readCss, {bundle,css}) {
  const initial = /<head\b[^>]*>([\s\S]*?)<\/head>/i.exec(html);
  if (!initial) throw Error("Poland guide missing head");
  const present = [...initial[1].matchAll(new RegExp(`<style\\b[^>]*\\b${marker}\\b[^>]*>[\\s\\S]*?<\\/style>`, "g"))];
  if (present.length && (present.length !== 1 || present[0][0] !== css || !initial[1].endsWith(css))) {
    throw Error("Poland guide scoped rules drift");
  }
  const r = transformManualCardStyles(html,readCss);
  const head = /<head\b[^>]*>([\s\S]*?)<\/head>/i.exec(r.html);
  const styles = [...head[1].matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map(m=>m[1]).join("\n");
  for (const {family,style,weight,sourceHref,sourceRange} of bundle) {
    const matches = [...styles.matchAll(/@font-face\{([^{}]+)\}/g)].filter(m=>m[1].includes(`src:url(${sourceHref})`));
    if (!matches.length || !matches.every(m=>m[1].includes(`font-family:${family};`)
      && m[1].includes(`font-style:${style};`) && m[1].includes(`font-weight:${weight};`)
      && m[1].includes(`unicode-range:${sourceRange}`))) throw Error("Poland guide original region fell out of the compiled cascade");
  }
  if (present.length) {
    if (html !== r.html) throw Error("Poland guide stable delivery order changed");
    return r;
  }
  const at = head.index + head[0].lastIndexOf("</head>");
  const updated = r.html.slice(0,at)+css+r.html.slice(at);
  return {...r,html:updated,htmlBytesAfter:Buffer.byteLength(updated),inlinedCount:r.inlinedCount+1,
    cssBytes:r.cssBytes+Buffer.byteLength(css),fingerprint:sha(r.fingerprint+"\0"+css)};
}

export async function inlinePolandGuideStyles(dir) {
  const fonts = await polandGuideFaceBundle();
  const root = await realpath(dir), assetDir = path.join(root,"_astro");
  if (!(await lstat(assetDir)).isDirectory() || await realpath(assetDir) !== assetDir) throw Error("Poland guide font output directory drift");
  const check = async (file,hash) => {
    if (!(await lstat(file)).isFile() || await realpath(file) !== file || sha(await readFile(file)) !== hash) {
      throw Error("Poland guide compiled asset identity drift: "+path.basename(file));
    }
  };
  for (const item of fonts.bundle) {
    await check(path.join(root,item.sourceHref.slice(1)),item.sourceSha256);
    await check(path.join(assetDir,item.asset),item.sha256).catch(e=>{if(e.code!=="ENOENT") throw e;});
  }
  const rows = await inlineExactRouteStyles(dir,{routes:[POLAND_GUIDE],label:"Poland guide",
    transform:(html,readCss)=>transformPolandGuideStyles(html,readCss,fonts),
    isExpectedBody(body) {
      const doc = [...nodes(parse(body))];
      const shell = doc.filter(n=>n.tagName === "article" && hasClass(n,"dp-reading-shell"));
      const headlines = doc.filter(n=>n.tagName === "h1");
      const decks = doc.filter(n=>n.tagName === "p" && hasClass(n,"deck") && hasClass(n.parentNode?.parentNode,"dp-reading-head"));
      return shell.length===1 && headlines.length===1 && text(headlines[0])===title
        && decks.length===1 && text(decks[0])===deck && ["Gdańsk", "Wałęsa", "Kraków"].every(t=>text(shell[0]).includes(t));
    },
  });
  for (const {asset,binary,sha256} of fonts.bundle) {
    const file = path.join(assetDir,asset);
    await writeFile(file,binary,{flag:"wx"}).catch(async e=>{if(e.code!=="EEXIST") throw e;await check(file,sha256);});
  }
  return rows;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../..");
  inlinePolandGuideStyles(process.argv[2] ?? path.join(root,"dist"))
    .then(rows=>rows.forEach(r=>console.log(`[poland-guide-style-delivery] ${r.route} ${r.inlinedCount} exact styles`)))
    .catch(e=>{console.error(e.message);process.exitCode=1;});
}
