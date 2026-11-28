// Offer a same-source AVIF for two measured narrow, lower-density viewports.
// Run before compact-assets reads emitted srcsets. The original <img> stays
// byte-identical for other devices, higher densities and unsupported browsers.
import { lstat, readFile, realpath, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "parse5";

const routes = Object.freeze({
  "/guides/best-cashback-cards-uae-2026/": "guide-best-cashback-cards-uae-2026",
  "/guides/best-fuel-cards-uae-2026/": "guide-best-fuel-cards-uae-2026",
});
const sizes = "(max-width: 720px) calc(100vw - 32px), 680px";
// At the upper bound the slot is 600 CSS px, 1200 physical pixels.
// Keep the original responsive image ladder for dense phones and desktop.
const media = "(max-width: 632px) and (max-resolution: 2dppx)";
const mark = "data-dp-guide-supporting-picture";
const attr = (node,key) => node?.attrs?.find(a=>a.name===key)?.value;
const hasClass = (node,label) => attr(node,"class")?.split(/\s+/).includes(label);
function* nodes(node) {
  yield node;
  for(const child of node.childNodes ?? []) yield* nodes(child);
}
const range = n => n.sourceCodeLocation;

export function transformGuideSupportingPhoto(html,route,entry) {
  const slug = Object.hasOwn(routes,route) ? routes[route] : null;
  if (!slug || entry?.slug !== slug || entry.source !== "pexels" || entry.file !== "images/stock/"+slug+".jpg"
    || !Number.isInteger(entry.width) || entry.width <= 1200 || !Number.isInteger(entry.height) || entry.height <= 0
    || !entry.alt || !entry.photographer || !entry.licence) throw Error("Guide photo source or route drift");
  const doc = [...nodes(parse(html,{sourceCodeLocationInfo:true}))];
  const pins = doc.filter(n => n.tagName === "link" && attr(n,"rel") === "canonical");
  const photos = doc.filter(n => n.tagName === "img" && attr(n,"data-stock-slug") === slug);
  if (pins.length !== 1 || attr(pins[0],"href") !== "https://dubaipoints.ae"+route || photos.length !== 1) {
    throw Error("Guide photo canonical or asset ambiguous");
  }
  const img = photos[0];
  const wrapper = img.parentNode?.tagName === "picture" ? img.parentNode : null;
  const area = (wrapper ?? img).parentNode;
  if (!hasClass(area,"dp-reading-media") || !hasClass(area,"dp-reading-column")
      || attr(area,"data-reading-media") === undefined || attr(area,"data-reading-photo-lead") !== undefined
      || area.parentNode?.tagName !== "article" || !hasClass(area.parentNode,"dp-reading-shell")) {
    throw Error("Guide supporting image location drift; never alter the eager lead");
  }
  const old = range(img);
  if (!old || !hasClass(img,"article-hero-image") || attr(img,"data-stock-source") !== "pexels" || attr(img,"src") !== "/"+entry.file
      || attr(img,"alt") !== entry.alt || attr(img,"width") !== String(entry.width) || attr(img,"height") !== String(entry.height)
      || attr(img,"loading") !== "lazy" || attr(img,"fetchpriority") !== "low" || attr(img,"decoding") !== "async"
      || attr(img,"sizes") !== sizes || !attr(img,"srcset")?.endsWith("/"+entry.file+" "+entry.width+"w")) {
    throw Error("Guide original image geometry or native lazy identity drift");
  }
  const original = html.slice(old.startOffset,old.endOffset);
  const srcset = [400,800,960,1200].map(width => "/images/stock/compact/"+slug+"-"+width+".avif "+width+"w").join(", ");
  const replacement = '<picture '+mark+' style="display:contents"><source type="image/avif" media="'+media
    +'" srcset="'+srcset+'" sizes="'+sizes+'">'+original+'</picture>';
  if (wrapper) {
    const existing = range(wrapper);
    if (!existing || html.slice(existing.startOffset,existing.endOffset) !== replacement) throw Error("Guide picture delivery drift");
    return html;
  }
  return html.slice(0,old.startOffset)+replacement+html.slice(old.endOffset);
}

export async function addGuideSupportingPictures(dist,entries) {
  const base = await realpath(dist);
  const changes = [];
  // Verify both expected pages and source records before performing any write.
  for(const [route,slug] of Object.entries(routes)){
    const file = path.join(base,route.slice(1),"index.html");
    if (!(await lstat(file)).isFile() || await realpath(file) !== file) throw Error("Guide output file identity drift");
    const sources = entries.filter(e=>e.slug===slug);
    if (sources.length !== 1) throw Error("Guide source record is not unique");
    const html = await readFile(file,"utf8");
    changes.push({file,html,next:transformGuideSupportingPhoto(html,route,sources[0])});
  }
  for(const {file,html,next} of changes) if(next !== html) await writeFile(file,next);
}

export default function guideSupportingPhotoDelivery() {
  return {
    name:"dubaipoints-guide-supporting-photo-delivery",
    hooks:{
      "astro:build:done": async ({dir}) => {
        const manifest=JSON.parse(await readFile(new URL("../../data/stock/manifest.json",import.meta.url),"utf8"));
        await addGuideSupportingPictures(fileURLToPath(dir),manifest.entries);
      },
    },
  };
}
