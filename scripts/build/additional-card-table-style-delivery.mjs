// Exact CSS and the original Newsreader italic subset for six measured tables.
// A catalogue refresh may change the qualifying count without changing this build.
import { createHash } from "node:crypto";
import { lstat, readFile, realpath, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parse } from "parse5";
import { transformCardTableStyles } from "./home-style-delivery.mjs";
import { inlineExactRouteStyles } from "./programme-style-delivery.mjs";

export const ADDITIONAL_CARD_TABLE_STYLE_ROUTES = Object.freeze([
  "/cards/salary/5000/", "/cards/salary/8000/", "/cards/salary/12000/",
  "/cards/salary/20000/", "/cards/salary/30000/", "/cards/perks/lounge-access/",
]);
const directory = new URL("../../src/assets/fonts/", import.meta.url);
const name = "newsreader-latin-wght-italic-additional-card-tables.woff2";
const sourceSha = "48bc8861b9b2ca9300747cad4fd6a3b4ac3028d364df00bd1b72097baa75e509";
const rangePattern = /^U\+[A-F0-9]{4}(?:-[A-F0-9]{4})?(?:,U\+[A-F0-9]{4}(?:-[A-F0-9]{4})?)*$/;
const escapePattern = text => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const attribute = (node, key) => node.attrs?.find(attr => attr.name === key)?.value;
const hasClass = (node, key) => attribute(node, "class")?.split(/\s+/).includes(key);
function* walk(node) {
  yield node;
  for (const child of node.childNodes ?? []) yield* walk(child);
}

export async function additionalCardTableFontDeclaration() {
  const [binary, raw] = await Promise.all([readFile(new URL(name, directory)),
    readFile(new URL("additional-card-tables-italic.manifest.json", directory), "utf8")]);
  const proof = JSON.parse(raw);
  const range = proof.invariants?.unicodeRange;
  if (proof.version !== 1 || proof.file !== name || proof.sourceSha256 !== sourceSha
    || proof.shaping?.allEqual !== true || binary.length !== proof.bytes || binary.length >= 19_000
    || binary.subarray(0, 4).toString() !== "wOF2" || createHash("sha256").update(binary).digest("hex") !== proof.sha256
    || !rangePattern.test(range) || JSON.stringify(Object.keys(proof.decks ?? {})) !== JSON.stringify(ADDITIONAL_CARD_TABLE_STYLE_ROUTES)) {
    throw Error("Additional card table Newsreader subset not reviewed");
  }
  const glyphs = range.split(",").map(part => part.slice(2).split("-").map(value => Number.parseInt(value, 16)));
  const covered = text => [...text].every(character => {
    const code = character.codePointAt(0);
    return glyphs.some(([start, end = start]) => code >= start && code <= end);
  });
  const patterns = Object.fromEntries(Object.entries(proof.decks).map(([route, template]) => {
    if (typeof template !== "string") throw Error(`Invalid card table deck template: ${route}`);
    const hasCount = route.startsWith("/cards/salary/");
    const parts = template.split("{count}");
    if (parts.length !== (hasCount ? 2 : 1) || parts.some(part => !part || !covered(part)) ||
      (hasCount && !covered("0123456789"))) throw Error(`Additional card table deck outside the font proof: ${route}`);
    return [route, new RegExp(`^${parts.map(escapePattern).join("(?:0|[1-9][0-9]*)")}$`, "u")];
  }));
  const asset = name.replace(/\.woff2$/, `.${proof.sha256.slice(0, 16)}.woff2`);
  return { decks: proof.decks, patterns, asset, binary, exact: '<style data-dp-card-table-font>' +
    `@font-face{font-family:"Newsreader Additional Card Table";font-style:italic;font-weight:200 800;font-display:swap;src:url("/_astro/${asset}") format("woff2-variations");unicode-range:${range}}` +
    '.dp-cmp-head.dp-pagehead .deck{font-family:"Newsreader Additional Card Table",Georgia,"Times New Roman",serif}</style>' };
}

export async function inlineAdditionalCardTableStyles(distDir) {
  const { patterns, asset, binary, exact } = await additionalCardTableFontDeclaration();
  const assets = path.join(await realpath(distDir), "_astro");
  if (!(await lstat(assets)).isDirectory() || await realpath(assets) !== assets) throw Error("Additional card table asset directory is not exact");
  const file = path.join(assets, asset);
  const verify = async () => {
    if (!(await lstat(file)).isFile() || await realpath(file) !== file || !(await readFile(file)).equals(binary)) {
      throw Error("Additional card table asset collision");
    }
  };
  await verify().catch(error => { if (error.code !== "ENOENT") throw error; });
  const result = await inlineExactRouteStyles(distDir, {
    routes: ADDITIONAL_CARD_TABLE_STYLE_ROUTES,
    label: "Additional card table",
    transform: (html, css) => transformCardTableStyles(html, css, exact),
    isExpectedBody(body, route) {
      const nodes = [...walk(parse(body))];
      const headings = nodes.filter(node => node.tagName === "header" && hasClass(node, "dp-cmp-head") && hasClass(node, "dp-pagehead"));
      const scopes = nodes.filter(node => node.tagName === "div" && hasClass(node, "dp-compare-wrap") && attribute(node, "data-dp-comparison-artwork") === "true");
      if (headings.length !== 1 || scopes.length !== 1) return false;
      const intros = headings[0].childNodes.filter(node => node.tagName === "p" && hasClass(node, "deck"));
      return intros.length === 1 && intros[0].childNodes.every(node => node.nodeName === "#text")
        && patterns[route].test(intros[0].childNodes.map(node => node.value).join("").trim())
        && scopes[0].childNodes.filter(node => node.tagName === "table" && hasClass(node, "dp-compare-table")).length === 1
        && nodes.filter(node => node.tagName === "script" && attribute(node, "type") === "module"
          && attribute(node, "src") === "/scripts/card-category-art.mjs").length === 1;
    },
  });
  await writeFile(file, binary, { flag: "wx" }).catch(async error => {
    if (error.code !== "EEXIST") throw error;
    await verify();
  });
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  inlineAdditionalCardTableStyles(process.argv[2] ?? path.join(root, "dist"))
    .then(rows => rows.forEach(row => console.log(`[additional-card-table-style-delivery] ${row.route} ${row.inlinedCount} exact styles`)))
    .catch(error => { console.error("[additional-card-table-style-delivery]", error.message); process.exitCode = 1; });
}
