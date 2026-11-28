// Exact compiled cascade only for the Deals directory, never its detail pages.
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseFragment } from "parse5";
import { inlineExactRouteStyles } from "./programme-style-delivery.mjs";
import { transformDealsDirectoryStyles } from "./home-style-delivery.mjs";

function* elements(node) {
  if (node.tagName) yield node;
  for (const child of node.childNodes ?? []) yield* elements(child);
}
const has = (node, attribute) => node.attrs.some(a => a.name === attribute);
const cls = (node, word) => node.attrs.some(a => a.name === "class" && a.value.split(/\s+/).includes(word));

export function expectedDealsDirectoryBody(body) {
  const elementsOfBody = [...elements(parseFragment(body))];
  const titles = elementsOfBody.filter(n => n.tagName === "header" && cls(n, "runway-deals-head"));
  const directories = elementsOfBody.filter(n => n.tagName === "div" && cls(n, "runway-deals-grid") && has(n,"data-deal-directory"));
  return titles.length === 1 && directories.length === 1 &&
    [...elements(titles[0])].filter(n => n.tagName === "h1").length === 1;
}

export function inlineDealsDirectoryStyles(dist) {
  return inlineExactRouteStyles(dist, {
    routes: ["/deals/"],
    label: "Deals directory",
    isExpectedBody: expectedDealsDirectoryBody,
    transform: transformDealsDirectoryStyles,
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  inlineDealsDirectoryStyles(process.argv[2] ?? path.join(root, "dist"))
    .then(([result]) => console.log(`[deals-directory-style] ${result.route}: ${result.inlinedCount} exact styles`))
    .catch(error => { console.error(error.message); process.exitCode = 1; });
}
