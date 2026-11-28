// Deliver the original cascade and a proven same-family normal face on the
// exact rewards calculator route. No shared stylesheet or tracking changes.
import { createHash } from "node:crypto";
import { lstat, readFile, realpath, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parse } from "parse5";
import { transformManualCardStyles } from "./home-style-delivery.mjs";
import { inlineExactRouteStyles } from "./programme-style-delivery.mjs";

const route = "/calculator/";
const file = "newsreader-latin-wght-normal-rewards-calculator.woff2";
const faceMarker = "data-dp-rewards-calculator-normal";
const sourceSha = "62981321d9a3cc7a61a73792729043703fd6112da86e8ec848bb57f088578757";
const sha = value => createHash("sha256").update(value).digest("hex");
const rangeRe = /^U\+[A-F0-9]{4}(?:-[A-F0-9]{4})?(?:,U\+[A-F0-9]{4}(?:-[A-F0-9]{4})?)*$/;
const siteFontRe = /\/_astro\/newsreader-latin-wght-normal-site\.[A-Za-z0-9_-]+\.woff2/;
const fullFontRe = /src:url\(\/_astro\/newsreader-latin-wght-normal\.[A-Za-z0-9_-]+\.woff2\)/;
const normalHintRe = /<link rel="preload" href="(\/_astro\/newsreader-latin-wght-normal-(?:site|rewards-calculator)\.[A-Za-z0-9_-]+\.woff2)" as="font" type="font\/woff2" crossorigin>/g;
const escape = value => value.replace(/[.*+?^()|[\]\\]/g, "\\$&");
const hint = href => '<link rel="preload" href="' + href + '" as="font" type="font/woff2" crossorigin>';
const attr = (node, k) => node.attrs?.find(a => a.name === k)?.value;
function* nodes(node) {
  yield node;
  if (["script", "style", "template", "noscript"].includes(node.tagName)) return;
  for (const child of node.childNodes ?? []) yield* nodes(child);
}

export async function rewardsCalculatorFace() {
  const assets = new URL("../../src/assets/fonts/", import.meta.url);
  const binary = await readFile(new URL(file, assets));
  const proof = JSON.parse(await readFile(new URL("rewards-calculator-normal.manifest.json", assets), "utf8"));
  const range = proof.invariants?.unicodeRange;
  if (proof.version !== 1 || proof.route !== route || proof.file !== file || proof.family !== "Newsreader Variable"
      || proof.style !== "normal" || proof.sourceSha256 !== sourceSha || proof.licence?.spdx !== "OFL-1.1"
      || proof.invariants?.outlinesAndVariableAdvancesEqual !== true || proof.shaping?.allEqual !== true
      || !rangeRe.test(range) || proof.widthMetricCodepoint !== 0x0030 || !proof.invariants.codepoints.includes(0x0030)
      || binary.length !== proof.bytes || binary.length >= 37_000
      || binary.subarray(0,4).toString() !== "wOF2" || sha(binary) !== proof.sha256) {
    throw Error("Rewards calculator normal face identity mismatch");
  }
  const licence = await readFile(new URL("newsreader-OFL.txt", assets));
  if (sha(licence) !== proof.licence.sha256) throw Error("Rewards calculator normal face licence mismatch");
  const name = file.replace(/\.woff2$/, "." + proof.sha256.slice(0,16) + ".woff2");
  const href = "/_astro/" + name;
  return { name, href, binary,
    exact: '<style ' + faceMarker + '="@' + proof.sha256 + '">@font-face{font-family:"Newsreader Variable";font-style:normal;font-weight:200 800;font-display:swap;src:url("' + href + '") format("woff2-variations");unicode-range:' + range + '}</style>',
  };
}

export function transformRewardsCalculatorStyles(html, readCss, face) {
  const getHead = document => {
    const h = /<head\b[^>]*>([\s\S]*?)<\/head\s*>/i.exec(document);
    if (!h) throw Error("Rewards calculator head missing");
    return { html: h[1], close: h.index + h[0].lastIndexOf("<") };
  };
  const head = getHead(html);
  const existing = [...head.html.matchAll(new RegExp('<style\\b[^>]*\\b' + faceMarker + '\\b[^>]*>[\\s\\S]*?<\\/style>', 'gi'))];
  const earlier = [...head.html.matchAll(normalHintRe)];
  if (earlier.length !== 1) throw Error("Rewards calculator requires exactly one known normal preload");
  if (existing.length > 1 || existing.length === 1 && (existing[0][0] !== face.exact || !head.html.endsWith(face.exact) || earlier[0][1] !== face.href)) {
    throw Error("Rewards calculator rewritten font is not the pinned face");
  }
  let input = html;
  if (existing.length === 1) {
    const original = siteFontRe.exec(head.html)?.[0];
    if (!original) throw Error("Rewards calculator normal fallback missing");
    input = input.slice(0, head.close - face.exact.length) + input.slice(head.close);
    input = input.replace(hint(face.href), hint(original));
  } else if (!siteFontRe.test(earlier[0][1])) {
    throw Error("Rewards calculator original font preload identity mismatch");
  }
  const result = transformManualCardStyles(input, readCss);
  const compiled = getHead(result.html);
  const matches = [...compiled.html.matchAll(normalHintRe)];
  const originalHref = matches[0]?.[1];
  if (matches.length !== 1 || !siteFontRe.test(originalHref ?? "")
      || !new RegExp("src:url\\(" + escape(originalHref) + "\\)").test(compiled.html)
      || !fullFontRe.test(compiled.html)) {
    throw Error("Rewards calculator original normal fallback faces must remain");
  }
  const candidate = result.html.slice(0, compiled.close).replace(hint(originalHref), hint(face.href))
    + face.exact + result.html.slice(compiled.close);
  if (existing.length === 1 && candidate !== html) throw Error("Rewards calculator style delivery no longer idempotent");
  return { ...result, html: candidate, inlinedCount: result.inlinedCount + Number(existing.length === 0),
    cssBytes: result.cssBytes + Buffer.byteLength(face.exact), fingerprint: sha(result.fingerprint + "\0" + face.exact) };
}

export async function inlineRewardsCalculatorStyles(dist) {
  const face = await rewardsCalculatorFace();
  const target = path.join(await realpath(dist), "_astro");
  if (!(await lstat(target)).isDirectory() || await realpath(target) !== target) throw Error("Rewards calculator asset folder identity");
  const destination = path.join(target,face.name);
  const verify = async () => {
    if (!(await lstat(destination)).isFile() || await realpath(destination) !== destination
        || !(await readFile(destination)).equals(face.binary)) throw Error("Rewards calculator font asset drift");
  };
  await verify().catch(error => { if (error.code !== "ENOENT") throw error; });
  const rows = await inlineExactRouteStyles(dist, {
    routes: [route],
    label: "Rewards calculator",
    transform: (html, readCss) => transformRewardsCalculatorStyles(html, readCss, face),
    isExpectedBody(body) {
      const doc = [...nodes(parse(body))];
      const island = doc.filter(n => n.tagName === "astro-island"
        && /^\/_astro\/RewardsCalculator\.[\w-]+\.js$/.test(attr(n,"component-url") ?? ""));
      const form = doc.filter(n => n.tagName === "form" && attr(n,"class") === "dp-calc-form");
      const methodology = doc.filter(n => n.tagName === "section" && attr(n,"id") === "methodology");
      return island.length === 1 && form.length === 1 && methodology.length === 1;
    },
  });
  await writeFile(destination,face.binary,{flag:"wx"}).catch(async error => {
    if (error.code !== "EEXIST") throw error;
    await verify();
  });
  return rows;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  inlineRewardsCalculatorStyles(process.argv[2] ?? path.join(root,"dist"))
    .then(([row]) => console.log("[rewards-calculator-style-delivery] " + row.route + " " + row.inlinedCount + " exact deliveries"))
    .catch(error => { console.error(error.message); process.exitCode = 1; });
}
