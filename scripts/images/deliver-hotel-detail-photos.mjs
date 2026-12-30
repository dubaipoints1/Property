// Exact output-only alternative for three measured hotel leads. Editing the
// shared programme layout to add a conditional component changes Astro's
// CSS assembly even on unchanged programme pages.
import { lstat, readFile, realpath, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "parse5";

export const HOTEL_DETAIL_PHOTOS = Object.freeze({
  "/hotels/accor-all/": "news-all-accor-triple-points-uae-hotels-book-by-25-october",
  "/hotels/ihg-one-rewards/": "programme-ihg-one-rewards",
  "/hotels/marriott-bonvoy/": "programme-marriott-bonvoy",
});
const manifest = new URL("../../data/stock/manifest.json", import.meta.url);
// Programme hero: full-width below 720px, then 0.77 / 1.77 of the
// listing frame after gutters and column gap. The frame grows again at
// 1600px and reaches its maximum at 2400px. Match the original img exactly.
const sizes = "(max-width: 533px) calc(100vw - 32px), (max-width: 719px) 94vw, (max-width: 1180px) 39.2vw, (max-width: 1600px) 465px, (max-width: 2400px) calc(17.4vw + 186px), 604px";
const attr = (node, name) => node?.attrs?.find(item => item.name === name)?.value;
const hasClass = (node, name) => (attr(node, "class") ?? "").split(/\s+/).includes(name);
function* walk(node) {
  yield node;
  for (const child of node.childNodes ?? []) yield* walk(child);
}

export function wrapHotelDetailPhoto(html, route, entry) {
  if (!Object.hasOwn(HOTEL_DETAIL_PHOTOS, route)) throw Error(`Unexpected hotel photo route: ${route}`);
  const slug = HOTEL_DETAIL_PHOTOS[route];
  if (entry?.slug !== slug || entry.source !== "pexels" || entry.file !== `images/stock/${slug}.jpg`
      || !Number.isInteger(entry.width) || entry.width < 1200 || !Number.isInteger(entry.height) || entry.height <= 0) {
    throw Error(`Hotel photo manifest identity mismatch: ${route}`);
  }
  const nodes = [...walk(parse(html, { sourceCodeLocationInfo: true }))];
  const canonicals = nodes.filter(node => node.tagName === "link" && attr(node, "rel") === "canonical");
  if (canonicals.length !== 1 || canonicals[0].parentNode?.tagName !== "head"
      || attr(canonicals[0], "href") !== `https://dubaipoints.ae${route}`) throw Error(`Hotel photo canonical mismatch: ${route}`);
  const figures = nodes.filter(node => node.tagName === "figure" && hasClass(node, "dp-prog-figure"));
  const photos = nodes.filter(node => node.tagName === "img" && hasClass(node, "dp-prog-image"));
  const photo = photos[0];
  const loc = photo?.sourceCodeLocation;
  if (figures.length !== 1 || photos.length !== 1 || !loc || !attr(photo, "srcset")
      || attr(photo, "data-stock-slug") !== slug || attr(photo, "data-stock-source") !== entry.source
      || attr(photo, "src") !== "/" + entry.file || attr(photo, "alt") !== entry.alt
      || attr(photo, "width") !== String(entry.width) || attr(photo, "height") !== String(entry.height)
      || attr(photo, "sizes") !== sizes || attr(photo, "loading") !== "eager" || attr(photo, "fetchpriority") !== "high") {
    throw Error(`Hotel eager original photo mismatch: ${route}`);
  }
  const candidates = [400, 800, 960, 1200].map(width => `/images/stock/compact/${slug}-${width}.avif ${width}w`).join(", ");
  const original = html.slice(loc.startOffset, loc.endOffset);
  const wrapped = `<picture style="display:contents"><source type="image/avif" media="(max-width: 600px) and (max-resolution: 2dppx)" srcset="${candidates}" sizes="${sizes}">${original}</picture>`;
  const parent = photo.parentNode;
  if (parent === figures[0]) return html.slice(0, loc.startOffset) + wrapped + html.slice(loc.endOffset);
  const parentLoc = parent?.sourceCodeLocation;
  if (parent?.tagName === "picture" && parent.parentNode === figures[0] && parentLoc
      && html.slice(parentLoc.startOffset, parentLoc.endOffset) === wrapped) return html;
  throw Error(`Hotel photo wrapper identity mismatch: ${route}`);
}

async function regularHtml(file, root) {
  const info = await lstat(file);
  if (!info.isFile() || info.isSymbolicLink() || await realpath(file) !== file || !file.startsWith(root + path.sep)) {
    throw Error("Hotel photo input must be a regular file contained in dist");
  }
  return readFile(file, "utf8");
}

export default function hotelDetailPhotoDelivery() {
  return {
    name: "dubaipoints-hotel-detail-photos",
    hooks: {
      "astro:build:done": async ({ dir, logger }) => {
        const root = await realpath(fileURLToPath(dir));
        const entries = JSON.parse(await readFile(manifest, "utf8")).entries;
        const plans = await Promise.all(Object.entries(HOTEL_DETAIL_PHOTOS).map(async ([route, slug]) => {
          const file = path.join(root, route.slice(1), "index.html");
          const originals = entries.filter(entry => entry.slug === slug);
          if (originals.length !== 1) throw Error(`Hotel photo original must be unique: ${route}`);
          const before = await regularHtml(file, root);
          return { file, before, after: wrapHotelDetailPhoto(before, route, originals[0]) };
        }));
        for (const { file, before } of plans) {
          if (await regularHtml(file, root) !== before) throw Error("Hotel photo input drift before delivery");
        }
        for (const { file, before, after } of plans) {
          if (after !== before) await writeFile(file, after, "utf8");
        }
        logger.info(`Checked ${plans.length} exact original hotel lead photographs`);
      },
    },
  };
}
