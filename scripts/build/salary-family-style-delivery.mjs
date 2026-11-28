import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import { lstat, realpath, readdir, readFile, writeFile } from "node:fs/promises";
import { transformSalaryBandStyles } from "./home-style-delivery.mjs";
import { inlineExactRouteStyles, STYLE_IDENTITY_TOKEN } from "./programme-style-delivery.mjs";

export const SALARY_BAND_STYLE_ROUTES = Object.freeze([
  "/salary-transfer/aed-5000-to-8000/",
  "/salary-transfer/aed-8000-to-15000/",
  "/salary-transfer/aed-15000-to-30000/",
  "/salary-transfer/aed-30000-to-50000/",
  "/salary-transfer/aed-50000-plus/",
]);
const bodyToken = new RegExp(STYLE_IDENTITY_TOKEN.source +
  "|<noscript\\b[^>]*>[\\s\\S]*?<\\/noscript\\s*>|<astro-island\\b[^>]*>|<a\\b[^>]*>", "gi");

const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const sourceDir = new URL("../../src/assets/fonts/",import.meta.url);
async function checkedFont(manifestName, expectedName) {
  const json = JSON.parse(await readFile(new URL(manifestName,sourceDir),"utf8"));
  const range = json.invariants.unicodeRange;
  if (json.file !== expectedName || !/^U\+[A-F0-9]{4}(?:-[A-F0-9]{4})?(?:,U\+[A-F0-9]{4}(?:-[A-F0-9]{4})?)*$/.test(range)) {
    throw Error("Salary band font manifest mismatch");
  }
  const bytes = await readFile(new URL(expectedName,sourceDir));
  if (sha(bytes) !== json.sha256 || bytes.length !== json.bytes || bytes.subarray(0,4).toString() !== "wOF2") {
    throw Error("Salary band font bytes do not match the reviewed manifest");
  }
  return { bytes, range, name: expectedName, checksum: json.sha256 };
}

export async function prepareSalaryBandFonts(distDir) {
  if (!(await lstat(path.resolve(distDir))).isDirectory()) throw Error("Invalid salary band dist directory");
  const root = await realpath(distDir);
  const astro = path.join(root,"_astro");
  if (!(await lstat(astro)).isDirectory() || await realpath(astro) !== astro) throw Error("Invalid salary band asset directory");
  const [normal,italic] = await Promise.all([
    checkedFont("salary-calculator-normal.manifest.json","newsreader-latin-wght-normal-salary-calculator.woff2"),
    checkedFont("salary-bands-italic.manifest.json","newsreader-latin-wght-italic-salary-bands.woff2"),
  ]);
  const normalFiles = (await readdir(astro)).filter(name => /^newsreader-latin-wght-normal-salary-calculator\.[\w-]+\.woff2$/.test(name));
  const checkedFile = async (file, bytes) => {
    if (!(await lstat(file)).isFile() || await realpath(file) !== file || !(await readFile(file)).equals(bytes)) {
      throw Error("Existing salary band asset identity mismatch");
    }
  };
  if (normalFiles.length !== 1) throw Error("Expected one compiled calculator normal asset");
  await checkedFile(path.join(astro,normalFiles[0]),normal.bytes);
  const italicName = italic.name.replace(/\.woff2$/,`.${italic.checksum.slice(0,16)}.woff2`);
  const target = path.join(astro,italicName);
  await writeFile(target,italic.bytes,{flag:"wx"}).catch(error => {
    if (error.code !== "EEXIST") throw error;
    return checkedFile(target,italic.bytes);
  });
  return '<style data-dp-salary-band-fonts>' +
    `@font-face{font-family:"Newsreader Variable";font-style:normal;font-weight:200 800;font-display:swap;src:url("/_astro/${normalFiles[0]}") format("woff2-variations");unicode-range:${normal.range}}` +
    `@font-face{font-family:"Newsreader Salary Band";font-style:italic;font-weight:200 800;font-display:swap;src:url("/_astro/${italicName}") format("woff2-variations");unicode-range:${italic.range}}` +
    '.dp-pagehead.is-narrow :is(h1 em,.deck){font-family:"Newsreader Salary Band",Georgia,"Times New Roman",serif}</style>';
}

export async function inlineSalaryFamilyStyles(distDir, expectedFonts) {
  const fonts = expectedFonts ?? await prepareSalaryBandFonts(distDir);
  return inlineExactRouteStyles(distDir, {
    routes: SALARY_BAND_STYLE_ROUTES,
    label: "Salary band",
    transform(html, readCss) { return transformSalaryBandStyles(html, readCss, fonts); },
    isExpectedBody(body, route) {
      const tokens = [...body.matchAll(bodyToken)].map(([token]) => token);
      return tokens.filter(token => /^<section\b/i.test(token) && /\sclass="dp-st-tracker"/.test(token)).length === 1 &&
        tokens.filter(token => /^<astro-island\b/i.test(token) &&
          /\scomponent-url="\/_astro\/SalaryTransferTracker\.[\w-]+\.js"/.test(token)).length === 1 &&
        tokens.filter(token => /^<a\b/i.test(token) && token.includes(` href="${route}"`) &&
          /\saria-current="page"/.test(token)).length === 1;
    },
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  inlineSalaryFamilyStyles(process.argv[2] ?? path.join(root, "dist"))
    .then(items => items.forEach(item => console.log(`[salary-family-style-delivery] ${item.route} ${item.inlinedCount} exact styles; ${item.cssBytes}B; ${item.fingerprint}`)))
    .catch(error => { console.error(`[salary-family-style-delivery] ${error.message}`); process.exitCode = 1; });
}
