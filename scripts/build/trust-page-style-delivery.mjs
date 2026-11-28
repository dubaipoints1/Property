// Exact CSS delivery for four measured trust pages. No typography,
// policy copy, analytics, or shared-route changes.
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parse } from "parse5";
import { transformTrustPageStyles } from "./home-style-delivery.mjs";
import { inlineExactRouteStyles } from "./programme-style-delivery.mjs";

export const TRUST_PAGE_HEADINGS = Object.freeze({
  "/editorial-policy/": "How we research, verify, and correct DubaiPoints.",
  "/editorial-policy/how-we-score/": "How we score",
  "/glossary/": "Terms, the way we use them.",
  "/how-we-make-money/": "What pays for DubaiPoints — and what doesn't shape what we publish.",
});

const hasClass = (node, key) => node.attrs?.find(attr => attr.name === "class")?.value.split(/\s+/).includes(key);
function* walk(node) {
  yield node;
  for (const child of node.childNodes ?? []) yield* walk(child);
}

export function inlineTrustPageStyles(distDir) {
  return inlineExactRouteStyles(distDir, {
    routes: Object.keys(TRUST_PAGE_HEADINGS),
    label: "Trust page",
    transform: transformTrustPageStyles,
    isExpectedBody(body, route) {
      const nodes = [...walk(parse(body))];
      const headings = nodes.filter(node => node.tagName === "h1");
      const chrome = nodes.filter(node => node.tagName === "header" && hasClass(node, "dp-trust-head"));
      const articles = nodes.filter(node => node.tagName === "article" && hasClass(node, "dp-trust-body"));
      if (headings.length !== 1 || chrome.length !== 1 || articles.length !== 1) return false;
      const h1 = headings[0];
      return h1.parentNode === chrome[0] && h1.childNodes.every(node => node.nodeName === "#text")
        && h1.childNodes.map(node => node.value).join("").trim() === TRUST_PAGE_HEADINGS[route]
        && articles[0].childNodes.filter(node => node.tagName === "div" && hasClass(node, "dp-prose")).length === 1;
    },
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  inlineTrustPageStyles(process.argv[2] ?? path.join(root, "dist"))
    .then(rows => rows.forEach(row => console.log(`[trust-page-style-delivery] ${row.route} ${row.inlinedCount} exact styles`)))
    .catch(error => { console.error("[trust-page-style-delivery]", error.message); process.exitCode = 1; });
}
