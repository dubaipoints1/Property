import { cardJourneyParams } from "../lib/readerJourneyState";
import { MAX_CARD_SELECTION as MAX_CARDS, readCardSelection, setCardSelection, updateCardSelection } from "../lib/cardSelection";

// Recovers the ?cards= selection this page could never render. See the
  // note beside the frontmatter's selection block: the server read search
  // params in a static build, so they were always empty and the picker's
  // "Update comparison" button returned the same three cards every time.
  export function initialiseCardComparison(defaultSlugs = []) {
    var grid = document.getElementById("dp-compare-grid");
    var empty = document.getElementById("dp-compare-empty");
    var countEl = document.getElementById("dp-compare-count");
    var modeEl = document.getElementById("dp-compare-mode");
    var requestStatus = document.getElementById("dp-compare-request-status");
    if (!grid || !empty || !countEl || !modeEl) return;

    var cols = Array.prototype.slice.call(grid.querySelectorAll("[data-slug]"));
    var known = Object.create(null);
    cols.forEach(function (el) {
      known[el.getAttribute("data-slug")] = el;
    });
    var knownSlugs = new Set(Object.keys(known));

    var selectedOrder = [];
    var refreshPicker = function () {};
    function apply() {
      var params = new URLSearchParams(window.location.search);
      var chosen = readCardSelection(params, knownSlugs);
      var isDefault = chosen.length === 0;
      var show = isDefault ? defaultSlugs : chosen;
      // Check the requested IDs before the shared parser drops unknowns. An
      // absent or empty selection deliberately keeps the usual default view.
      var missing = params.getAll("cards").some(function (value) {
        return value.split(",").some(function (slug) { return slug !== "" && !knownSlugs.has(slug); });
      });
      if (requestStatus) {
        requestStatus.textContent = !missing ? "" : isDefault
          ? "We couldn’t match the cards in this link. Showing the default comparison instead."
          : "Some cards in this link aren’t listed. Showing the ones we could match.";
      }
      selectedOrder = show.slice();

      cols.forEach(function (el) {
        el.hidden = show.indexOf(el.getAttribute("data-slug")) < 0;
      });
      // Keep the URL, visible comparison and keyboard order in sync.
      grid.prepend.apply(grid, show.map(function (slug) { return known[slug]; }));
      // An img inside a template is inert: the browser cannot fetch every
      // card, or the default cards on a visit with an explicit selection.
      show.forEach(function (slug) {
        var template = known[slug].querySelector("[data-compare-art-template]");
        if (!template) return;
        var img = template.content.querySelector("img").cloneNode(true);
        img.addEventListener("error", function () { img.remove(); }, { once: true });
        template.replaceWith(img);
      });

      countEl.textContent = String(show.length);
      modeEl.textContent = isDefault ? "example cards" : "selected";
      grid.dataset.visibleCount = String(show.length);

      var none = show.length === 0;
      empty.hidden = !none;
      grid.hidden = none;
      if (typeof CustomEvent !== "undefined") document.dispatchEvent?.(new CustomEvent("dp:card-selection", { detail: { selected: show } }));

      // The checkboxes are server-rendered against the defaults, so they need
      // the same correction.
      var boxes = document.querySelectorAll('.dp-compare-picker-form input[name="cards"]');
      Array.prototype.forEach.call(boxes, function (box) {
        box.checked = show.indexOf(box.value) >= 0;
      });
      refreshPicker(isDefault);
    }

    // Native checkboxes remain independent. At the comparison limit,
    // prevent a fifth choice being silently discarded on submission.
    var picker = document.querySelector(".dp-compare-picker-form");
    var selection = document.getElementById("dp-compare-selection");
    if (picker && selection) {
      var boxes = Array.prototype.slice.call(picker.querySelectorAll('input[name="cards"]'));
      const filter = document.getElementById("dp-compare-filter");
      const chosen = document.getElementById("dp-compare-chosen");
      const bySlug = new Map(boxes.map(box => [box.value, box]));
      const removeChoice = (slug, index) => {
        const box = bySlug.get(slug);
        box.checked = false;
        box.dispatchEvent(new Event("change", { bubbles: true }));
        (chosen.children[index] ?? chosen.lastElementChild ?? filter).focus();
      };
      function updatePickerState(isDefault = false) {
        var selected = boxes.filter(function (box) { return box.checked; }).length;
        boxes.forEach(function (box) {
          box.disabled = !box.checked && selected >= MAX_CARDS;
        });
        if (chosen) {
          chosen.replaceChildren(...selectedOrder.map((slug, index) => {
            const label = bySlug.get(slug).closest("label").textContent.trim();
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = label;
            button.setAttribute("aria-label", "Remove " + label);
            button.addEventListener("click", () => removeChoice(slug, index));
            return button;
          }));
        }
        selection.textContent = selected + " of " + MAX_CARDS + " selected. "
          + (selected >= MAX_CARDS ? "Deselect a card to choose another."
            : selected === 0 ? "Choose a card, or update to restore the defaults."
              : isDefault ? "These are examples, not recommendations."
              : "Choose cards, then update the comparison.");
      }
      refreshPicker = updatePickerState;
      boxes.forEach(function (box) { box.addEventListener("change", function () {
        selectedOrder = selectedOrder.filter(function (slug) { return boxes.some(function (item) { return item.value === slug && item.checked; }); });
        selectedOrder = updateCardSelection(selectedOrder, box.value, box.checked, knownSlugs);
        boxes.forEach(function (item) { item.checked = selectedOrder.indexOf(item.value) >= 0; });
        updatePickerState();
      }); });
      picker.addEventListener?.("submit", function (event) {
        event.preventDefault();
        var state = setCardSelection(cardJourneyParams(new URLSearchParams(window.location.search), knownSlugs), selectedOrder, knownSlugs);
        window.location.href = "/cards/compare/" + (state.size ? "?" + state : "");
      });
      if (filter) {
        const tools = document.getElementById("dp-compare-filter-tools");
        const options = document.getElementById("dp-compare-options");
        const message = document.getElementById("dp-compare-matches");
        const clear = document.getElementById("dp-compare-filter-clear");
        const skip = document.getElementById("dp-compare-skip");
        const normalise = value => value.normalize("NFKD").toLowerCase()
          .replace(/\p{Mark}/gu, "").replace(/[^\p{Letter}\p{Number}]+/gu, " ").trim();
        const groups = [...options.querySelectorAll(".dp-compare-picker-group")].map(group => {
          const bank = group.querySelector(".dp-compare-picker-label").textContent;
          const entries = [...group.querySelectorAll("li")].map(row => ({
            row,
            text: normalise([bank, row.textContent, row.querySelector("input").value].join(" ")),
          }));
          return { group, entries };
        });
        function showMatches() {
          const query = normalise(filter.value);
          const words = query.split(" ");
          let count = 0;
          for (const { group, entries } of groups) {
            const before = count;
            for (const { row, text } of entries) {
              row.hidden = !words.every(word => text.includes(word));
              if (!row.hidden) count++;
            }
            group.hidden = count === before;
          }
          clear.hidden = !filter.value;
          options.hidden = !count;
          options.scrollTop = 0;
          message.textContent = !count ? "No cards found. Try another name or clear the search."
            : count + (count === 1 ? " card" : " cards") + (query ? " found." : " available.");
        }
        function clearSearch() {
          filter.value = "";
          showMatches();
          filter.focus();
        }
        clear.addEventListener("click", clearSearch);
        skip.addEventListener("click", () => document.getElementById("dp-compare-update").focus());
        filter.addEventListener("input", showMatches);
        filter.addEventListener("keydown", event => {
          if (event.isComposing) return;
          if (event.key === "Enter") {
            event.preventDefault();
            options.querySelector("li:not([hidden]) input:enabled")?.focus();
          } else if (event.key === "Escape" && filter.value) {
            event.preventDefault();
            clearSearch();
          }
        });
        showMatches();
        tools.hidden = false;
      }
    }
    apply();
    window.addEventListener?.("popstate", apply);
    window.addEventListener?.("pageshow", event => { if (event.persisted) apply(); });
  }
