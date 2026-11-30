// Exact only, for measured Deal/Trust misses. No copy, media or script transform.
import { createHash } from "node:crypto";
import { lstat, readFile, realpath, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseFragment } from "parse5";
import { inlineExactRouteStyles, STYLE_IDENTITY_TOKEN } from "./programme-style-delivery.mjs";
import { transformDealsTrustStyles } from "./home-style-delivery.mjs";
import { MANN_DEAL_ROUTE, useSharedNormalForArchivedDeal, withYasDealNormalFace, YAS_DEAL_ROUTE, yasDealNormalFace } from "./yas-deal-normal-delivery.mjs";
import routes from "./deals-trust-speed-routes.json" with { type: "json" };

const sourceSha = "48bc8861b9b2ca9300747cad4fd6a3b4ac3028d364df00bd1b72097baa75e509";
const name = "newsreader-latin-wght-italic-deals-trust.woff2";
const assets = new URL("../../src/assets/fonts/", import.meta.url);
const digest = value => createHash("sha256").update(value).digest("hex");
const isDeal = route => /^\/deals\/[a-z0-9]+(?:-[a-z0-9]+)*\/$/.test(route);
const isTrust = route => ["/about/", "/corrections/"].includes(route);
const attr = (node, name) => node.attrs?.find(a => a.name === name)?.value;
const cls = (node, token) => attr(node, "class")?.split(/\s+/).includes(token);
function* nodes(node) {
  yield node;
  for (const child of node.childNodes ?? []) yield* nodes(child);
}

export async function dealsTrustFace(plan = routes) {
  if (!Array.isArray(plan) || !plan.length || plan.length !== new Set(plan).size ||
      plan.some(r => typeof r !== "string" || !isDeal(r) && !isTrust(r))) throw Error("Invalid Deal/Trust route scope");
  const [binary, raw] = await Promise.all([readFile(new URL(name, assets)),
    readFile(new URL("deals-trust-italic.manifest.json", assets), "utf8")]);
  const m = JSON.parse(raw);
  const range = m.invariants.unicodeRange;
  if (m.version !== 1 || m.file !== name || m.family !== "Newsreader Variable" || m.style !== "italic" ||
      m.sourceSha256 !== sourceSha || m.licence.spdx !== "OFL-1.1" || m.shaping.allEqual !== true ||
      m.invariants.outlinesAndVariableAdvancesEqual !== true || m.widthMetricCodepoint !== 0x0030 ||
      !m.invariants.codepoints.includes(0x0030) || binary.length >= 25_000 || binary.length !== m.bytes ||
      binary.subarray(0, 4).toString() !== "wOF2" || digest(binary) !== m.sha256 ||
      !/^U\+[A-F0-9]{4}(?:-[A-F0-9]{4})?(?:,U\+[A-F0-9]{4}(?:-[A-F0-9]{4})?)*$/.test(range) ||
      plan.some(route => !m.routes[route]?.deck || !m.proofTexts.includes(m.routes[route].deck))) {
    throw Error("Exact Deal/Trust font proof, asset or route mismatch");
  }
  const asset = name.replace(/\.woff2$/, `.${m.sha256.slice(0, 16)}.woff2`);
  const declaration = `<style data-dp-deals-trust-italic="${m.sha256}">@font-face{font-family:"Newsreader Variable";font-style:italic;font-weight:200 800;font-display:swap;src:url("/_astro/${asset}") format("woff2-variations");unicode-range:${range}}</style>`;
  return { asset, binary, declaration };
}

export function transformDealTrust(html, readCss, exactFace, normal) {
  const compact = normal && !useSharedNormalForArchivedDeal(html,normal) ? normal : null;
  const identified = compact ? (compact.route === MANN_DEAL_ROUTE ? "mann-deal" : "yas-deal") : null;
  const result = transformDealsTrustStyles(compact ? withYasDealNormalFace(html,compact) : html, readCss, identified);
  const head = /<head\b[^>]*>([\s\S]*?)<\/head\s*>/i.exec(result.html);
  if (!head) throw Error("Deal/Trust head missing");
  const existing = [...head[1].matchAll(STYLE_IDENTITY_TOKEN)].map(([t]) => t)
    .filter(t => /^<style\b[^>]*\bdata-dp-deals-trust-italic=/.test(t));
  if (existing.length !== Number(result.inlinedCount === 0) ||
      (existing.length === 1 && (existing[0] !== exactFace || !head[1].endsWith(exactFace)))) {
    throw Error("Deal/Trust font declaration identity or order mismatch");
  }
  if (!existing.length) {
    const close = head.index + head[0].lastIndexOf("<");
    result.html = result.html.slice(0, close) + exactFace + result.html.slice(close);
    result.htmlBytesAfter = Buffer.byteLength(result.html);
  }
  return result;
}

export function expectedDealTrustBody(body, route) {
  if (!isDeal(route) && !isTrust(route)) return false;
  const deal = isDeal(route);
  const doc = [...nodes(parseFragment(body))];
  const heads = doc.filter(n => n.tagName === "header" && cls(n, "dp-pagehead") &&
    cls(n, deal ? "dp-reading-head" : "dp-trust-head"));
  const articles = doc.filter(n => n.tagName === "article" && cls(n, deal ? "dp-reading-shell" : "dp-trust-body"));
  if (articles.length !== 1 || heads.length !== 1 ||
      [...nodes(heads[0])].filter(n => n.tagName === "h1").length !== 1 ||
      [...nodes(heads[0])].filter(n => n.tagName === "p" && cls(n, "deck")).length !== 1) return false;
  if (deal) {
    const article = [...nodes(articles[0])];
    return article.includes(heads[0]) &&
      article.filter(n => n.tagName === "section" && attr(n, "data-deal-terms") !== undefined).length === 1 &&
      article.filter(n => attr(n, "data-deal-artwork") !== undefined).length === 1;
  }
  return true;
}

export async function inlineDealsTrust(dist, plan = routes) {
  const { asset, binary, declaration } = await dealsTrustFace(plan);
  const compactNormals = await Promise.all([YAS_DEAL_ROUTE,MANN_DEAL_ROUTE]
    .filter(route => plan.includes(route)).map(route => yasDealNormalFace(route)));
  const dir = path.join(await realpath(dist), "_astro");
  if (!(await lstat(dir)).isDirectory() || await realpath(dir) !== dir) throw Error("Deal/Trust exact asset directory mismatch");
  const fontFiles = await Promise.all([{asset,binary},...compactNormals].map(async item => {
    const file = path.join(dir,item.asset);
    const verify = async () => {
      if (!(await lstat(file)).isFile() || await realpath(file) !== file || !(await readFile(file)).equals(item.binary)) {
        throw Error("Deal/Trust versioned font collision");
      }
    };
    await verify().catch(error => { if (error.code !== "ENOENT") throw error; });
    return { file, binary:item.binary, verify };
  }));
  const result = await inlineExactRouteStyles(dist, {
    routes: plan,
    label: "Deal/Trust",
    transform(html, css) {
      const head = /<head\b[^>]*>([\s\S]*?)<\/head\s*>/i.exec(html)?.[1] ?? "";
      const tags = [...head.matchAll(STYLE_IDENTITY_TOKEN)].map(([tag]) => tag);
      const standard = compactNormals.find(face => tags.includes(
        `<link rel="canonical" href="https://dubaipoints.ae${face.route}">`));
      return transformDealTrust(html, css, declaration, standard);
    },
    isExpectedBody: expectedDealTrustBody,
  });
  for (const {file,binary:bytes,verify} of fontFiles) {
    await writeFile(file, bytes, { flag: "wx" }).catch(async error => {
      if (error.code !== "EEXIST") throw error;
      await verify();
    });
  }
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  inlineDealsTrust(process.argv[2] ?? path.join(root, "dist"))
    .then(results => console.log(`[deals-trust-speed] ${results.length} exact Deal/Trust heads`))
    .catch(error => { console.error(error.message); process.exitCode = 1; });
}
