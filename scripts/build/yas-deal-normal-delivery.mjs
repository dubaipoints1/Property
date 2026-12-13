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
const displayText = n => words(n).replace(/[\t\r\n\f]+/g," ").replace(/^ +| +$/g,"");
const termsId = "deal-terms-heading";
const liveHeading = "Offer at a glance";
const archivedHeading = "Archived offer";
const isCompactDeclaration = t => /^<style\b[^>]*\bdata-dp-yas-deal-normal=/.test(t);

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

function displayCorpus(html) {
  const texts = new Set();
  const terms = [], headings = [], titles = [];
  function visit(n,inherited) {
    if (hidden(n)) return;
    if (attr(n,"data-deal-terms") !== undefined) terms.push(n);
    if (attr(n,"id") === termsId) headings.push(n);
    if (n.tagName === "h1") titles.push(displayText(n));
    const own = (attr(n,"class") ?? "").split(/\s+/);
    const classes = new Set([...inherited,...own]);
    if (/^(?:h[1-6]|blockquote)$/.test(n.tagName ?? "") || own.includes("dp-footer-wordmark") ||
        n.tagName === "a" && classes.has("intel-trending") || own.includes("n") && classes.has("dp-guide-cards")) {
      const text = displayText(n);
      if (text) texts.add(text);
    }
    for (const child of n.childNodes ?? []) visit(child,classes);
  }
  visit(parse(html),new Set());
  return { texts: [...texts].sort(), terms, headings, titles };
}

function assertDisplayText(actual,expected) {
  if (actual.length !== expected.length || actual.some((line,i) => line !== expected[i])) {
    throw Error("Yas Deal normal display corpus drift");
  }
}

function exactDealHead(html,route) {
  const head = /<head\b[^>]*>([\s\S]*?)<\/head\s*>/i.exec(html);
  if (!head) throw Error("Yas Deal normal head missing");
  const tokens = [...head[1].matchAll(STYLE_IDENTITY_TOKEN)].map(([t]) => t);
  const canonical = tokens.filter(t => /^<link\b[^>]*\srel\s*=\s*(?:"canonical"|'canonical'|canonical(?=[\s>]))/i.test(t));
  if (canonical.length !== 1 || canonical[0] !== `<link rel="canonical" href="https://dubaipoints.ae${route}">`) {
    throw Error("Yas Deal normal canonical mismatch");
  }
  return { head, tokens };
}

// Expiry changes the verified terms heading and adds one exact H1 prefix.
// Validate the original words against the original live corpus. This does not establish
// shaping equivalence for the archived text, so keep the shared upright face.
export function useSharedNormalForArchivedDeal(html,face) {
  const { texts, terms, headings, titles } = displayCorpus(html);
  if (!texts.includes(archivedHeading)) return false;
  const [section] = terms;
  const [heading] = headings;
  if (!Object.hasOwn(policies,face.route) || terms.length !== 1 || headings.length !== 1 ||
      section.tagName !== "section" || attr(section,"aria-labelledby") !== termsId ||
      heading.tagName !== "h2" || heading.parentNode !== section || displayText(heading) !== archivedHeading ||
      !face.displayTexts.includes(liveHeading) || face.displayTexts.includes(archivedHeading)) {
    throw Error("Yas Deal normal archived terms identity mismatch");
  }
  const prefix = "Archived offer: ";
  if (titles.length !== 1 || !titles[0].startsWith(prefix)) {
    throw Error("Archived deal title mismatch");
  }
  const original = titles[0].slice(prefix.length);
  // These two compact manifests contain one campaign title and four shared
  // headings. A swap of the H1 and an H2 preserves the sorted text corpus.
  const sharedHeadings = new Set(["DubaiPoints", liveHeading, "Related explainers", "Where to go next"]);
  const campaignTitles = face.displayTexts.filter(line => !sharedHeadings.has(line));
  if (!original || campaignTitles.length !== 1 || original !== campaignTitles[0]) {
    throw Error("Archived deal title drift");
  }
  assertDisplayText(texts,face.displayTexts.map(line =>
    line === liveHeading ? archivedHeading : line === original ? prefix + line : line).sort());
  const { tokens } = exactDealHead(html,face.route);
  if (tokens.some(isCompactDeclaration)) throw Error("Yas Deal normal archive retained a compact declaration");
  return true;
}

export function withYasDealNormalFace(html,face) {
  assertDisplayText(displayCorpus(html).texts,face.displayTexts);
  const { head, tokens } = exactDealHead(html,face.route ?? YAS_DEAL_ROUTE);
  const existing=tokens.filter(isCompactDeclaration);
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
