import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

const read = (name: string) => readFileSync(new URL(`../../${name}`, import.meta.url), "utf8");

test("only the Airlines programme rail opts in, with the same featured photo, link, and credit paths", () => {
  const page = read("src/pages/airlines/index.astro");
  const scope = page.match(/<div data-runway-programme-rail>([\s\S]*?)<\/EditorialRail>/)?.[1];
  assert.ok(scope);
  assert.match(scope, /<EditorialRail id="airline-programmes" heading="Explore programmes" class="airlines-group">/);
  assert.match(scope, /<a href=\{`\/airlines\/\$\{p\.id\}\/`\} class="intel-card">/);
  assert.match(scope, /<AirlineRailArt[\s\S]*slug=\{`programme-\$\{p\.id\}`\}[\s\S]*class="intel-card-image"[\s\S]*sizes="\(max-width: 640px\) min\(76vw, 290px\), \(max-width: 1023px\) 45vw, 270px"/);
  assert.match(scope, /<\/a>\s*<ImageCredit slug=\{`programme-\$\{p\.id\}`\} class="dp-runway-tile-credit" \/>/);
  assert.doesNotMatch(scope, /<script\b/);
  assert.match(page, /<\/EditorialRail>\s*<script is:inline type="module" src="\/scripts\/airline-rail-art\.mjs"><\/script>/);
  assert.match(page, /<EditorialHubHero\s+primary=\{runwayFeatured && featuredPhoto/);
  assert.match(page, /<StockImage\s+slug=\{`programme-\$\{featured\.id\}`\}[\s\S]*?loading="eager"/);
  assert.doesNotMatch(read("src/pages/airlines/[slug].astro"), /AirlineRailArt|airline-rail-art\.mjs/);
  assert.doesNotMatch(read("src/pages/hotels/index.astro"), /AirlineRailArt|airline-rail-art\.mjs/);
  const component = read("src/components/AirlineRailArt.astro");
  assert.match(component, /const deferPhoto = stock\?\.source === "pexels" \|\| stock\?\.source === "unsplash";/);
  assert.match(component, /<template data-airline-photo><StockImage \{\.\.\.props\} \/><\/template>\s*<noscript><StockImage \{\.\.\.props\} \/><\/noscript>/);
  assert.match(component, /\) : <StockImage \{\.\.\.props\} \/>\}/);
  assert.match(component, /inline-size: 100%; aspect-ratio: 3 \/ 2/);
  const sharedRail = read("src/components/EditorialRail.astro");
  assert.match(sharedRail, /data-editorial-track tabindex="0"/);
  assert.match(sharedRail, /scroll-snap-type: inline proximity/);
});

function setup(mode: "modern" | "legacy" | "unrelated") {
  const seen: string[] = [];
  const observed = new Set<object>();
  const slots = ["above fold", "below fold", "to the right"].map(id => {
    let revealed = false;
    const original = { id };
    return {
      querySelector(selector: string) {
        assert.equal(selector, "template[data-airline-photo]");
        return revealed ? null : {
          content: { cloneNode(deep: boolean) { assert.ok(deep); return original; } },
          replaceWith(item: object) { assert.equal(item, original); revealed = true; seen.push(id); },
        };
      },
    };
  });
  type Entry = { target: object; isIntersecting: boolean; intersectionRatio: number };
  let fire: ((entries: Entry[]) => void) | undefined;
  class Observer {
    constructor(callback: (entries: Entry[]) => void, options: IntersectionObserverInit) {
      assert.equal(options.threshold, 0.1);
      assert.equal(options.root, undefined);
      assert.equal(options.rootMargin, undefined);
      fire = callback;
    }
    observe(target: object) { observed.add(target); }
    unobserve(target: object) { observed.delete(target); }
  }
  const document = {
    querySelector(selector: string) {
      assert.equal(selector, "[data-runway-programme-rail]");
      return mode === "unrelated" ? null : {
        querySelectorAll(inner: string) { assert.equal(inner, "[data-airline-rail-art]"); return slots; },
      };
    },
  };
  runInNewContext(read("public/scripts/airline-rail-art.mjs"), {
    window: mode === "modern" ? { IntersectionObserver: Observer } : {}, document, IntersectionObserver: Observer,
  });
  return { seen, observed, fire, slots };
}

test("the viewport observer reveals original art once without changing rail focus or scrolling", () => {
  const current = setup("modern");
  assert.equal(current.observed.size, 3);
  assert.deepEqual(current.seen, []);
  current.fire!([
    { target: current.slots[0], isIntersecting: true, intersectionRatio: 0.6 },
    { target: current.slots[1], isIntersecting: false, intersectionRatio: 0 },
    { target: current.slots[2], isIntersecting: true, intersectionRatio: 0.05 },
  ]);
  assert.deepEqual(current.seen, ["above fold"]);
  current.fire!([
    { target: current.slots[0], isIntersecting: true, intersectionRatio: 1 },
    { target: current.slots[2], isIntersecting: true, intersectionRatio: 0.1 },
  ]);
  assert.deepEqual(current.seen, ["above fold", "to the right"]);
  assert.equal(current.observed.size, 1);
  assert.deepEqual(setup("legacy").seen, ["above fold", "below fold", "to the right"]);
  assert.deepEqual(setup("unrelated").seen, []);
});
