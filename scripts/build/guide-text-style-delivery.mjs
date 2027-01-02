// Exact measured text-led guides. Body, scripts, original CSS and imagery
// stay unchanged; the other seven comparison guides keep their own face.
import { createHash } from "node:crypto";
import { lstat, readFile, realpath, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parse } from "parse5";
import { GUIDE_COMPARISON_ART_ROUTES } from "../../src/lib/guideComparisonArtwork.mjs";
import routes from "./guide-text-speed-routes.json" with { type: "json" };
import { transformGuideComparisonStyles } from "./guide-comparison-style-delivery.mjs";
import { inlineExactRouteStyles } from "./programme-style-delivery.mjs";
import { transformTextGuideStyles } from "./home-style-delivery.mjs";
import { delegatedContent } from "../newsroom/delegated-content.mjs";

const file = "newsreader-latin-wght-italic-text-guides.woff2";
const sourceSha = "48bc8861b9b2ca9300747cad4fd6a3b4ac3028d364df00bd1b72097baa75e509";
const sha = data => createHash("sha256").update(data).digest("hex");
const rangeRe = /^U\+[A-F0-9]{4}(?:-[A-F0-9]{4})?(?:,U\+[A-F0-9]{4}(?:-[A-F0-9]{4})?)*$/;
const attr = (n,k) => n?.attrs?.find(a => a.name === k)?.value;
const cls = (n,label) => attr(n,"class")?.split(/\s+/).includes(label);
const contents = n => n.nodeName === "#text" ? n.value : (n.childNodes ?? []).map(contents).join("");
function* nodes(node) {
  yield node;
  for(const c of node.childNodes ?? []) yield* nodes(c);
}

export async function textGuideItalicFace() {
  const dir = new URL("../../src/assets/fonts/",import.meta.url);
  const proof = JSON.parse(await readFile(new URL("text-guides-italic.manifest.json",dir),"utf8"));
  const binary = await readFile(new URL(file,dir));
  const licence = await readFile(new URL("newsreader-OFL.txt",dir));
  const range = proof.invariants?.unicodeRange;
  if (routes.length !== 28 || new Set(routes).size !== 28 || routes.some(r =>
      !/^\/guides\/[a-z0-9-]+\/$/.test(r) || GUIDE_COMPARISON_ART_ROUTES.includes(r) || r.includes("first-credit-card"))
      || proof.version !== 1 || proof.family !== "Newsreader Variable" || proof.style !== "italic"
      || proof.file !== file || proof.sourceSha256 !== sourceSha || proof.licence?.spdx !== "OFL-1.1"
      || proof.licence.sha256 !== sha(licence) || proof.shaping?.allEqual !== true
      || proof.invariants?.outlinesAndVariableAdvancesEqual !== true || !rangeRe.test(range)
      || proof.widthMetricCodepoint !== 0x30 || !proof.invariants.codepoints.includes(0x30)
      || Object.keys(proof.guides).join() !== routes.join() || routes.some(r => !proof.guides[r]?.deck?.length)
      || binary.length !== proof.bytes || binary.length >= 29_000 || sha(binary) !== proof.sha256
      || binary.subarray(0,4).toString() !== "wOF2") throw Error("Text-guide scope, source or font identity mismatch");
  const asset = file.replace(/\.woff2$/, "."+proof.sha256.slice(0,16)+".woff2");
  // Same head-only format as the comparison-guide runner. The paths and
  // identity proof differ; neither route set sees the other WOFF2.
  const css = '<style data-dp-guide-comparison-italic="@'+proof.sha256+'">@font-face{font-family:"Newsreader Variable";font-style:italic;font-weight:200 800;font-display:swap;src:url("/_astro/'+asset+'") format("woff2-variations");unicode-range:'+range+'}</style>';
  return {asset,binary,decks:proof.guides,css};
}

export async function inlineTextGuideStyles(dist) {
  const font = await textGuideItalicFace();
  const folder = path.join(await realpath(dist),"_astro");
  if (!(await lstat(folder)).isDirectory() || await realpath(folder) !== folder) throw Error("Text-guide asset directory identity");
  const output = path.join(folder,font.asset);
  const verify = async () => {
    if (!(await lstat(output)).isFile() || await realpath(output) !== output || !(await readFile(output)).equals(font.binary)) {
      throw Error("Text-guide italic asset drift");
    }
  };
  await verify().catch(error => { if (error.code !== "ENOENT") throw error; });
  const results = await inlineExactRouteStyles(dist,{
    routes, label:"Text guides",
    transform:(html,readCss)=>transformGuideComparisonStyles(html,readCss,font),
    isExpectedBody(body,route) {
      const doc = [...nodes(parse(body))];
      const shell = doc.filter(n => n.tagName === "article" && cls(n,"dp-reading-shell"));
      const deck = doc.filter(n => n.tagName === "p" && cls(n,"deck") && cls(n.parentNode?.parentNode,"dp-reading-head"));
      return shell.length === 1 && deck.length === 1
        && !doc.some(n => attr(n,"data-dp-guide-comparison-art") !== undefined || attr(n,"src") === "/scripts/guide-comparison-art.mjs")
        && contents(deck[0]).trim().replace(/\s+/g," ") === font.decks[route]?.deck;
    },
  });
  await writeFile(output,font.binary,{flag:"wx"}).catch(async error => {
    if (error.code !== "EEXIST") throw error;
    await verify();
  });
  return results;
}

// These measured guides are outside the typography subset. Remove the
// stylesheet round trips without changing their deck fonts.
export const POINTS_GUIDES = [
  "/guides/ihg-dubai-bonus-points-package-elite-status/",
  "/guides/emirates-nbd-plus-points-replace-transfer-cancel/",
  "/guides/emirates-skywards-book-classic-reward-for-someone-else/",
  "/guides/conference-hotel-points-master-bill-ihg-marriott-uae/",
  "/guides/british-airways-avios-subscription-or-one-off-purchase-uae/",
  "/guides/emirates-islamic-amazon-shop-with-points-uae/",
  "/guides/emirates-hold-my-fare-skywards-miles-uae/",
  ...delegatedContent().guides,
];
export function inlinePointsGuideStyles(dist) {
  return inlineExactRouteStyles(dist, {
    routes: POINTS_GUIDES, label: "Points guides", transform: transformTextGuideStyles,
    isExpectedBody(body) {
      const doc = [...nodes(parse(body))];
      const articles = doc.filter(n => n.tagName === "article" && cls(n, "dp-reading-shell"));
      return articles.length === 1 && !doc.some(n => attr(n, "data-dp-guide-comparison-art") !== undefined);
    },
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../..");
  const dist = process.argv[2] ?? path.join(root,"dist");
  inlineTextGuideStyles(dist)
    .then(async rows => rows.concat(await inlinePointsGuideStyles(dist)))
    .then(rows => rows.forEach(r => console.log("[guide-text-style-delivery] "+r.route+" "+r.inlinedCount+" exact styles")))
    .catch(error=>{ console.error(error.message);process.exitCode=1; });
}
