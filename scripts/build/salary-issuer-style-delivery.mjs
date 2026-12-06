// Keep the exact compiled cascade on the measured DIB salary offer route.
// No other issuer, calculator, tracker, archive, offer copy or script changes.
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { transformSalaryIssuerStyles } from "./home-style-delivery.mjs";
import { inlineExactRouteStyles } from "./programme-style-delivery.mjs";

export const SALARY_ISSUER_STYLE_ROUTE = "/salary-transfer/dib/";

// Consume quoted attributes and inactive/raw text as complete tokens, so a
// displayed example or a fallback cannot stand in for the active issuer page.
const tagAttrs = `(?:(?:[^<>"'])|"[^"]*"|'[^']*')*`;
const bodyToken = new RegExp([
  "<!--[\\s\\S]*?-->",
  `<(script|style|template|noscript|textarea|title|xmp|iframe|noembed|noframes)\\b${tagAttrs}>[\\s\\S]*?<\\/\\1\\s*>`,
  `<plaintext\\b${tagAttrs}>[\\s\\S]*$`,
  `<h1(?=[\\s>])${tagAttrs}>[\\s\\S]*?<\\/h1\\s*>`,
  `<\\/?[a-z][a-z0-9:-]*(?=[\\s/>])${tagAttrs}>`,
].join("|"), "gi");

function isDibIssuerBody(body) {
  const tokens = [...body.matchAll(bodyToken)].map(([token]) => token);
  const articles = tokens.filter(token => /^<article(?=[\s>])/i.test(token));
  const headings = tokens.filter(token => /^<h1(?=[\s>])/i.test(token));
  const history = tokens.filter(token => /^<a\s+href="\/salary-transfer\/history\/dib\/"(?=[\s>])/i.test(token));
  if (articles.length !== 1 || headings.length !== 1 || history.length !== 1) return false;
  const start = tokens.indexOf(articles[0]);
  const end = tokens.findIndex(token => /^<\/article\s*>$/i.test(token));
  const heading = tokens.indexOf(headings[0]);
  const link = tokens.indexOf(history[0]);
  return /^<article\s+class="dp-article is-wide"(?=[\s>])/i.test(articles[0]) &&
    /^<h1\s+class="dp-article-title"(?=[\s>])/i.test(headings[0]) &&
    headings[0].slice(headings[0].indexOf(">") + 1).replace(/<\/h1\s*>$/i, "").trim() === "Dubai Islamic Bank" &&
    start < heading && heading < link && link < end;
}

export function inlineSalaryIssuerStyles(distDir) {
  return inlineExactRouteStyles(distDir, {
    routes: [SALARY_ISSUER_STYLE_ROUTE],
    label: "Salary issuer",
    transform: transformSalaryIssuerStyles,
    isExpectedBody: isDibIssuerBody,
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  inlineSalaryIssuerStyles(process.argv[2] ?? path.join(root, "dist"))
    .then(([item]) => console.log(`[salary-issuer-style-delivery] ${item.route} ${item.inlinedCount} exact styles; ${item.cssBytes}B; ${item.fingerprint}`))
    .catch(error => { console.error(`[salary-issuer-style-delivery] ${error.message}`); process.exitCode = 1; });
}
