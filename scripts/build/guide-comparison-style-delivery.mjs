// Preserve the exact compiled cascade and same-source italic on the seven
// measured guide routes. No guide text, hero markup, or shared CSS changes.
import { createHash } from "node:crypto";
import { lstat, readFile, realpath, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parse } from "parse5";
import { GUIDE_COMPARISON_ART_ROUTES } from "../../src/lib/guideComparisonArtwork.mjs";
import { transformManualCardStyles } from "./home-style-delivery.mjs";
import { inlineExactRouteStyles } from "./programme-style-delivery.mjs";

const file = "newsreader-latin-wght-italic-guide-comparisons.woff2";
const sourceSha = "48bc8861b9b2ca9300747cad4fd6a3b4ac3028d364df00bd1b72097baa75e509";
const marker = "data-dp-guide-comparison-italic";
const sha = data => createHash("sha256").update(data).digest("hex");
const rangeRe = /^U\+[A-F0-9]{4}(?:-[A-F0-9]{4})?(?:,U\+[A-F0-9]{4}(?:-[A-F0-9]{4})?)*$/;
const attr = (n,k) => n?.attrs?.find(a => a.name === k)?.value;
const hasClass = (n,label) => attr(n,"class")?.split(/\s+/).includes(label);
const contents = n => n.nodeName === "#text" ? n.value : (n.childNodes ?? []).map(contents).join("");
function* nodes(node) {
  yield node;
  for (const child of node.childNodes ?? []) yield* nodes(child);
}

export async function guideComparisonItalicFace() {
  const dir = new URL("../../src/assets/fonts/", import.meta.url);
  const proof = JSON.parse(await readFile(new URL("guide-comparison-italic.manifest.json",dir),"utf8"));
  const binary = await readFile(new URL(file,dir));
  const licence = await readFile(new URL("newsreader-OFL.txt",dir));
  const range = proof.invariants?.unicodeRange;
  if (proof.version !== 1 || proof.family !== "Newsreader Variable" || proof.style !== "italic"
      || proof.file !== file || proof.sourceSha256 !== sourceSha || proof.licence?.spdx !== "OFL-1.1"
      || proof.licence.sha256 !== sha(licence) || proof.shaping?.allEqual !== true
      || proof.invariants?.outlinesAndVariableAdvancesEqual !== true || !rangeRe.test(range)
      || proof.widthMetricCodepoint !== 0x30 || !proof.invariants.codepoints.includes(0x30)
      || Object.keys(proof.guides).join() !== GUIDE_COMPARISON_ART_ROUTES.join()
      || GUIDE_COMPARISON_ART_ROUTES.some(route => !proof.guides[route]?.deck?.length)
      || binary.length !== proof.bytes || binary.length >= 25_000 || sha(binary) !== proof.sha256
      || binary.subarray(0,4).toString() !== "wOF2") throw Error("Guide comparison font identity");
  const asset = file.replace(/\.woff2$/, "." + proof.sha256.slice(0,16) + ".woff2");
  return {asset,binary,decks:proof.guides,css:'<style ' + marker + '="@' + proof.sha256 + '">@font-face{font-family:"Newsreader Variable";font-style:italic;font-weight:200 800;font-display:swap;src:url("/_astro/' + asset + '") format("woff2-variations");unicode-range:' + range + '}</style>'};
}

export function transformGuideComparisonStyles(html, readCss, font) {
  const head = /<head\b[^>]*>([\s\S]*?)<\/head\s*>/i.exec(html);
  if (!head) throw Error("Guide comparison head not found");
  const present = [...head[1].matchAll(new RegExp('<style\\b[^>]*\\b' + marker + '\\b[^>]*>[\\s\\S]*?<\\/style>','gi'))];
  if (present.length > 1 || present.length && (present[0][0] !== font.css || !head[1].endsWith(font.css))) {
    throw Error("Guide comparison italic marker drift");
  }
  const result = transformManualCardStyles(html,readCss);
  if (!/src:url\(\/_astro\/newsreader-latin-wght-italic-site\.[A-Za-z0-9_-]+\.woff2\)/.test(result.html)) {
    throw Error("Guide comparison original italic fallback missing");
  }
  if (present.length) {
    if (result.html !== html) throw Error("Guide comparison delivery order drift");
    return result;
  }
  const compiled = /<head\b[^>]*>[\s\S]*?<\/head\s*>/i.exec(result.html);
  const insert = compiled.index + compiled[0].lastIndexOf("<");
  return { ...result, html: result.html.slice(0,insert) + font.css + result.html.slice(insert),
    cssBytes: result.cssBytes + Buffer.byteLength(font.css), inlinedCount: result.inlinedCount + 1,
    fingerprint: sha(result.fingerprint + "\0" + font.css) };
}

export async function inlineGuideComparisonStyles(dist) {
  const font = await guideComparisonItalicFace();
  const folder = path.join(await realpath(dist),"_astro");
  if (!(await lstat(folder)).isDirectory() || await realpath(folder) !== folder) throw Error("Guide comparison asset directory identity");
  const output = path.join(folder,font.asset);
  const verify = async () => {
    if (!(await lstat(output)).isFile() || await realpath(output) !== output || !(await readFile(output)).equals(font.binary)) {
      throw Error("Guide comparison italic asset drift");
    }
  };
  await verify().catch(error => { if (error.code !== "ENOENT") throw error; });
  const results = await inlineExactRouteStyles(dist, {
    routes: GUIDE_COMPARISON_ART_ROUTES,
    label: "Guide comparisons",
    transform: (html,readCss) => transformGuideComparisonStyles(html,readCss,font),
    isExpectedBody(body,route) {
      const doc = [...nodes(parse(body))];
      const shells = doc.filter(n => n.tagName === "article" && hasClass(n,"dp-reading-shell"));
      const decks = doc.filter(n => n.tagName === "p" && hasClass(n,"deck") && hasClass(n.parentNode?.parentNode,"dp-reading-head"));
      const tables = doc.filter(n => n.tagName === "table" && hasClass(n,"dp-card-comparison")
        && attr(n,"data-dp-guide-comparison-art") === "true");
      const script = doc.filter(n => n.tagName === "script" && attr(n,"type") === "module"
        && attr(n,"src") === "/scripts/guide-comparison-art.mjs");
      return shells.length === 1 && decks.length === 1 && contents(decks[0]).trim().replace(/\s+/g," ") === font.decks[route]?.deck
        && tables.length === 2 && script.length === 1;
    },
  });
  await writeFile(output,font.binary,{flag:"wx"}).catch(async error => {
    if (error.code !== "EEXIST") throw error;
    await verify();
  });
  return results;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  inlineGuideComparisonStyles(process.argv[2] ?? path.join(root,"dist"))
    .then(rows => rows.forEach(row => console.log("[guide-comparison-style-delivery] " + row.route + " " + row.inlinedCount + " exact styles")))
    .catch(error => { console.error(error.message); process.exitCode = 1; });
}
