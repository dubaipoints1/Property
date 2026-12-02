import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

const read = (file: string) => readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");
const loader = read("public/scripts/home-pick-art.mjs");

test("only the real Picks slots defer media; the hero, card details and missing disclosures are not handled by this script", () => {
  const page = read("src/pages/index.astro");
  const examples = read("src/components/HomeCardExamples.astro");
  const scope = examples.match(/<section\b[^>]*\bid="home-card-examples"[^>]*aria-labelledby="hp-cards-h">([\s\S]+?)<\/section>/)?.[1];
  assert.ok(scope);
  assert.match(scope, /\{example\.art \? \(\s*<span class="dp-home-example-art" data-home-pick-art>/);
  assert.match(scope, /class="dp-home-example-art is-missing"[^>]*>Issuer image unavailable/);
  assert.match(scope, /\{examples\.some\(example => example\.art\) && <script is:inline type="module" src="\/scripts\/home-pick-art\.mjs"><\/script>\}/);
  assert.equal(examples.split("/scripts/home-pick-art.mjs").length, 2);
  assert.doesNotMatch(page, /\/scripts\/home-pick-art\.mjs/);
  assert.match(examples, /\.dp-home-example-art noscript \{ display: contents; \}/);
});

function scene(mode: "modern" | "older" | "unrelated") {
  const calls: string[] = [];
  const pending = new Set<object>();
  const slots = ["first", "second", "third"].map(id => {
    let loaded = false;
    const image = { id };
    return { querySelector(selector: string) {
      assert.equal(selector, "template[data-home-pick-photo]");
      return loaded ? null : {
        content: { cloneNode(deep: boolean) { assert.ok(deep); return image; } },
        replaceWith(node: object) { assert.equal(node, image); loaded = true; calls.push(id); },
      };
    } };
  });
  type Sample = { target: object; isIntersecting: boolean };
  let notify: ((entries: Sample[]) => void) | undefined;
  class Observer {
    constructor(callback: (entries: Sample[]) => void, options: IntersectionObserverInit) {
      assert.equal(options.root, undefined);
      assert.equal(options.rootMargin, "96px 0px");
      notify = callback;
    }
    observe(slot: object) { pending.add(slot); }
    unobserve(slot: object) { pending.delete(slot); }
  }
  const document = { querySelector(selector: string) {
    assert.equal(selector, '[aria-labelledby="hp-cards-h"]');
    return mode === "unrelated" ? null : {
      querySelectorAll(inner: string) {
        assert.equal(inner, "[data-home-pick-art]");
        return slots;
      },
      querySelector() { return null; },
    };
  } };
  runInNewContext(loader, { document, window: mode === "modern" ? { IntersectionObserver: Observer } : {}, IntersectionObserver: Observer });
  return { calls, slots, pending, notify };
}

test("observer releases once per near-viewport slot, with native lazy art on browsers without an observer", () => {
  const modern = scene("modern");
  assert.equal(modern.pending.size, 3);
  assert.deepEqual(modern.calls, []);
  modern.notify!([{ target: modern.slots[0], isIntersecting: true }, { target: modern.slots[1], isIntersecting: false }]);
  assert.deepEqual(modern.calls, ["first"]);
  assert.equal(modern.pending.size, 2);
  modern.notify!([{ target: modern.slots[0], isIntersecting: true }, { target: modern.slots[2], isIntersecting: true }]);
  assert.deepEqual(modern.calls, ["first", "third"]);
  assert.equal(modern.pending.size, 1);
  assert.deepEqual(scene("older").calls, ["first", "second", "third"]);
  assert.deepEqual(scene("unrelated").calls, []);
});
