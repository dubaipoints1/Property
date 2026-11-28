// Lift the exact, static tail of non-default Finder disclosures out of
// the cold document. The six default cards, all ranker and spend nodes,
// CSS and scripts retain their markup. No financial data is re-rendered.
import { createHash } from "node:crypto";
import { lstat, readFile, realpath, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parse, parseFragment } from "parse5";
import { finderDetailPath, MAX_FINDER_DETAIL_BYTES, SLUG } from "../../src/scripts/finderDetailFragments.mjs";

const route = "/cards/finder/";
const canonical = "https://dubaipoints.ae" + route;
const children = node => node.childNodes ?? [];
const attr = (node, name) => node?.attrs?.find(a => a.name === name)?.value;
const matches = (node, name) => attr(node,"class")?.split(/\s+/).includes(name);
function* walk(node) {
  yield node;
  for (const child of children(node)) yield* walk(child);
}
const all = (node, predicate) => [...walk(node)].filter(predicate);
function only(nodes, identity) {
  if (nodes.length !== 1) throw Error("Finder detail identity mismatch: " + identity);
  return nodes[0];
}
const element = node => !!node.tagName;

function validateTail(html) {
  const tags = all(parseFragment(html), element);
  if (!tags.length || tags.some(node => !/^(?:p|small|div|span|ul|ol|li|dl|dd|dt|details|summary|strong|em|b|i|br|a|h[2-6]|section)$/.test(node.tagName) ||
      node.attrs.some(a => /^on/i.test(a.name) || /^(?:src|srcset|srcdoc|style|data-card-value|data-finder-(?:filters|checks|ranking|match))$/.test(a.name)))) {
    throw Error("Finder detail tail contains unexpected active or stateful markup");
  }
  for (const node of tags) {
    const href = attr(node,"href");
    if (href === undefined) continue;
    const link = new URL(href,canonical);
    // Internal card links need live journey state and must stay in the shell.
    if (!/^https?:$/.test(link.protocol) || (link.origin === "https://dubaipoints.ae" && link.pathname.startsWith("/cards/"))) {
      throw Error("Finder detail tail contains an unsafe or stateful link");
    }
  }
}

export function planFinderDetails(html) {
  const document = parse(html, { sourceCodeLocationInfo: true });
  const head = only(all(document,n => n.tagName === "head"),"head");
  const body = only(all(document,n => n.tagName === "body"),"body");
  if (attr(only(all(head,n => n.tagName === "link" && attr(n,"rel") === "canonical"),"canonical"),"href") !== canonical) {
    throw Error("Finder detail identity mismatch: route");
  }
  const grid = only(all(body,n => attr(n,"id") === "finder-grid" && matches(n,"dp-finder-grid")),"grid");
  const tiles = children(grid).filter(element);
  if (tiles.length <= 6 || tiles.filter(n => attr(n,"hidden") === undefined).length !== 6 ||
      tiles.some(n => !matches(n,"dp-finder-tile"))) throw Error("Finder detail identity mismatch: six default tiles");
  const seen = new Set();
  const fragments = [];
  for (const tile of tiles) {
    const slug = attr(tile,"data-slug");
    if (!SLUG.test(slug ?? "") || seen.has(slug)) throw Error("Finder detail identity mismatch: card slug");
    seen.add(slug);
    const details = only(all(tile,n => n.tagName === "details" && matches(n,"dp-finder-card-details")),"top-level disclosure");
    const parts = children(details).filter(element);
    if (parts[0]?.tagName !== "summary" || !matches(parts[1],"dp-finder-match") ||
        !matches(parts[2],"dp-card-value-lines") || parts.length < 4 ||
        parts.some(n => attr(n,"data-finder-detail-fragment") !== undefined)) {
      throw Error("Finder detail identity mismatch: ranked and live spend slots");
    }
    if (attr(tile,"hidden") === undefined) continue;
    const from = parts[3].sourceCodeLocation?.startOffset;
    const end = parts.at(-1).sourceCodeLocation?.endOffset;
    if (!Number.isInteger(from) || !Number.isInteger(end) || from >= end ||
        !matches(parts.at(-1),"dp-eligibility") ||
        parts.slice(3).filter(n => matches(n,"dp-finder-detail-label")).length !== 2) {
      throw Error("Finder detail layout changed; review the exact static tail");
    }
    const tail = html.slice(from,end);
    validateTail(tail);
    const payload = JSON.stringify({ slug, html: tail });
    if (Buffer.byteLength(payload) > MAX_FINDER_DETAIL_BYTES) throw Error("Finder detail fragment exceeds bound");
    const hash = createHash("sha256").update(payload).digest("hex").slice(0,24);
    const href = finderDetailPath(hash);
    fragments.push({ slug, hash, href, payload, from, end });
  }
  let result = html;
  for (const part of fragments.toReversed()) {
    const placeholder = `<div hidden data-finder-detail-fragment="${part.hash}"></div>`;
    result = result.slice(0,part.from) + placeholder + result.slice(part.end);
  }
  if (!result.startsWith(html.slice(0,grid.sourceCodeLocation.startOffset)) ||
      !result.endsWith(html.slice(grid.sourceCodeLocation.endOffset))) {
    throw Error("Finder detail changed content outside the grid");
  }
  return { html: result, fragments };
}

export async function deliverFinderDetails(dist) {
  const root = path.resolve(dist);
  for (const directory of [root,path.join(root,"cards"),path.join(root,"cards/finder"),path.join(root,"_astro")]) {
    if (!(await lstat(directory)).isDirectory() || await realpath(directory) !== directory) {
      throw Error("Finder detail delivery requires a real contained build directory");
    }
  }
  const file = path.join(root,"cards/finder/index.html");
  if (!(await lstat(file)).isFile() || await realpath(file) !== file) throw Error("Finder detail source must be a real file");
  const before = await readFile(file,"utf8");
  const result = planFinderDetails(before);
  for (const fragment of result.fragments) {
    const output = path.join(root,fragment.href.slice(1));
    await writeFile(output,fragment.payload,{flag:"wx"}).catch(async error => {
      if (error.code !== "EEXIST" || !(await lstat(output)).isFile() ||
          await realpath(output) !== output || await readFile(output,"utf8") !== fragment.payload) throw error;
    });
  }
  if (await readFile(file,"utf8") !== before) throw Error("Finder detail HTML drift before write");
  await writeFile(file,result.html,"utf8");
  return { fragments: result.fragments.length, savedBodyBytes: Buffer.byteLength(before) - Buffer.byteLength(result.html) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../..");
  deliverFinderDetails(process.argv[2] ?? path.join(root,"dist"))
    .then(result => console.log("[finder-detail-delivery]",JSON.stringify(result)))
    .catch(error => { console.error("[finder-detail-delivery]",error.message); process.exitCode = 1; });
}
