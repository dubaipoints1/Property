import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

const read = (file: string) => readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");
const delivery = read("src/components/HomeEditionPicture.astro");
const photo = read("src/components/HomeEditionPhoto.astro");
const edition = read("src/components/HomePhotoEdition.astro");
const loader = read("public/scripts/home-feature-photo.mjs");

test("the phone AVIF cover reuses only same-photo 400/800w candidates; wide and non-AVIF delivery remain", () => {
  assert.match(delivery, /avif\?\.split\(", "\)\.filter\(candidate => \/ \(\?:400\|800\)w\$\//);
  assert.match(delivery, /<source type="image\/avif" media="\(max-width: 480px\)" srcset=\{phoneAvif\} sizes=\{sizes\}/);
  assert.match(delivery, /<source type="image\/avif" srcset=\{avif\} sizes=\{sizes\}/);
  assert.match(delivery, /<StockImage slug=\{photo\.slug\} delivery="feature" sizes=\{sizes\} loading=\{priority \? "eager" : "lazy"\}/);
  assert.match(edition, /<HomeEditionPhoto slug=\{lead\.photo\} sizes=\{leadSizes\} caption=\{lead\.caption\} priority \/>/);
});

test("only the programme slots are inert before scroll, with identical real-photo no-script fallback and persistent credits", () => {
  assert.equal((edition.match(/<HomeEditionPhoto[^>]+\bnearViewport\b/g) ?? []).length, 1);
  assert.match(edition, /<HomeEditionPhoto slug=\{entry\.slug\} sizes=\{programmesSizes\} caption=\{entry\.caption\} nearViewport \/>/);
  assert.match(edition, /<script is:inline type="module" src="\/scripts\/home-feature-photo\.mjs"><\/script>/);
  const template = photo.match(/<template data-home-edition-picture>([^\n]+)<\/template>/)?.[1];
  assert.ok(template);
  assert.equal(photo.match(/<noscript>([^\n]+)<\/noscript>/)?.[1], template);
  assert.match(photo, /nearViewport && !priority/);
  assert.match(photo, /<\/div> : <HomeEditionPicture[^>]+>\}\s*<figcaption>\{caption[^<]+<span>[^<]+<\/span>\}\{press[\s\S]*?Minor Hotels<\/a>[\s\S]*?: <ImageCredit slug=\{slug\}/);
});

function scene(observerAvailable: boolean) {
  const released: string[] = [];
  const observed = new Set<object>();
  let notify: ((entries: { target: object; isIntersecting: boolean }[]) => void) | undefined;
  const slot = (name: string, selector: string) => {
    let revealed = false;
    const result = {
      retired: false,
      onError: undefined as (() => void) | undefined,
      remove() { this.retired = true; },
      querySelector(query: string) {
        assert.equal(query, selector);
        return revealed ? null : {
          content: { cloneNode(deep: boolean) {
            assert.equal(deep, true);
            return { querySelector(query: string) {
              assert.equal(query, "img");
              return { addEventListener(event: string, cb: () => void) { assert.equal(event, "error"); result.onError = cb; } };
            } };
          } },
          replaceWith() { revealed = true; released.push(name); },
        };
      },
    };
    return result;
  };
  const legacy = slot("legacy", "template[data-home-quadrant-image]");
  const first = slot("etihad", "template[data-home-edition-picture]");
  const second = slot("hilton", "template[data-home-edition-picture]");
  class Observer {
    constructor(callback: typeof notify, options: { rootMargin: string }) {
      notify = callback;
      assert.equal(options.rootMargin, "96px 0px");
    }
    observe(target: object) { observed.add(target); }
    unobserve(target: object) { observed.delete(target); }
  }
  const document = {
    querySelectorAll(query: string) {
      if (query.includes("[data-home-quadrant-photo]")) return [legacy];
      assert.equal(query, "[data-home-photo-edition] [data-home-edition-deferred]");
      return [first, second];
    },
  };
  runInNewContext(loader, { document, window: observerAvailable ? { IntersectionObserver: Observer } : {}, IntersectionObserver: Observer });
  return { notify, observed, released, legacy, first, second };
}

test("near-viewport reveal fires once per image, retains edition credits, and falls back on older JS browsers", () => {
  const observed = scene(true);
  assert.deepEqual(observed.released, []);
  assert.equal(observed.observed.size, 3);
  observed.notify!([{ target: observed.first, isIntersecting: false }]);
  assert.deepEqual(observed.released, []);
  observed.notify!([{ target: observed.first, isIntersecting: true }, { target: observed.legacy, isIntersecting: true }]);
  observed.notify!([{ target: observed.first, isIntersecting: true }]);
  assert.deepEqual(observed.released, ["etihad", "legacy"]);
  assert.equal(observed.observed.size, 1);
  assert.equal(observed.first.retired, false);
  assert.equal(observed.first.onError, undefined);
  observed.legacy.onError!();
  assert.equal(observed.legacy.retired, true);
  assert.deepEqual(scene(false).released, ["legacy", "etihad", "hilton"]);
});
