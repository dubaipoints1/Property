// Preserve the exact pre-index artwork. Only the measured below-fold
// issuer badges acquire a visual-range gate after Pagefind/link checks.
import { lstat, readFile, realpath, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parse, parseFragment } from "parse5";

// Source dimensions/viewBox from the unchanged approved mark; CSS draws
// each badge at 16px high with at most 90px width.
export const BADGES = new Map([
  ["/deals/adib-careem-food-30pct/", ["/logos/banks/adib.svg",270,54]],
  ["/deals/adib-lulu-thursdays-20pct/", ["/logos/banks/adib.svg",270,54]],
  ["/deals/dib-mann-marzi-15pct/", ["/logos/banks/dib-white.png",243,87]],
  ["/deals/enbd-yas-island-parks-30pct/", ["/logos/banks/emirates-nbd.png",1802,497]],
  ["/deals/fab-binsina-3pct-cashback/", ["/logos/banks/fab.svg",533.66,312.77]],
]);

const runner = "/scripts/deal-issuer-art.mjs";
const script = `<script type="module" src="${runner}"></script>`;
const fallbackStyle = '<style data-dp-deal-badge-fallback>[data-deal-issuer-art]>noscript:has(>img){display:contents}</style>';
const attr = (node,name) => node?.attrs?.find(a => a.name === name)?.value;
const cls = (node,token) => attr(node,"class")?.split(/\s+/).includes(token);
function* nodes(node) {
  yield node;
  for (const child of node.childNodes ?? []) yield* nodes(child);
}
const one = (list, name) => {
  if (list.length !== 1) throw Error(`Issuer badge identity mismatch: ${name}`);
  return list[0];
};
const marker = width => `<span data-deal-issuer-art style="display:inline-grid;inline-size:${width}px;block-size:16px">`;
function imageMarkup(image, src) {
  const el = one(parseFragment(image).childNodes ?? [], "original image");
  if (el.tagName !== "img" || attr(el,"src") !== src || !attr(el,"alt")?.trim() ||
      el.attrs.some(a => /^on/i.test(a.name) || a.name === "style" || a.name === "data-deal-issuer-art")) {
    throw Error("Issuer badge source or semantics drift");
  }
}

export function planDealIssuerBadge(html, route) {
  if (!BADGES.has(route)) throw Error("Issuer badge route outside explicit scope");
  const [src,w,h] = BADGES.get(route);
  const width = Math.ceil(Math.min(90,16 * w / h) * 100) / 100;
  const doc = parse(html, { sourceCodeLocationInfo:true });
  const all = [...nodes(doc)];
  const canonical = one(all.filter(n => n.tagName === "link" && attr(n,"rel") === "canonical"),"canonical");
  const area = one(all.filter(n => n.tagName === "div" && attr(n,"data-deal-artwork") !== undefined),"existing hero");
  const figure = one([...nodes(area)].filter(n => n.tagName === "span" && cls(n,"dp-deal-logo") && cls(n,"is-hero")),"logo plate");
  const badge = one([...nodes(figure)].filter(n => n.tagName === "span" && cls(n,"dp-deal-logo-bank")),"issuer plate");
  const children = badge.childNodes?.filter(n => n.tagName) ?? [];
  const merchant = [...nodes(figure)].filter(n => n.tagName === "img" && cls(n,"dp-deal-logo-mark"));
  const scripts = all.filter(n => n.tagName === "script" && attr(n,"src") === runner);
  const fallbackStyles = all.filter(n => n.tagName === "style" && attr(n,"data-dp-deal-badge-fallback") !== undefined);
  const moved = all.filter(n => attr(n,"data-deal-issuer-art") !== undefined);
  if (attr(canonical,"href") !== "https://dubaipoints.ae" + route || merchant.length !== 1 ||
    children.length !== 2 || children[0].tagName !== "span" || !cls(children[0],"dp-deal-logo-with")) {
    throw Error("Issuer badge route/merchant structure drift");
  }
  const target = children[1];
  const from = target.sourceCodeLocation?.startOffset;
  const to = target.sourceCodeLocation?.endOffset;
  if (!Number.isInteger(from) || !Number.isInteger(to) || from >= to) throw Error("Issuer badge source offsets missing");
  const raw = html.slice(from,to);
  if (moved.length || scripts.length || fallbackStyles.length) {
    const match = /^<template data-deal-issuer-template>([\s\S]+?)<\/template><noscript>([\s\S]+?)<\/noscript><\/span>$/
      .exec(raw.slice(marker(width).length));
    if (moved.length !== 1 || moved[0] !== target || scripts.length !== 1 || !raw.startsWith(marker(width)) ||
        !match || match[1] !== match[2] || html.slice(scripts[0].sourceCodeLocation?.startOffset,scripts[0].sourceCodeLocation?.endOffset) !== script ||
        fallbackStyles.length !== 1 || html.slice(fallbackStyles[0].sourceCodeLocation?.startOffset,fallbackStyles[0].sourceCodeLocation?.endOffset) !== fallbackStyle) {
      throw Error("Issuer badge existing delivery drift");
    }
    imageMarkup(match[1],src);
    return { html, changed:false };
  }
  imageMarkup(raw,src);
  const after = area.sourceCodeLocation?.endOffset;
  if (!Number.isInteger(after) || after < to) throw Error("Issuer badge module placement drift");
  const wrapped = `${marker(width)}<template data-deal-issuer-template>${raw}</template><noscript>${raw}</noscript></span>`;
  return { html:html.slice(0,from) + wrapped + html.slice(to,after) + fallbackStyle + script + html.slice(after), changed:true };
}

export async function deliverDealIssuerBadges(dist) {
  const input = path.resolve(dist);
  if (!(await lstat(input)).isDirectory()) throw Error("Issuer badge dist must be a real directory");
  const root = await realpath(input);
  const regular = async relative => {
    const file = path.join(root,relative);
    if (!(await lstat(file)).isFile() || await realpath(file) !== file) throw Error("Issuer badge output path drift");
    return file;
  };
  await regular(runner.slice(1));
  const pending = [];
  for (const [route,[src]] of BADGES) {
    await regular(src.slice(1));
    const file = await regular(route.slice(1) + "index.html");
    const raw = await readFile(file);
    const plan = planDealIssuerBadge(new TextDecoder("utf-8",{fatal:true}).decode(raw),route);
    pending.push({ file, raw, plan });
  }
  for (const p of pending) if (!(await readFile(p.file)).equals(p.raw)) throw Error("Issuer badge input drift");
  for (const p of pending) if (p.plan.changed) await writeFile(p.file,p.plan.html,"utf8");
  return pending.filter(p => p.plan.changed).length;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../..");
  deliverDealIssuerBadges(process.argv[2] ?? path.join(root,"dist"))
    .then(count => console.log(`[deals-issuer-badge] deferred ${count} exact badge images`))
    .catch(error => { console.error(error.message); process.exitCode = 1; });
}
