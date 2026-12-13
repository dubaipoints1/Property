import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { cardJourneyParams } from "../../src/lib/readerJourneyState";
import { MAX_CARD_SELECTION, readCardSelection, setCardSelection, updateCardSelection } from "../../src/lib/cardSelection";

// Exercise the actual controller including the case where a reader filters
// away a selected card and removes it without leaving the filtered group.
test("Compare filters locally by bank or card and preserves deliberate choices", () => {
  let focused: Control | undefined;
  class Control extends EventTarget {
    hidden = false;
    disabled = false;
    checked = false;
    textContent = "";
    attributes = new Map<string, string>();
    children: Control[] = [];
    constructor(public value = "") { super(); }
    focus() { focused = this; }
    replaceChildren(...nodes: Control[]) { this.children = nodes; }
    get lastElementChild() { return this.children.at(-1); }
    setAttribute(name: string, value: string) { this.attributes.set(name, value); }
    closest() { return this; }
    querySelector() { return this; }
    fire(type: string, key = "") {
      const event = Object.assign(new Event(type, { cancelable: true }), { key });
      this.dispatchEvent(event);
      return event;
    }
  }
  const boxes = ["skywards", "travel", "cashback", "barca-rewards", "plus"].map(slug => new Control(slug));
  const columns = boxes.map(box => ({
    getAttribute: () => box.value, querySelector: () => null,
  }));
  const groups = ["National Bank", "Islamic Bank"].map((name, i) => ({
    hidden: false,
    querySelector: () => ({ textContent: name }),
    querySelectorAll: () => i === 0 ? boxes.slice(0, 2) : boxes.slice(2),
  }));
  boxes.forEach((box, i) => { box.textContent = ["Skywards", "Travel", "Cashback", "Barça Rewards", "Plus"][i]; });
  const picker = Object.assign(new Control(), { querySelectorAll: () => boxes });
  const chosen = new Control(), filter = new Control(), matches = new Control(), selection = new Control();
  const options = {
    hidden: false,
    querySelectorAll: () => groups,
    querySelector: () => boxes.find(box => !box.hidden && !box.disabled),
  };
  const elements = new Map<string, object>([
    ["grid", { dataset: {}, querySelectorAll: () => columns, prepend() {} }],
    ["empty", new Control()], ["count", new Control()], ["mode", new Control()],
    ["filter", filter], ["chosen", chosen], ["selection", selection],
    ["filter-tools", new Control()], ["filter-clear", new Control()], ["skip", new Control()],
    ["matches", matches], ["options", options],
  ]);
  const location = { search: "", href: "" };
  const handlers = new Map<string, () => void>();
  const controller = readFileSync("src/scripts/cardComparison.mjs", "utf8")
    .replace(/^import .*;\n/gm, "").replace("export function", "function");
  runInNewContext(controller + '\ninitialiseCardComparison(["skywards", "travel", "cashback"]);', {
    Event, URLSearchParams, MAX_CARDS: MAX_CARD_SELECTION, cardJourneyParams, readCardSelection, setCardSelection, updateCardSelection,
    window: { location, addEventListener: (type: string, fn: () => void) => handlers.set(type, fn) },
    document: {
      getElementById: (id: string) => elements.get(id.slice("dp-compare-".length)),
      createElement: () => new Control(), querySelector: () => picker, querySelectorAll: () => boxes,
    },
  });
  assert.match(selection.textContent, /examples, not recommendations/);
  const query = (value: string) => { filter.value = value; filter.fire("input"); };
  query("Barca Islamic");
  assert.equal(groups[0].hidden, true);
  assert.equal(groups[1].hidden, false);
  assert.match(matches.textContent, /^1 card found/);
  assert.equal(filter.fire("keydown", "Enter").defaultPrevented, true);
  assert.equal(focused, boxes[3]);
  boxes[3].checked = true;
  boxes[3].fire("change");
  assert.equal(boxes[4].disabled, true);
  query("missing");
  assert.match(matches.textContent, /No cards found/);
  assert.equal(options.hidden, true);
  assert.equal(chosen.children.length, 4);
  assert.equal(chosen.children[0].attributes.get("aria-label"), "Remove Skywards");
  chosen.children[0].fire("click");
  assert.equal(boxes[0].checked, false);
  assert.equal(boxes[4].disabled, false);
  assert.equal(focused, chosen.children[0]);
  assert.equal(filter.fire("keydown", "Escape").defaultPrevented, true);
  assert.equal(filter.value, "");
  assert.equal(options.hidden, false);
  query("National");
  assert.match(matches.textContent, /^2 cards found/);
  picker.fire("submit");
  assert.equal(location.href, "/cards/compare/?cards=travel%2Ccashback%2Cbarca-rewards");
  location.search = "?cards=plus,cashback";
  handlers.get("popstate")!();
  assert.deepEqual(chosen.children.map(el => el.textContent), ["Plus", "Cashback"]);
});
