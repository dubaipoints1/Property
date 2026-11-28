// Pagefind walks artwork as well as terms; leave its exact source alone.
// After indexing, duplicate only the lower, authored art intervals into
// inert and no-JS delivery. Links, offer markup, credits and code stay.
import { lstat, readFile, realpath, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parse, parseFragment } from "parse5";

const route = "/deals/";
const attr = (node, key) => node?.attrs?.find(a => a.name === key)?.value;
const cls = (node, word) => attr(node, "class")?.split(/\s+/).includes(word);
function* walk(n) {
  yield n;
  for (const child of n.childNodes ?? []) yield* walk(child);
}
const allowedHref = /^\/deals\/[a-z0-9]+(?:-[a-z0-9]+)*\/$/;
const alreadyWrapped = /^<template data-deal-art>([\s\S]*)<\/template><noscript>([\s\S]*)<\/noscript>$/;

function checkVisual(fragment) {
  const nodes = [...walk(parseFragment(fragment))];
  if (!nodes.some(n => n.tagName === "img" || n.tagName === "svg") ||
      nodes.some(n => /^(?:a|iframe|script|style|template|noscript|form|input|button|link|video)$/.test(n.tagName ?? "") ||
        n.attrs?.some(a => /^on/i.test(a.name) || /^(?:href|srcdoc)$/.test(a.name)))) {
    throw Error("Deals directory artwork markup drift");
  }
}

export function planDealsDirectoryArtwork(html) {
  const document = parse(html, { sourceCodeLocationInfo: true });
  const nodes = [...walk(document)];
  const canonical = nodes.filter(n => n.tagName === "link" && attr(n,"rel") === "canonical");
  const scope = nodes.filter(n => n.tagName === "div" && cls(n,"runway-deals-grid") && attr(n,"data-deal-directory") !== undefined);
  if (canonical.length !== 1 || attr(canonical[0],"href") !== "https://dubaipoints.ae" + route || scope.length !== 1) {
    throw Error("Deals directory artwork route identity mismatch");
  }
  const inside = new Set(walk(scope[0]));
  const slots = nodes.filter(n => attr(n,"data-deal-art-slot") !== undefined);
  const changes = [];
  let ready = 0;
  for (const slot of slots) {
    const parent = slot.parentNode;
    const rail = cls(slot,"dp-deal-rail-art") && cls(parent,"dp-deal-rail-card");
    const grid = cls(slot,"dp-deal-listing-art") && cls(parent,"intel-card");
    if (!inside.has(slot) || slot.tagName !== "span" || attr(slot,"data-deal-listing-art") === undefined ||
        parent.tagName !== "a" || !allowedHref.test(attr(parent,"href") ?? "") ||
        cls(parent,"intel-featured") || Number(!!rail) + Number(!!grid) !== 1) {
      throw Error("Deals directory secondary slot identity mismatch");
    }
    const from = slot.sourceCodeLocation?.startTag?.endOffset;
    const to = slot.sourceCodeLocation?.endTag?.startOffset;
    if (!Number.isInteger(from) || !Number.isInteger(to) || from >= to) throw Error("Deals directory empty artwork slot");
    const fragment = html.slice(from,to);
    const existing = alreadyWrapped.exec(fragment);
    if (existing) {
      if (existing[1] !== existing[2]) throw Error("Deals directory no-JS artwork drift");
      checkVisual(existing[1]);
      ready++;
    } else {
      checkVisual(fragment);
      changes.push({ from, to, fragment });
    }
  }
  if (ready && changes.length) throw Error("Deals directory partially delivered artwork");
  let output = html;
  for (const {from,to,fragment} of changes.toReversed()) {
    output = output.slice(0,from) + `<template data-deal-art>${fragment}</template><noscript>${fragment}</noscript>` + output.slice(to);
  }
  return { html: output, wrapped: changes.length };
}

export async function deliverDealsDirectoryArtwork(dist) {
  const input = path.resolve(dist);
  if (!(await lstat(input)).isDirectory()) throw Error("Deals directory requires a real build root");
  const root = await realpath(input);
  const file = path.join(root,"deals/index.html");
  if (!(await lstat(file)).isFile() || await realpath(file) !== file) {
    throw Error("Deals directory artwork output must be a real contained file");
  }
  const raw = await readFile(file);
  const result = planDealsDirectoryArtwork(new TextDecoder("utf-8",{fatal:true}).decode(raw));
  if (!(await readFile(file)).equals(raw)) throw Error("Deals directory artwork input drift");
  if (result.wrapped) await writeFile(file,result.html,"utf8");
  return result.wrapped;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  deliverDealsDirectoryArtwork(process.argv[2] ?? path.join(root, "dist"))
    .then(count => console.log(`[deals-directory-art] deferred ${count} exact slots after Pagefind`))
    .catch(error => { console.error(error.message); process.exitCode = 1; });
}
