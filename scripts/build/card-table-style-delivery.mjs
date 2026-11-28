// Format-neutral delivery for the three measured over-budget card tables.
import { createHash } from "node:crypto";
import { lstat, readFile, realpath, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { transformCardTableStyles } from "./home-style-delivery.mjs";
import { inlineExactRouteStyles } from "./programme-style-delivery.mjs";

export const CARD_TABLE_STYLE_ROUTES = Object.freeze(["/cards/cashback/", "/cards/islamic/", "/cards/miles/"]);
const directory = new URL("../../src/assets/fonts/", import.meta.url);
const name = "newsreader-latin-wght-italic-card-tables.woff2";
const sourceSha = "48bc8861b9b2ca9300747cad4fd6a3b4ac3028d364df00bd1b72097baa75e509";

export async function tableFontDeclaration() {
  const [binary, raw] = await Promise.all([readFile(new URL(name, directory)),
    readFile(new URL("card-tables-italic.manifest.json", directory), "utf8")]);
  const proof = JSON.parse(raw);
  const range = proof.invariants.unicodeRange;
  if (proof.version !== 1 || proof.file !== name || proof.sourceSha256 !== sourceSha
    || proof.shaping.allEqual !== true || binary.length !== proof.bytes || binary.length >= 19_000
    || binary.subarray(0, 4).toString() !== "wOF2" || createHash("sha256").update(binary).digest("hex") !== proof.sha256
    || !/^U\+[A-F0-9]{4}(?:-[A-F0-9]{4})?(?:,U\+[A-F0-9]{4}(?:-[A-F0-9]{4})?)*$/.test(range)
    || JSON.stringify(Object.keys(proof.decks)) !== JSON.stringify(CARD_TABLE_STYLE_ROUTES)) {
    throw Error("Card table Newsreader subset not reviewed");
  }
  const asset = name.replace(/\.woff2$/, `.${proof.sha256.slice(0,16)}.woff2`);
  return { decks: proof.decks, asset, binary, exact: '<style data-dp-card-table-font>' +
    `@font-face{font-family:"Newsreader Card Table";font-style:italic;font-weight:200 800;font-display:swap;src:url("/_astro/${asset}") format("woff2-variations");unicode-range:${range}}` +
    '.dp-cmp-head.dp-pagehead .deck{font-family:"Newsreader Card Table",var(--font-display)}</style>' };
}

export async function inlineCardTableStyles(distDir) {
  const { decks, exact, asset, binary } = await tableFontDeclaration();
  const assets = path.join(await realpath(distDir), "_astro");
  if (!(await lstat(assets)).isDirectory() || await realpath(assets) !== assets) throw Error("Card table asset directory is not exact");
  const file = path.join(assets, asset);
  const verify = async () => {
    if (!(await lstat(file)).isFile() || await realpath(file) !== file || !(await readFile(file)).equals(binary)) {
      throw Error("Card table asset collision");
    }
  };
  await verify().catch(error => { if (error.code !== "ENOENT") throw error; });
  const result = await inlineExactRouteStyles(distDir, {
    routes: CARD_TABLE_STYLE_ROUTES,
    label: "Card table",
    transform: (html, css) => transformCardTableStyles(html, css, exact),
    isExpectedBody(body, route) {
      const headings = [...body.matchAll(/<header class="dp-pagehead is-narrow dp-cmp-head"[^>]*>([\s\S]*?)<\/header>/g)];
      const intro = headings[0]?.[1].match(/<p class="deck"[^>]*>([^<]*)<\/p>/);
      return headings.length === 1 && intro?.[1].trim() === decks[route]
        && [...body.matchAll(/<table class="dp-compare-table"[^>]*>/g)].length === 1;
    },
  });
  await writeFile(file,binary,{flag:"wx"}).catch(async error => {
    if (error.code !== "EEXIST") throw error;
    await verify();
  });
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  inlineCardTableStyles(process.argv[2] ?? path.join(root, "dist"))
    .then(rows => rows.forEach(row => console.log(`[card-table-style-delivery] ${row.route} ${row.inlinedCount} exact styles`)))
    .catch(error => { console.error("[card-table-style-delivery]", error.message); process.exitCode = 1; });
}
