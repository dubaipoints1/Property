// Generate delivery copies only for URLs emitted in the static build.
// Originals and their licence records stay in public/ and are never edited.
import { mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import dealHeroDelivery from "../../data/deal-hero-delivery.json" with { type: "json" };

const project = new URL("../../", import.meta.url);
const compactUrl = /\/(images\/(?:stock|ai)\/compact\/[a-z0-9-]+-(?:240|400|800|960)\.webp|images\/(?:stock|ai)\/compact\/[a-z0-9-]+-\d+\.avif|images\/cards\/compact\/[a-z0-9-]+-720\.webp|logos\/(?:partners|banks)\/compact\/[a-z0-9-]+-(?:192|360|400)\.png|logos\/partners\/compact\/[a-z0-9-]+-\d+\.webp)(?=[ ,"'&<])/g;
const AVIF_WIDTHS = new Set([400, 800, 960, 1200, 1365]);
// Limit the exception to the measured News lead at phone density. Keep the
// original, fallback, colour sampling and all other AVIF candidates intact.
const TROLLEY_PHONE = "images/stock/compact/news-dib-consumer-cashback-grocery-school-fee-caps-cut-10-october-800.avif";
const extraHeroPNGs = new Set(Object.values(dealHeroDelivery.routes)
  .flatMap(policy => policy.merchant && policy.extraPng ? [policy.merchant] : []));

export function referencedCompactAssets(html) {
  return Array.from(html.matchAll(compactUrl), (match) => match[1]);
}

async function collectHtml(dir, assets) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const location = path.join(dir, entry.name);
    if (entry.isDirectory()) await collectHtml(location, assets);
    else if (entry.isFile() && entry.name.endsWith(".html")) {
      for (const src of referencedCompactAssets(await readFile(location, "utf8"))) assets.add(src);
    }
  }
}

export function assetJob(asset, entries, cardArt = new Map()) {
  const avif = /^(images\/(?:stock|ai))\/compact\/([a-z0-9-]+)-(\d+)\.avif$/.exec(asset);
  if (avif) {
    const [, dir, slug, widthString] = avif;
    const width = Number(widthString);
    const entry = entries.get(slug);
    if (!AVIF_WIDTHS.has(width) || String(width) !== widthString) throw Error(`Unsupported AVIF candidate width for /${asset}`);
    if (!entry || entry.slug !== slug || path.posix.dirname(entry.file) !== dir
      || !new RegExp(`^${slug}\\.(?:jpe?g|png|webp|avif)$`).test(path.posix.basename(entry.file))
      || !Number.isInteger(entry.width) || entry.width < width || (width === 1365 && entry.width !== width)) {
      throw Error(`No eligible manifest original for AVIF /${asset}`);
    }
    return { source: entry.file, width, format: "avif" };
  }
  const photo = /^(images\/(?:stock|ai))\/compact\/([a-z0-9-]+)-(240|400|800|960)\.webp$/.exec(asset);
  if (photo) {
    const [, dir, slug, widthString] = photo;
    const entry = entries.get(slug);
    const width = Number(widthString);
    if (!entry || path.posix.dirname(entry.file) !== dir || entry.width <= width) {
      throw Error(`No eligible manifest original for /${asset}`);
    }
    return { source: entry.file, width };
  }
  const card = /^images\/cards\/compact\/([a-z0-9-]+)-720\.webp$/.exec(asset);
  if (card) {
    const entry = cardArt.get(card[1]);
    if (!entry || entry.file !== `images/cards/${card[1]}.webp` || entry.width <= 720) {
      throw Error(`No eligible card-art manifest original for /${asset}`);
    }
    return { source: entry.file, width: 720 };
  }
  const logo = /^logos\/(partners|banks)\/compact\/([a-z0-9-]+)-(192|360)\.png$/.exec(asset);
  if (logo && (logo[1] === "partners" || logo[3] === "192")) {
    return { source: `logos/${logo[1]}/${logo[2]}.png`, width: Number(logo[3]), logo: true };
  }
  const hero = /^logos\/partners\/compact\/([a-z0-9-]+)-(\d+)\.(png|webp)$/.exec(asset);
  if (hero) {
    const [, name, widthString, format] = hero;
    const width = Number(widthString);
    if (String(width) === widthString && (
      (format === "png" && width === dealHeroDelivery.extraPngWidth && extraHeroPNGs.has(name)) ||
      (format === "webp" && Object.hasOwn(dealHeroDelivery.losslessWebp, name) && dealHeroDelivery.losslessWebp[name].includes(width))
    )) return { source: `logos/partners/${name}.png`, width, logo: true, ...(format === "webp" ? { format: "lossless-webp" } : {}) };
  }
  throw Error(`Unexpected compact asset /${asset}`);
}

export default function compactAssets() {
  return {
    name: "dubaipoints-compact-assets",
    hooks: {
      "astro:build:done": async ({ dir, logger }) => {
        const dist = fileURLToPath(dir);
        const assets = new Set();
        await collectHtml(dist, assets);
        if (!assets.size) return;
        const manifest = JSON.parse(await readFile(new URL("data/stock/manifest.json", project), "utf8"));
        const entries = new Map(manifest.entries.map((entry) => [entry.slug, entry]));
        const cardManifest = JSON.parse(await readFile(new URL("data/card-art/manifest.json", project), "utf8"));
        const cardArt = new Map(Object.entries(cardManifest));
        const pending = Array.from(assets).sort();
        const publicDir = fileURLToPath(new URL("public/", project));
        let bytes = 0;
        await Promise.all(Array.from({ length: 3 }, async () => {
          for (let asset; (asset = pending.shift()) !== undefined;) {
            const job = assetJob(asset, entries, cardArt);
            const output = path.join(dist, asset);
            await mkdir(path.dirname(output), { recursive: true });
            let pipeline = sharp(path.join(publicDir, job.source));
            if (job.format === "avif") {
              pipeline = pipeline.rotate().resize({ width: job.width, withoutEnlargement: true });
              pipeline = asset === TROLLEY_PHONE
                ? pipeline.avif({ quality: 45, effort: 6, chromaSubsampling: "4:4:4" })
                : pipeline.avif({ quality: 50, effort: 6, chromaSubsampling: "4:4:4" });
            } else if (job.logo) {
              // Resize the approved artwork only, retaining proportions
              // and alpha with lossless encoding in the original format.
              pipeline = pipeline.resize({ width: job.width, withoutEnlargement: true });
              pipeline = job.format === "lossless-webp"
                ? pipeline.webp({ lossless: true, effort: 6 })
                : pipeline.png({ compressionLevel: 9 });
            } else {
              pipeline = pipeline.rotate().resize({ width: job.width, withoutEnlargement: true })
                .webp({ quality: 72, effort: 5 });
            }
            const info = await pipeline.toFile(output);
            if (info.width !== job.width) throw Error(`Incorrect srcset width for /${asset}`);
            bytes += info.size;
          }
        }));
        logger.info(`Generated ${assets.size} local delivery images (${Math.round(bytes / 1024)} KB in build)`);
      },
    },
  };
}
