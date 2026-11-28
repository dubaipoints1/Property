import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

const read = (file: string) => readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");
const layout = read("src/layouts/ComparisonTableLayout.astro");
const moduleSource = read("public/scripts/card-category-art.mjs");

test("category art keeps exact route scope, the existing compact image slot and no-JS duplicates", () => {
  const routes = layout.match(/const viewportArtwork = \[([\s\S]*?)\]\.includes\(Astro\.url\.pathname\)/)?.[1];
  assert.deepEqual([...routes!.matchAll(/"(\/cards\/[^"]+)"/g)].map(match => match[1]),
    ["/cards/cashback/", "/cards/islamic/", "/cards/miles/"]);
  assert.match(layout, /data-dp-comparison-artwork=\{viewportArtwork \|\| undefined\}/);
  assert.match(layout, /<CompareCardArt slug=\{r\.cardSlug\} finderViewportDeferred=\{viewportArtwork\} showNoscriptArt=\{viewportArtwork\} \/>/);
  assert.match(layout, /\{viewportArtwork && <script is:inline type="module" src="\/scripts\/card-category-art\.mjs"><\/script>\}/);
  const component = read("src/components/cards/CompareCardArt.astro");
  assert.match(component, /size = "compact"/);
  assert.match(component, /<noscript><img \{\.\.\.image\} \/><\/noscript>/);
});

test("only visible scoped templates activate, once, with native lazy fallback", () => {
  type Sample = { target: object; isIntersecting: boolean; intersectionRatio: number };
  const start = (modern: boolean) => {
    let callback: ((rows: Sample[]) => void) | undefined;
    const observed = new Set<object>();
    const seen: object[] = [];
    const slots = [0, 1, 2].map((id) => {
      const image = { id };
      let present = true;
      return {
        querySelector(selector: string) {
          assert.equal(selector, "template[data-finder-art-template]");
          return present ? {
            content: { cloneNode(deep: boolean) { assert.ok(deep); return image; } },
            replaceWith(node: object) { assert.equal(node, image); present = false; seen.push(node); },
          } : null;
        },
      };
    });
    class Observer {
      constructor(next: (rows: Sample[]) => void, options: { threshold: number }) {
        assert.equal(options.threshold, 0.1);
        callback = next;
      }
      observe(slot: object) { observed.add(slot); }
      unobserve(slot: object) { observed.delete(slot); }
    }
    runInNewContext(moduleSource, {
      window: modern ? { IntersectionObserver: Observer } : {},
      IntersectionObserver: Observer,
      document: {
        querySelector(selector: string) {
          assert.equal(selector, "[data-dp-comparison-artwork]");
          return { querySelectorAll(matching: string) {
            assert.equal(matching, "[data-finder-art-viewport]");
            return slots;
          } };
        },
      },
    });
    return { callback, observed, slots, seen };
  };
  const modern = start(true);
  assert.equal(modern.observed.size, 3);
  assert.equal(modern.seen.length, 0);
  modern.callback!([
    { target: modern.slots[0], isIntersecting: true, intersectionRatio: 0.01 },
    { target: modern.slots[1], isIntersecting: true, intersectionRatio: 0.8 },
    { target: modern.slots[2], isIntersecting: false, intersectionRatio: 0 },
  ]);
  assert.deepEqual(modern.seen, [{ id: 1 }]);
  assert.equal(modern.observed.size, 2);
  modern.callback!([{ target: modern.slots[1], isIntersecting: true, intersectionRatio: 0.8 }]);
  assert.deepEqual(modern.seen, [{ id: 1 }]);
  assert.deepEqual(start(false).seen, [{ id: 0 }, { id: 1 }, { id: 2 }]);
});
