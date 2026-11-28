import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { HUB_HERO_PRIMARY_SIZES, stockAvifSrcset } from "../../src/lib/stockDerivatives";

const read = (file: string) => readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");
const loader = read("public/scripts/hotel-directory-art.mjs");

test("the directory keeps its eager lead and first matching tile on the same AVIF source, and retains exact tile fallbacks", () => {
  const page = read("src/pages/hotels/index.astro");
  const hero = read("src/components/EditorialHubHero.astro");
  assert.match(page, /<EditorialHubHero primary=\{primary\} secondary=\{heroFeature\(visualProgrammes\[1\]\)\} hotelPrimaryAvif>/);
  assert.match(page, /stockPhoto && primary\?\.slug === image\.slug[\s\S]+?<HotelPhotoVariant slug=\{image\.slug\} sizes=\{HUB_HERO_PRIMARY_SIZES\}><StockImage \{\.\.\.photo\} \/><\/HotelPhotoVariant>/);
  assert.match(hero, /<HotelPhotoVariant slug=\{main\.slug\} sizes=\{HUB_HERO_PRIMARY_SIZES\}>\s*<StockImage[^>]+loading="eager"/);
  assert.match(HUB_HERO_PRIMARY_SIZES, /calc\(100vw - 32px\)/);
  assert.match(page, /stockPhoto \? \(\s*<span class="dp-hotel-tile-photo" data-hotel-tile-art>\s*<template data-hotel-tile-photo><StockImage \{\.\.\.photo\} \/><\/template>\s*<noscript><StockImage \{\.\.\.photo\} \/><\/noscript>/);
  assert.match(page, /\.dp-hotel-tile-photo \{[^}]+aspect-ratio: 16 \/ 9;[^}]+\}/);
  assert.match(page, /\.dp-hotel-tile-photo noscript \{ display: contents; \}/);
  assert.match(page, /span class="dp-hotel-tile-credit">[\s\S]+?Photo: \$\{stockPhoto.photographer\}/);
  assert.doesNotMatch(read("src/pages/hotels/[slug].astro"), /hotel-directory-art\.mjs/);
  assert.doesNotMatch(read("src/pages/airlines/index.astro"), /hotelPrimaryAvif|hotel-directory-art\.mjs/);
});

test("the three missed programme hubs, not passing Hilton, Hyatt or airline routes, opt in for licensed same-source mobile images", () => {
  const page = read("src/pages/hotels/[slug].astro");
  const layout = read("src/layouts/AirlineProgramLayout.astro");
  const variant = read("src/components/HotelPhotoVariant.astro");
  assert.match(page, /const hotelHeroAvif = \["accor-all", "ihg-one-rewards", "marriott-bonvoy"\]\.includes\(program\.id\)/);
  assert.match(layout, /section === "hotels" && hotelHeroAvif \?/);
  assert.match(layout, /<HotelPhotoVariant slug=\{hero\.slug\} sizes=\{heroSizes\}>\s*<StockImage slug=\{hero\.slug\} class="dp-prog-image" sizes=\{heroSizes\} delivery="feature" loading="eager" \/>/);
  assert.match(variant, /import\.meta\.env\.PROD && entry && \(entry\.source === "pexels" \|\| entry\.source === "unsplash"\)/);
  assert.match(variant, /<picture style="display:contents">\s*<source type="image\/avif" media="\(max-width: 600px\) and \(max-resolution: 2dppx\)" srcset=\{avif\} sizes=\{sizes\} \/>\s*<slot \/>\s*<\/picture>/);
  assert.match(variant, /\) : <slot \/>\}/);
  const manifest = JSON.parse(read("data/stock/manifest.json"));
  for (const slug of ["news-all-accor-triple-points-uae-hotels-book-by-25-october", "programme-ihg-one-rewards", "programme-marriott-bonvoy"]) {
    const entry = manifest.entries.find((e: { slug: string }) => e.slug === slug);
    assert.ok(entry);
    assert.equal(entry.source, "pexels");
    const candidate = stockAvifSrcset(entry, "feature");
    assert.ok(candidate);
    assert.equal(candidate.split(", ")[1], `/images/stock/compact/${slug}-800.avif 800w`);
    assert.equal(candidate.split(", ").at(-1), `/images/stock/compact/${slug}-1200.avif 1200w`);
  }
});

test("hotel art releases on viewport entry once, with native lazy fallback otherwise", () => {
  function scene(mode: "modern" | "fallback" | "not-directory") {
    const pending = new Set<object>();
    const released: number[] = [];
    const slots = [0,1,2,3].map(id => {
      let loaded = false;
      return { querySelector(selector: string) {
        assert.equal(selector, "template[data-hotel-tile-photo]");
        return loaded ? null : {
          content: { cloneNode(deep: boolean) { assert.ok(deep); return id; } },
          replaceWith(value: number) { assert.equal(value, id); loaded = true; released.push(id); },
        };
      } };
    });
    type Entry = { target: object; isIntersecting: boolean };
    let notify: ((entries: Entry[]) => void) | undefined;
    class Observer {
      constructor(cb: (entries: Entry[]) => void, options: unknown) { assert.equal(options, undefined); notify = cb; }
      observe(slot: object) { pending.add(slot); }
      unobserve(slot: object) { pending.delete(slot); }
    }
    const document = { querySelector(selector: string) {
      assert.equal(selector, "[data-hotel-directory-art]");
      return mode === "not-directory" ? null : { querySelectorAll(inner: string) {
        assert.equal(inner, "[data-hotel-tile-art]");
        return slots;
      } };
    } };
    runInNewContext(loader, { document, window: mode === "modern" ? { IntersectionObserver: Observer } : {}, IntersectionObserver: Observer });
    return { slots, released, pending, notify };
  }
  const modern = scene("modern");
  assert.equal(modern.pending.size, 4);
  assert.deepEqual(modern.released, []);
  modern.notify!([{target: modern.slots[0], isIntersecting: true}, {target: modern.slots[1], isIntersecting: false}]);
  modern.notify!([{target: modern.slots[0], isIntersecting: true}, {target: modern.slots[2], isIntersecting: true}]);
  assert.equal(modern.pending.size, 2);
  assert.deepEqual(modern.released, [0, 2]);
  assert.deepEqual(scene("fallback").released, [0, 1, 2, 3]);
  assert.deepEqual(scene("not-directory").released, []);
});
