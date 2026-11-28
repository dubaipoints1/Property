import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { parse } from "parse5";
import { STYLE_IDENTITY_TOKEN } from "./programme-style-delivery.mjs";

export const YAS_DEAL_ROUTE = "/deals/enbd-yas-island-parks-30pct/";
export const MANN_DEAL_ROUTE = "/deals/dib-mann-marzi-15pct/";
const policies = {
  [YAS_DEAL_ROUTE]: ["newsreader-latin-wght-normal-yas-deal.woff2", "yas-deal-normal.manifest.json"],
  [MANN_DEAL_ROUTE]: ["newsreader-latin-wght-normal-mann-deal.woff2", "mann-deal-normal.manifest.json"],
};
const assets = new URL("../../src/assets/fonts/",import.meta.url);
const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const attr = (n,key) => n.attrs?.find(a => a.name === key)?.value;
const hidden = n => /^(?:script|style|template|noscript)$/.test(n.tagName ?? "") || attr(n,"hidden") !== undefined;
const words = n => hidden(n) ? "" : n.nodeName === "#text" ? n.value : (n.childNodes ?? []).map(words).join("");

export async function yasDealNormalFace(route = YAS_DEAL_ROUTE) {
  if (!Object.hasOwn(policies, route)) throw Error("Unsupported compact Deal normal route");
  const [file, manifestName] = policies[route];
  const [binary,raw,shared] = await Promise.all([readFile(new URL(file,assets)),
    readFile(new URL(manifestName,assets),"utf8"),
    readFile(new URL("font-subsets.manifest.json",assets),"utf8")]);
  const m = JSON.parse(raw);
  const source = JSON.parse(shared).faces.find(f => f.family === "Newsreader Variable" && f.style === "normal");
  const range = m.invariants.unicodeRange;
  if (m.version !== 1 || m.route !== route || m.file !== file ||
      m.family !== "Newsreader Variable" || m.style !== "normal" || m.sourceSha256 !== source?.sourceSha256 ||
      m.licence.spdx !== "OFL-1.1" || m.shaping.allEqual !== true || m.invariants.outlinesAndVariableAdvancesEqual !== true ||
      !m.invariants.codepoints.includes(0x0030) || !m.invariants.codepoints.includes(0x2014) ||
      binary.length !== m.bytes || binary.length >= 32_000 || binary.subarray(0,4).toString() !== "wOF2" ||
      digest(binary) !== m.sha256 ||
      !/^U\+[A-F0-9]{4}(?:-[A-F0-9]{4})?(?:,U\+[A-F0-9]{4}(?:-[A-F0-9]{4})?)*$/.test(range)) {
    throw Error("Exact Yas Deal normal font proof or asset mismatch");
  }
  const asset = file.replace(/\.woff2$/, `.${m.sha256.slice(0,16)}.woff2`);
  const declaration = `<style data-dp-yas-deal-normal="${m.sha256}">@font-face{font-family:"Newsreader Variable";font-style:normal;font-weight:200 800;font-display:swap;src:url("/_astro/${asset}") format("woff2-variations");unicode-range:${range}}</style>`;
  return { route,asset,binary,declaration,displayTexts:m.displayTexts };
}

function assertDisplayText(html,expected) {
  const texts = new Set();
  function visit(n,inherited) {
    if (hidden(n)) return;
    const own = (attr(n,"class") ?? "").split(/\s+/);
    const classes = new Set([...inherited,...own]);
    if (/^(?:h[1-6]|blockquote)$/.test(n.tagName ?? "") || own.includes("dp-footer-wordmark") ||
        n.tagName === "a" && classes.has("intel-trending") || own.includes("n") && classes.has("dp-guide-cards")) {
      const text = words(n).replace(/[\t\r\n\f]+/g," ").replace(/^ +| +$/g,"");
      if (text) texts.add(text);
    }
    for (const child of n.childNodes ?? []) visit(child,classes);
  }
  visit(parse(html),new Set());
  const actual = [...texts].sort();
  if (actual.length !== expected.length || actual.some((line,i) => line !== expected[i])) {
    throw Error("Yas Deal normal display corpus drift");
  }
}

export function withYasDealNormalFace(html,face) {
  assertDisplayText(html,face.displayTexts);
  const head = /<head\b[^>]*>([\s\S]*?)<\/head\s*>/i.exec(html);
  if (!head) throw Error("Yas Deal normal head missing");
  const tokens = [...head[1].matchAll(STYLE_IDENTITY_TOKEN)].map(([t]) => t);
  if (tokens.filter(t => t === `<link rel="canonical" href="https://dubaipoints.ae${face.route ?? YAS_DEAL_ROUTE}">`).length !== 1) {
    throw Error("Yas Deal normal canonical mismatch");
  }
  const existing=tokens.filter(t => /^<style\b[^>]*\bdata-dp-yas-deal-normal=/.test(t));
  const italic=tokens.find(t => /^<style\b[^>]*\bdata-dp-deals-trust-italic=/.test(t));
  if (existing.length > 1 || existing.length === 1 &&
    (existing[0] !== face.declaration || !head[1].endsWith(face.declaration + (italic ?? "")))) {
    throw Error("Yas Deal normal declaration identity or order mismatch");
  }
  if (existing.length) return html;
  if (italic) throw Error("Yas Deal normal pass saw stale inlined CSS");
  const at = head.index + head[0].lastIndexOf("<");
  return html.slice(0,at) + face.declaration + html.slice(at);
}
