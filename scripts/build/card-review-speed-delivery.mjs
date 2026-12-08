// Only exact, measured review routes receive this delivery pass.
import { createHash } from "node:crypto";
import { lstat, readFile, realpath, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { inlineExactRouteStyles, STYLE_IDENTITY_TOKEN } from "./programme-style-delivery.mjs";
import { transformManualCardStyles } from "./home-style-delivery.mjs";
import reviewRoutes from "./card-review-speed-routes.json" with { type: "json" };

const scopeSlug = /^[a-z0-9]+(?:-[a-z0-9]+)+$/;
const planned = new Set(["deferRelatedArt", "compactItalic", "inlineCss"]);
const italicSourceSha = "48bc8861b9b2ca9300747cad4fd6a3b4ac3028d364df00bd1b72097baa75e509";
const sha = value => createHash("sha256").update(value).digest("hex");
const CSS_FACE_MARKER = "data-dp-card-review-italic";
const NBK_MOBILE_MARKER = "data-dp-nbk-review-mobile-fonts";
export const NBK_MOBILE_FONT_SLUGS = Object.freeze(["nbk-visa-classic", "nbk-visa-platinum"]);
const NBK_NORMAL_FACES = [
  { stem: "newsreader-latin-wght-normal-site", family: "Newsreader Variable", alias: "NBK Site Serif", weights: "200 800",
    pin: "09fc0ec520116f43150738903f71eca3d31b53da7c7d9010cde8ce99bddcd0c9" },
  { stem: "geist-latin-wght-normal-site", family: "Geist Variable", alias: "NBK Site Sans", weights: "100 900",
    pin: "3f720a286703dfd52b03ad520ad405ed9e1e261e541c9c63a26803a93698ce3d" },
];
const styleToken = new RegExp(STYLE_IDENTITY_TOKEN.source +
  "|<noscript\\b[^>]*>[\\s\\S]*?<\\/noscript\\s*>|<h1\\b[^>]*>[\\s\\S]*?<\\/h1\\s*>", "gi");

export function reviewSpeedPlan(scope) {
  if (!scope || Object.keys(scope).length !== planned.size || Object.keys(scope).some(key => !planned.has(key))) {
    throw Error("Unexpected card-review speed scope");
  }
  const groups = Object.entries(scope);
  for (const [key, entries] of groups) {
    if (!Array.isArray(entries) || entries.some(slug => typeof slug !== "string" || !scopeSlug.test(slug)) ||
        entries.length !== new Set(entries).size) throw Error(`Invalid card-review speed group: ${key}`);
  }
  return Object.fromEntries([...new Set([...scope.compactItalic, ...scope.inlineCss])].sort().map(slug =>
    [`/cards/${slug}/`, {
      slug, italic: scope.compactItalic.includes(slug), inlineCss: scope.inlineCss.includes(slug),
    }]));
}

export async function cardReviewItalicFace() {
  const assets = new URL("../../src/assets/fonts/", import.meta.url);
  const manifest = JSON.parse(await readFile(new URL("card-review-italic.manifest.json", assets), "utf8"));
  const range = manifest.invariants.unicodeRange;
  const file = "newsreader-latin-wght-italic-card-review.woff2";
  if (manifest.version !== 1 || manifest.file !== file || manifest.family !== "Newsreader Variable" || manifest.style !== "italic" ||
      manifest.sourceSha256 !== italicSourceSha || manifest.licence.spdx !== "OFL-1.1" ||
      manifest.shaping.allEqual !== true || manifest.invariants.outlinesAndVariableAdvancesEqual !== true ||
      manifest.widthMetricCodepoint !== 0x0030 || !manifest.invariants.codepoints.includes(0x0030) ||
      !/^U\+[A-F0-9]{4}(?:-[A-F0-9]{4})?(?:,U\+[A-F0-9]{4}(?:-[A-F0-9]{4})?)*$/.test(range)) {
    throw Error("Card-review italic manifest identity mismatch");
  }
  const bytes = await readFile(new URL(file, assets));
  if (bytes.length !== manifest.bytes || bytes.length >= 20_000 || sha(bytes) !== manifest.sha256 ||
      bytes.subarray(0, 4).toString() !== "wOF2") throw Error("Card-review italic asset identity mismatch");
  const asset = `newsreader-latin-wght-italic-card-review.${manifest.sha256.slice(0, 16)}.woff2`;
  return {
    asset, bytes,
    reviews: manifest.reviews,
    // Let the browser fetch only when painted content needs this face.
    // It remains one shared, cacheable asset across all opted-in reviews.
    html: `<style ${CSS_FACE_MARKER}="@${manifest.sha256}">@font-face{font-family:"Newsreader Variable";font-style:italic;font-weight:200 800;font-display:swap;src:url("/_astro/${asset}") format("woff2-variations");unicode-range:${range}}</style>`,
  };
}

async function ensureItalicAsset(distDir, font) {
  const input = path.resolve(distDir);
  if (!(await lstat(input)).isDirectory()) throw Error("Card-review output must be a real build directory");
  const root = await realpath(input);
  const dir = path.join(root, "_astro");
  if (!(await lstat(dir)).isDirectory() || await realpath(dir) !== dir ||
      !/^newsreader-latin-wght-italic-card-review\.[a-f0-9]{16}\.woff2$/.test(font.asset) ||
      !Buffer.isBuffer(font.bytes) || !font.asset.includes(`.${sha(font.bytes).slice(0, 16)}.`)) {
    throw Error("Card-review italic output identity mismatch");
  }
  const file = path.join(dir, font.asset);
  try {
    await writeFile(file, font.bytes, { flag: "wx" });
  } catch (error) {
    if (error.code !== "EEXIST" || !(await lstat(file)).isFile() || await realpath(file) !== file ||
        !(await readFile(file)).equals(font.bytes)) throw error;
  }
}

const splitHead = html => {
  const head = /<head\b[^>]*>([\s\S]*?)<\/head\s*>/i.exec(html);
  if (!head) throw Error("Card-review head not found");
  return { markup: head[1], end: head.index + head[0].lastIndexOf("<") };
};

function verifyProduct(head, slug) {
  const types = value => Array.isArray(value) ? value : [value];
  const products = [];
  for (const [token] of head.matchAll(STYLE_IDENTITY_TOKEN)) {
    const match = /^<script\b[^>]*\btype="application\/ld\+json"[^>]*>([\s\S]*?)<\/script\s*>$/i.exec(token);
    if (!match) continue;
    const json = JSON.parse(match[1]);
    for (const item of Array.isArray(json["@graph"]) ? json["@graph"] : [json]) {
      if (types(item?.["@type"]).includes("FinancialProduct")) products.push(item);
    }
  }
  if (products.length !== 1 || !types(products[0]["@type"]).includes("Product") || products[0].sku !== slug) {
    throw Error("Card-review product identity mismatch");
  }
}

export async function nbkReviewNormalFaces() {
  const assets = new URL("../../src/assets/fonts/", import.meta.url);
  const manifest = JSON.parse(await readFile(new URL("font-subsets.manifest.json", assets), "utf8"));
  if (manifest.version !== 1 || !Array.isArray(manifest.faces)) throw Error("NBK review font manifest identity mismatch");
  return Promise.all(NBK_NORMAL_FACES.map(async (face) => {
    const file = `${face.stem}.woff2`;
    const matches = manifest.faces.filter(item => item.file === file);
    const record = matches[0];
    const bytes = await readFile(new URL(file, assets));
    if (matches.length !== 1 || record.family !== face.family || record.style !== "normal" ||
        record.sha256 !== face.pin || record.bytes !== bytes.length || sha(bytes) !== face.pin ||
        bytes.subarray(0, 4).toString() !== "wOF2") {
      throw Error(`NBK review font identity mismatch: ${file}`);
    }
    return { ...face, bytes };
  }));
}

// On these two reviews, cold mobile font swaps moved the breadcrumb and
// headline enough to shift the artwork and controls. Distinct optional
// aliases reuse the exact three original font assets and let a slow
// phone keep the normal local fallbacks. Remove the two eager hints here
// because WebKit can speculatively fetch them despite a desktop-only
// media condition. Desktop still uses the original CSS faces and assets.
function inlineNbkMobileFaces(result, font, normals) {
  if (!Array.isArray(normals) || normals.length !== NBK_NORMAL_FACES.length) throw Error("NBK review font proof missing");
  const { markup, end } = splitHead(result.html);
  const tokens = [...markup.matchAll(STYLE_IDENTITY_TOKEN)].map(([token]) => token);
  const styles = tokens.filter(token => /^<style\b/i.test(token));
  const existing = styles.filter(token => token.startsWith(`<style ${NBK_MOBILE_MARKER}`));
  const faces = [];
  const hints = [];
  const aliasFace = (declaration, family, alias) => declaration
    .replace(`font-family:${family};`, `font-family:"${alias}";`)
    .replace("font-display:swap;", "font-display:optional;");
  for (const [i, { stem, family, alias, weights, pin }] of NBK_NORMAL_FACES.entries()) {
    const { bytes } = normals[i];
    if (!Buffer.isBuffer(bytes) || sha(bytes) !== pin) throw Error(`NBK review font identity mismatch: ${stem}`);
    const url = new RegExp(`url\\(["']?(\\/_astro\\/${stem}\\.[A-Za-z0-9_-]+\\.woff2)["']?\\)`);
    const declarations = styles.filter(style => !existing.includes(style))
      .flatMap(style => [...style.matchAll(/@font-face\{[^{}]*\}/g)].map(match => match[0]))
      .filter(declaration => url.test(declaration));
    const match = declarations.length === 1 ? url.exec(declarations[0]) : null;
    if (!match || !declarations[0].includes(`font-family:${family};`) ||
        !declarations[0].includes("font-style:normal;") || !declarations[0].includes(`font-weight:${weights};`) ||
        !declarations[0].includes("font-display:swap;") || !declarations[0].includes("unicode-range:")) {
      throw Error(`NBK review compiled font identity mismatch: ${stem}`);
    }
    hints.push(`<link rel="preload" href="${match[1]}" as="font" type="font/woff2" crossorigin>`);
    faces.push(aliasFace(declarations[0], family, alias).replace(url, `url("${match[1]}")`));
  }
  const italicFace = /^<style\b[^>]*>(@font-face\{[^{}]*\})<\/style>$/.exec(font.html)?.[1];
  const italicUrl = `url("/_astro/${font.asset}")`;
  if (!italicFace?.includes(italicUrl) || !italicFace.includes('font-family:"Newsreader Variable";') ||
      !italicFace.includes("font-style:italic;") || !italicFace.includes("font-display:swap;") ||
      !Buffer.isBuffer(font.bytes)) throw Error("NBK review compact italic identity mismatch");
  faces.push(aliasFace(italicFace, '"Newsreader Variable"', NBK_NORMAL_FACES[0].alias));
  const vars = ':root{--font-display:"NBK Site Serif",Georgia,"Times New Roman",serif;--font-ui:"NBK Site Sans",system-ui,-apple-system,sans-serif}';
  const style = `<style ${NBK_MOBILE_MARKER}>@media(max-width:719.98px){${faces.join("")}${vars}}</style>`;
  const desktopHints = hints.map(hint => hint.slice(0, -1) + ' media="(min-width: 720px)">');
  if (existing.length) {
    if (existing.length !== 1 || existing[0] !== style || !markup.endsWith(style + font.html) ||
        tokens.some(token => hints.includes(token) || desktopHints.includes(token))) {
      throw Error("NBK review font delivery identity or order mismatch");
    }
    return { ...result, fingerprint: sha(result.fingerprint + "\0" + style) };
  }
  if (hints.some(hint => tokens.filter(token => token === hint).length !== 1) ||
      tokens.some(token => desktopHints.includes(token)) || !markup.endsWith(font.html)) {
    throw Error("NBK review font preload identity mismatch");
  }
  const adjusted = markup.replace(STYLE_IDENTITY_TOKEN, token => hints.includes(token) ? "" : token);
  const head = adjusted.slice(0, -font.html.length) + style + font.html;
  return { ...result,
    html: result.html.slice(0, end - markup.length) + head + result.html.slice(end),
    inlinedCount: result.inlinedCount + 1,
    cssBytes: result.cssBytes + Buffer.byteLength(style),
    fingerprint: sha(result.fingerprint + "\0" + style),
  };
}

export function transformCardReviewSpeed(html, readCss, policy, font, normals) {
  const originalHead = splitHead(html);
  verifyProduct(originalHead.markup, policy.slug);
  let result = policy.inlineCss ? transformManualCardStyles(html, readCss) : {
    html, inlinedCount: 0, cssBytes: 0, fingerprint: sha(""),
  };
  const { markup, end } = splitHead(result.html);
  const found = [...markup.matchAll(STYLE_IDENTITY_TOKEN)].map(([token]) => token)
    .filter(token => /^<style\b/i.test(token) && new RegExp(`\\b${CSS_FACE_MARKER}\\b`).test(token));
  if (!policy.italic) {
    if (found.length || NBK_MOBILE_FONT_SLUGS.includes(policy.slug)) throw Error("Unexpected card-review italic delivery");
    return result;
  }
  if (!font || !Object.hasOwn(font.reviews, policy.slug) || !font.reviews[policy.slug].length) {
    throw Error("Card-review italic text proof missing for route");
  }
  if (found.length > 1 || (found.length === 1 && (found[0] !== font.html || !markup.endsWith(font.html)))) {
    throw Error("Card-review italic declaration identity or order mismatch");
  }
  if (found.length === 0) {
    result = {
      ...result,
      html: result.html.slice(0, end) + font.html + result.html.slice(end),
      // The font is one inline CSS block even on pages whose cascade was
      // already consolidated. The shared writer commits on this count.
      inlinedCount: result.inlinedCount + 1,
      cssBytes: result.cssBytes + Buffer.byteLength(font.html),
    };
  }
  result = { ...result, fingerprint: sha(result.fingerprint + "\0" + font.html) };
  return NBK_MOBILE_FONT_SLUGS.includes(policy.slug) ? inlineNbkMobileFaces(result, font, normals) : result;
}

export async function inlineCardReviewSpeed(distDir, scope = reviewRoutes, expectedFont) {
  const plan = reviewSpeedPlan(scope);
  const routes = Object.keys(plan);
  const font = scope.compactItalic.length ? expectedFont ?? await cardReviewItalicFace() : undefined;
  const normals = NBK_MOBILE_FONT_SLUGS.some(slug => Object.hasOwn(plan, `/cards/${slug}/`))
    ? await nbkReviewNormalFaces() : undefined;
  if (font) await ensureItalicAsset(distDir, font);
  return inlineExactRouteStyles(distDir, {
    routes,
    label: "Card review speed",
    transform(html, readCss) {
      const canonical = [...splitHead(html).markup.matchAll(STYLE_IDENTITY_TOKEN)].map(([token]) => token)
        .filter(token => /^<link\s+rel="canonical" href="https:\/\/dubaipoints\.ae\/cards\/[a-z0-9-]+\/">$/i.test(token));
      const slug = /^<link rel="canonical" href="https:\/\/dubaipoints\.ae(\/cards\/[a-z0-9-]+\/)">$/.exec(canonical[0] ?? "")?.[1];
      if (canonical.length !== 1 || !Object.hasOwn(plan, slug ?? "")) throw Error("Card-review canonical scope mismatch");
      return transformCardReviewSpeed(html, readCss, plan[slug], font, normals);
    },
    isExpectedBody(body) {
      const tokens = [...body.matchAll(styleToken)].map(([token]) => token);
      return tokens.filter(token => /^<h1\b/i.test(token) && /\S/.test(token.replace(/<[^>]*>/g, ""))).length === 1 &&
        tokens.filter(token => /^<article\b/i.test(token) && /\sclass="dp-cr-body"(?=[\s>])/.test(token)).length === 1;
    },
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  inlineCardReviewSpeed(process.argv[2] ?? path.join(root, "dist"))
    .then(rows => rows.forEach(row => console.log(`[card-review-speed] ${row.route} ${row.inlinedCount} inline deliveries`)))
    .catch(error => { console.error(error.message); process.exitCode = 1; });
}
