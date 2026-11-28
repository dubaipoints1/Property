import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";

const read = (name: string) => readFileSync(new URL(`../../${name}`, import.meta.url), "utf8");
const loader = read("public/scripts/bank-viewport-art.mjs");

test("directory retains its eager featured mark and only defers the remaining actual marks", () => {
  const directory = read("src/pages/banks/index.astro");
  const figures = [...directory.matchAll(/<BankVisual\b[\s\S]*?\/>/g)].map(match => match[0]);
  assert.equal(figures.length, 2);
  assert.match(figures[0], /slug=\{featured\.id\}[\s\S]*loading="eager"/);
  assert.doesNotMatch(figures[0], /viewportDeferred/);
  assert.match(figures[1], /slug=\{b\.id\}[\s\S]*viewportDeferred/);
  assert.match(directory, /<ul class="intel-card-grid" data-dp-bank-artwork>/);
  const mark = read("src/components/BankVisual.astro");
  assert.match(mark, /logo && viewportDeferred \? true : undefined/);
  assert.match(mark, /const logo = mark \? \{ src: mark\.src, alt: `\$\{name\} logo`, loading, decoding: "async" as const \}/);
  assert.match(mark, /<template data-cards-art-template><img \{\.\.\.logo\} \/><\/template>\s*<noscript><img \{\.\.\.logo\} \/><\/noscript>/);
  assert.match(mark, /<span class="dp-bank-visual-name" aria-hidden="true">\{name\}<\/span>/);
});

test("only eight measured hubs share the directory module, with original image and fallback details", () => {
  const hub = read("src/pages/banks/[slug].astro");
  const match = hub.match(/const deferMeasuredHubArt = \[([\s\S]*?)\]\.includes\(Astro\.url\.pathname\)/);
  assert.ok(match);
  assert.deepEqual([...match[1].matchAll(/"(\/banks\/[^\"]+)"/g)].map(route => route[1]), [
    "/banks/adcb/", "/banks/adib/", "/banks/citi/", "/banks/dib/",
    "/banks/fab/", "/banks/hsbc/", "/banks/mashreq/", "/banks/nbf/",
  ]);
  assert.match(hub, /<div slot="cards" class="dp-bank-cards-grid" data-dp-bank-artwork=\{deferMeasuredHubArt \|\| undefined\}>/);
  assert.match(hub, /data-dp-bank-art-slot>\s*<CardsIndexDeferredArt cardSlug=\{t\.slug\} cardName=\{t\.name\} bankName=\{bank\.data\.name\} coverSize="thumb" sizes="84px" \/>/);
  assert.match(hub, /dp-bank-art-slot \{ display: block; aspect-ratio: 16 \/ 10; overflow: hidden; \}/);
  // Whitespace between these two SSR expressions adds a text byte even
  // when the shared loader is disabled for this issuer.
  assert.match(hub, /<\/script>\}\{deferMeasuredHubArt && <script is:inline type="module" src="\/scripts\/bank-viewport-art\.mjs"><\/script>\}/);
  const image = read("src/components/CardsIndexDeferredArt.astro");
  assert.match(image, /<template data-cards-art-template><CardImage \{\.\.\.props\} \/><\/template>\s*<noscript><CardImage \{\.\.\.props\} \/><\/noscript>/);
});

function scene(mode: "observer" | "legacy" | "other-route") {
  const seen: string[] = [];
  const observed = new Set<object>();
  const slots = ["visible", "offscreen", "swept"].map(id => {
    let replaced = false;
    const image = { id };
    return {
      querySelector(selector: string) {
        assert.equal(selector, "template[data-cards-art-template]");
        return replaced ? null : {
          content: { cloneNode(deep: boolean) { assert.ok(deep); return image; } },
          replaceWith(node: object) { assert.equal(node, image); replaced = true; seen.push(id); },
        };
      },
    };
  });
  type Sample = { target: object; isIntersecting: boolean; intersectionRatio: number };
  let deliver: ((samples: Sample[]) => void) | undefined;
  class Observer {
    constructor(fn: (samples: Sample[]) => void, options: { threshold: number }) {
      assert.equal(options.threshold, 0.1);
      deliver = fn;
    }
    observe(slot: object) { observed.add(slot); }
    unobserve(slot: object) { observed.delete(slot); }
  }
  const document = {
    querySelector(selector: string) {
      assert.equal(selector, "[data-dp-bank-artwork]");
      return mode === "other-route" ? null : {
        querySelectorAll(inner: string) {
          assert.equal(inner, "[data-dp-bank-art-slot]");
          return slots;
        },
      };
    },
  };
  runInNewContext(loader, { document, window: mode === "legacy" ? {} : { IntersectionObserver: Observer }, IntersectionObserver: Observer });
  return { deliver, seen, observed, slots };
}

test("reveal happens only inside the viewport, once, and fails back to native lazy loading if needed", () => {
  const current = scene("observer");
  assert.equal(current.observed.size, 3);
  assert.deepEqual(current.seen, []);
  current.deliver!([
    { target: current.slots[0], isIntersecting: true, intersectionRatio: 0.95 },
    { target: current.slots[1], isIntersecting: false, intersectionRatio: 0 },
    { target: current.slots[2], isIntersecting: true, intersectionRatio: 0.04 },
  ]);
  assert.deepEqual(current.seen, ["visible"]);
  assert.equal(current.observed.size, 2);
  current.deliver!([
    { target: current.slots[0], isIntersecting: true, intersectionRatio: 0.95 },
    { target: current.slots[1], isIntersecting: true, intersectionRatio: 0.1 },
  ]);
  assert.deepEqual(current.seen, ["visible", "offscreen"]);
  assert.equal(current.observed.size, 1);
  assert.deepEqual(scene("legacy").seen, ["visible", "offscreen", "swept"]);
  const elsewhere = scene("other-route");
  assert.equal(elsewhere.observed.size, 0);
  assert.equal(elsewhere.deliver, undefined);
});

test("ADIB hub retains the exact original fallback and its compact source is independently reproducible", () => {
  const hub = read("src/layouts/BankHubLayout.astro");
  assert.match(hub, /Astro\.url\.pathname === "\/banks\/adib\/" && slug === "adib" && mark\?\.src === "\/logos\/banks\/adib\.svg"/);
  assert.match(hub, /<picture style="display:contents">\s*<source type="image\/webp" srcset="\/logos\/banks\/compact\/adib-bank-hub\.webp" \/>\s*<img src=\{mark\.src\} alt="" loading="eager" decoding="async" \/>/);
  assert.match(read("public/logos/LICENSES.md"), /banks\/compact\/adib-bank-hub \(WebP\)/);
  const generator = fileURLToPath(new URL("../../scripts/images/build-adib-bank-hub-mark.mjs", import.meta.url));
  const result = spawnSync(process.execPath, [generator, "--check"], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), {
    width: 600, height: 120, bytes: 22388,
    sha256: "75070779ab8907a3c3d339ca900b7b11a353330274c330177f51b8b6b81c3b4a", sameVisibleRgba: true,
  });
});
