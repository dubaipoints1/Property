// Keep the compiled style cascade on the explicitly measured history pages.
// No calculator, tracker, bank offer, history copy, font or script change.
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { transformSalaryHistoryStyles } from "./home-style-delivery.mjs";
import { inlineExactRouteStyles, STYLE_IDENTITY_TOKEN } from "./programme-style-delivery.mjs";

export const SALARY_HISTORY_STYLE_ROUTES = Object.freeze([
  "/salary-transfer/history/adcb/",
  "/salary-transfer/history/adib/",
  "/salary-transfer/history/ajman-bank/",
  "/salary-transfer/history/al-hilal/",
  "/salary-transfer/history/al-masraf/",
  "/salary-transfer/history/cbd/",
  "/salary-transfer/history/cbi/",
  "/salary-transfer/history/citi/",
  "/salary-transfer/history/dib/",
  "/salary-transfer/history/emirates-islamic/",
  "/salary-transfer/history/emirates-nbd/",
  "/salary-transfer/history/fab/",
  "/salary-transfer/history/hsbc/",
  "/salary-transfer/history/liv/",
  "/salary-transfer/history/mashreq/",
  "/salary-transfer/history/nbf/",
  "/salary-transfer/history/nbk/",
  "/salary-transfer/history/nbq/",
  "/salary-transfer/history/rakbank/",
  "/salary-transfer/history/standard-chartered/",
  "/salary-transfer/history/united-arab-bank/",
  "/salary-transfer/history/wio/",
]);

const bodyToken = new RegExp(
  STYLE_IDENTITY_TOKEN.source +
    "|<(noscript|textarea|title|xmp|iframe|noembed|noframes)\\b[^>]*>[\\s\\S]*?<\\/\\1\\s*>|<plaintext\\b[^>]*>[\\s\\S]*$" +
    "|<[a-z][a-z0-9:-]*(?=[\\s/>])(?:[^<>\"']|\"[^\"]*\"|'[^']*')*>",
  "gi",
);

function articleClass(token) {
  const opening = /^<article(?=[\s>])([\s\S]*?)>$/i.exec(token);
  if (!opening) return undefined;
  const source = opening[1];
  const attribute = /\s+([^\s=<>"'`/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s<>"'`=]+)))?/gy;
  const seen = new Map();
  let position = 0;
  while (position < source.length && source.slice(position).trim()) {
    attribute.lastIndex = position;
    const match = attribute.exec(source);
    if (!match || seen.has(match[1].toLowerCase())) return undefined;
    seen.set(match[1].toLowerCase(), match[2] ?? match[3] ?? match[4]);
    position = attribute.lastIndex;
  }
  return seen.get("class");
}

export function inlineSalaryHistoryStyles(distDir) {
  return inlineExactRouteStyles(distDir, {
    routes: SALARY_HISTORY_STYLE_ROUTES,
    label: "Salary history",
    transform: transformSalaryHistoryStyles,
    isExpectedBody(body) {
      return [...body.matchAll(bodyToken)].filter(([token]) =>
        articleClass(token)?.split(/\s+/).includes("dp-hist-body")).length === 1;
    },
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  inlineSalaryHistoryStyles(process.argv[2] ?? path.join(root, "dist"))
    .then(results => {
      for (const item of results) console.log(`[salary-history-style-delivery] ${item.route} ${item.inlinedCount} exact styles; ${item.cssBytes}B; ${item.fingerprint}`);
    })
    .catch(error => { console.error(`[salary-history-style-delivery] ${error.message}`); process.exitCode = 1; });
}
