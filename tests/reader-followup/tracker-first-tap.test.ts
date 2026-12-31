import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { salaryJourneyState } from "../../src/lib/readerJourneyState";
import { TRACKER_SALARY_BANDS as BANDS } from "../../src/lib/salaryTransferTrackerBands";

// Run both sides of the handoff, with the island deliberately held in SSR
// until after the clicks. No network, timers or simulated loading delays.
const page = readFileSync("src/pages/salary-transfer/index.astro", "utf8");
const tracker = readFileSync("src/components/islands/SalaryTransferTracker.tsx", "utf8");
const capture = page.match(/<script is:inline>([^]*?)<\/script>\s*<SalaryTransferTracker\b/)?.[1];
const restore = tracker.match(/useLayoutEffect\(\(\) => \{[^]*?\}, \[\]\);/)?.[0];
assert.ok(capture && restore);
assert.match(tracker, /class="dpst-band"\s+value=\{b\.slug\}/);

test("before hydration the selected band uses the same dark-safe fill as the active slider", () => {
  assert.match(page, /astro-island\[ssr\] \.dpst-band\[aria-pressed="true"\]\) \{ background: var\(--dp-runway-solid\);/);
});

function fixture(search = "") {
  const link = new URL("https://dubaipoints.ae/salary-transfer/calculator/");
  let ssr = true;
  const root = {
    dataset: {} as Record<string, string>,
    querySelectorAll: (selector: string) => selector === ".dpst-band" ? buttons : [],
    querySelector: (selector: string) => selector === ".dpst-calc-link a" ? link : null,
  };
  const buttons = BANDS.map(({ slug }) => ({
    value: slug, pressed: "false",
    closest(selector: string): unknown {
      if (selector === ".dpst") return root;
      return ssr && selector === "astro-island[ssr] .dpst-band" ? this : null;
    },
    setAttribute(key: string, value: string) {
      assert.equal(key, "aria-pressed");
      this.pressed = value;
    },
  }));
  let click: (event: { target: unknown }) => void;
  const parentElement = {
    addEventListener(type: string, callback: typeof click) {
      assert.equal(type, "click");
      click = callback;
    },
  };
  runInNewContext(capture!, { document: { currentScript: { parentElement } }, URLSearchParams });
  function hydrate() {
    const result = { band: null as number | null, salary: undefined as number | undefined, cash: false };
    const noop = () => {};
    runInNewContext(restore!, {
      useLayoutEffect: (run: () => void) => run(), trackerRoot: { current: root },
      location: { search }, URLSearchParams, salaryJourneyState, BANDS, scope: undefined, offers: [],
      setBand: (index: number) => { result.band = index; },
      setCash: (cash: boolean) => { result.cash = cash; },
      setExactSalary: (salary?: number) => { result.salary = salary; },
      setNoCard: noop, setSharia: noop, setSort: noop, setCalculatorChoices: noop, setRestored: noop,
    });
    ssr = false;
    assert.equal(root.dataset.pendingBand, undefined);
    return result;
  }
  return { tap: (i: number) => click({ target: buttons[i] }), buttons, link, root, hydrate };
}

test("a single cold tap reaches the calculator and survives hydration exactly once", () => {
  const f = fixture();
  f.tap(2);
  assert.equal(f.buttons[2].pressed, "true");
  assert.equal(f.link.search, "?st_band=" + BANDS[2].slug);
  assert.deepEqual(f.hydrate(), { band: 2, salary: undefined, cash: false });
  f.tap(1); // after hydration the early listener must leave Preact in charge
  assert.equal(f.root.dataset.pendingBand, undefined);
});

test("early change and explicit clear override saved salary, but an untouched link restores it", () => {
  const saved = "?st_band=" + BANDS[0].slug + "&st_cash=true&st_salary=6500&unrelated=private";
  const f = fixture(saved);
  f.tap(1);
  f.tap(2);
  assert.equal(f.buttons[1].pressed, "false");
  assert.equal(f.link.search, "?st_band=" + BANDS[2].slug);
  assert.deepEqual(f.hydrate(), { band: 2, salary: undefined, cash: true });
  const cleared = fixture(saved);
  cleared.tap(2);
  cleared.tap(2);
  assert.ok(cleared.buttons.every(button => button.pressed === "false"));
  assert.equal(cleared.link.search, "");
  assert.deepEqual(cleared.hydrate(), { band: null, salary: undefined, cash: true });
  assert.deepEqual(fixture(saved).hydrate(), { band: 0, salary: 6500, cash: true });
});
