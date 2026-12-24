import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { getCardArt } from "../../src/lib/cardArt";
import { getActiveCards } from "../../src/lib/cardsData";

test("active cards have either documented responsive artwork or no public card face", async () => {
  // No quota: newly verified issuer art can replace a hold without changing the test.
  const sources = JSON.parse(readFileSync("data/card-art/sources.json", "utf8"));
  for (const { slug } of getActiveCards()) {
    const art = getCardArt(slug);
    const original = `public/images/cards/${slug}.webp`;
    const thumb = `public/images/cards/thumb/${slug}.webp`;
    if (!art) {
      assert.ok(!existsSync(original) && !existsSync(thumb), `Undocumented card face: ${slug}`);
      continue;
    }
    assert.notEqual(art.url, sources[slug]?.rejectedUrl, slug);
    const image = await sharp(original).metadata();
    assert.equal(image.format, "webp", slug);
    assert.equal(image.width, art.width, slug);
    assert.equal(image.height, art.height, slug);
    if (art.width <= 360) continue;
    const small = await sharp(thumb).metadata();
    assert.equal(small.format, "webp", slug);
    assert.equal(small.width, 360, slug);
    assert.ok(Math.abs(small.height - art.height * 360 / art.width) <= 1, slug);
  }
});

test("issuer art has an exact product path and is not reused under a different card slug", () => {
  const cards = JSON.parse(readFileSync("src/data/cards.json", "utf8"));
  const source = JSON.parse(readFileSync("data/card-art/sources.json", "utf8"));
  const manifest = JSON.parse(readFileSync("data/card-art/manifest.json", "utf8"));
  const images = new Map<string, string>();
  for (const [slug, raw] of Object.entries(manifest)) {
    const entry = raw as { file: string; url: string; page: string };
    assert.ok(Object.hasOwn(cards, slug), slug);
    assert.equal(entry.file, `images/cards/${slug}.webp`, slug);
    assert.equal(entry.url, source[slug]?.url, slug);
    assert.equal(entry.page, source[slug]?.page, slug);
    assert.equal(new URL(entry.url).protocol, "https:", slug);
    assert.equal(new URL(entry.page).protocol, "https:", slug);
    const digest = createHash("sha256").update(readFileSync(`public/${entry.file}`)).digest("hex");
    assert.ok(!images.has(digest), `${slug} would reuse identical visual bytes from ${images.get(digest)}`);
    images.set(digest, slug);
  }
});

test("NBK UAE cards use the corresponding issuer catalogue faces and a responsive derivative", async () => {
  const cards = JSON.parse(readFileSync("src/data/cards.json", "utf8"));
  const sources = JSON.parse(readFileSync("data/card-art/sources.json", "utf8"));
  const manifest = JSON.parse(readFileSync("data/card-art/manifest.json", "utf8"));
  const directory = "https://www.nbk.com/uae/personal/cards/credit-cards.html";
  for (const [tier, filename] of [
    ["classic", "NBK-Classic-Credit-Card-Thumbnail.svg"],
    ["platinum", "NBK-Visa-Platinum-Credit-Card-Thumbnail.jpg"],
  ] as const) {
    const slug = `nbk-visa-${tier}`;
    const entry = manifest[slug];
    assert.equal(cards[slug].bank, "nbk");
    assert.equal(cards[slug].network, "Visa");
    assert.equal(entry.page, directory);
    assert.equal(entry.url, sources[slug].url);
    assert.equal(new URL(entry.url).hostname, "www.nbk.com");
    assert.ok(new URL(entry.url).pathname.split("/").includes(filename), slug);
    assert.equal(sources[slug].crop, undefined, slug);
    const art = await sharp(`public/${entry.file}`).metadata();
    assert.equal(art.format, "webp");
    assert.equal(art.width, entry.width);
    assert.equal(art.height, entry.height);
    const thumb = await sharp(`public/images/cards/thumb/${slug}.webp`).metadata();
    assert.equal(thumb.format, "webp");
    assert.equal(thumb.width, 360);
    assert.ok(Math.abs(thumb.height - art.height * 360 / art.width) <= 1, slug);
  }
  // An older directory snapshot and image in a shared DAM do not prove a
  // current product-to-face association in the issuer's UAE catalogue.
  assert.equal(manifest["nbk-visa-gold"], undefined);
  assert.equal(sources["nbk-visa-gold"], undefined);
  assert.ok(!existsSync("public/images/cards/nbk-visa-gold.webp"));
  assert.ok(!existsSync("public/images/cards/thumb/nbk-visa-gold.webp"));
});
