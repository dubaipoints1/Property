import { cardFinderState, cardJourneyParams } from "../lib/readerJourneyState";
import { compareKnownAnnualFees } from "../lib/cardFeeProvenance";
import { hasCurrentApplicationProfile } from "../lib/cardAvailability";
import { finderSalaryPins } from "../lib/finderSalaryPins";

// Build-time copy only: name a single unresolved condition, never infer
// a restriction from the absence of evidence or expose held field values.
export function finderEligibilityPrompt(card) {
  if (!Number.isFinite(card.eligibility.minSalary) || card._provenance?.eligibility === "needs-review") return;
  const held = Object.keys(card._provenance ?? {}).filter(key =>
    key.startsWith("eligibility.") && card._provenance[key] === "needs-review");
  if (held.length !== 1) return;
  if (held[0] === "eligibility.salaryTransferRequired") {
    if (card.slug === "emirates-nbd-duo") return "Abu Dhabi residents only. Check the salary transfer terms";
    if (card.slug === "emirates-nbd-u-by-emaar-infinite-emiratis") return "Emirati variant. Check the salary transfer terms";
    if (card.slug === "emirates-nbd-marriott-bonvoy-world" || card.slug === "emirates-nbd-voyager-world") {
      return "Bank page and image text disagree. Confirm the minimum and salary transfer terms";
    }
  }
  if (held[0] === "eligibility.salaryTransferRequired") return "Check whether salary transfer is required";
  if (held[0] === "eligibility.employmentTypes") return "Check which employment types qualify";
}

// Reference-only amounts must still match the reviewed product, source and
// exact published threshold. A new slug, source or amount requires a new review.
// Never promote a reference to a salary match or infer the held condition.
export function finderReferenceMinimum(card) {
  const { minSalary: amount, invitationOnly, residencyRequired, employmentTypes, salaryTransferRequired } = card.eligibility;
  if (!hasCurrentApplicationProfile(card) || invitationOnly || residencyRequired !== true
    || !Number.isSafeInteger(amount) || amount <= 0 || !finderEligibilityPrompt(card)) return;
  const pin = finderSalaryPins[card.slug];
  // Skywards Infinite was read via the bank's quick-search link. The stored
  // product source is the same URL without that presentation parameter.
  if (!pin?.sourceUrl || !card.sources?.includes(pin.sourceUrl.replace(/\?source=quick-search$/, ""))
    || card._provenance?.sources === "needs-review") return;
  const salary = amount.toLocaleString("en-US");
  if (card.bank === "emirates-nbd" && pin.rawText === "Minimum salary: AED " + salary
    && employmentTypes?.includes("salaried")
    && card._provenance?.["eligibility.salaryTransferRequired"] === "needs-review"
    && ["editor-confirmed", "editor-corrected"].includes(card._provenance?.eligibility)) return amount;
  const scope = card.slug === "hsbc-cash-plus" ? "HSBC Cash+ Credit Card"
    : card.slug === "hsbc-skywards-infinite" ? "HSBC Emirates Skywards Infinite Credit Card" : undefined;
  if (card.bank !== "hsbc" || !scope || salaryTransferRequired !== false
    || pin.rawText.toLowerCase() !== "  * earn at least aed " + salary + " a month"
    || card._provenance?.eligibility !== "scraped"
    || card._provenance?.["eligibility.employmentTypes"] !== "needs-review") return;
  const evidence = card._fieldEvidence?.eligibility?.filter(pin =>
    pin.parserId === "hsbc/kfs-named-salary/v1" && pin.productScope === scope && pin.unit === "AED"
    && pin.sourceUrl === "https://www.hsbc.ae/content/dam/hsbc/ae/docs/en/cards/kfs-credit-cards.pdf");
  if (evidence?.length === 1 && card.sources.includes(evidence[0].sourceUrl)
    && evidence[0].rawText?.includes("minimum monthly salary of AED " + salary + ".")) return amount;
}

// Filter before ordering. Only matching cards enter the automatic comparison.
  export function initialiseCardFinder() {
    var idxEl = document.getElementById("finder-card-index");
    if (!idxEl) return;
    var CARDS = JSON.parse(idxEl.textContent || "[]");

    var grid = document.getElementById("finder-grid");
    var count = document.getElementById("finder-count");
    var mode = document.getElementById("finder-mode");
    var empty = document.getElementById("finder-empty");
    var moreResults = document.getElementById("finder-load-more");
    var quick = document.getElementById("finder-quick");
    if (!grid || !count || !mode || !empty) return;

    // A query-string value that is not one of the offered options used to
    // reach the filter unchanged: /cards/finder/?network=visa (lowercase)
    // matched no card, so the reader saw an empty result set while the
    // control still read "Any" and nothing on the page explained why.
    // An unrecognised value now falls back to the default, which is what
    // the control shows.
    var optEl = document.getElementById("finder-options");
    var OPTIONS = JSON.parse((optEl && optEl.textContent) || "{}");
    function readParams() {
      return cardFinderState(new URLSearchParams(window.location.search));
    }

    function feeMatches(annualFee, bucket) {
      if (bucket === "any") return true;
      if (!Number.isFinite(annualFee) || annualFee < 0) return false;
      if (bucket === "free") return annualFee === 0;
      if (bucket === "under-500") return annualFee < 500;
      if (bucket === "under-1000") return annualFee < 1000;
      return true;
    }

    function spendBasis(rates, key, evidence) {
      // A held category is not an absent category: do not replace its
      // unknown conditions with a guessed universal base-rate fallback.
      if (key !== "general" && evidence.pendingEarnKeys?.includes(key)) {
        return { key: key, value: null };
      }
      if (key !== "general" && Number.isFinite(rates[key]) && evidence.earnLabels[key]) {
        return { key: key, value: rates[key] };
      }
      return { key: "everythingElse", value: evidence.fallbackPending || !Number.isFinite(rates.everythingElse) || !evidence.earnLabels.everythingElse ? null : rates.everythingElse };
    }

    function matchesPreference(card, prefer) {
      if (prefer === "none") return true;
      if (prefer === "lounges") return card.hasLounge;
      if (prefer === "status") return card.hasStatus;
      return card.evidence.rewardPreference === prefer;
    }

    var batchSize = 6;
    var shown = 0;
    function apply(expand = false) {
      var p = readParams();
      var hasSalary = !isNaN(p.salary) && p.salary > 0;

      var reference = document.getElementById("finder-reference");
      var thresholds = new Set();
      var alternatives = document.getElementById("finder-alternatives");
      var outsideSalary = new Set();
      var ranked = CARDS.filter(function (c) {
        if (!matchesPreference(c, p.prefer)) return false;
        if (p.network !== "any" && !c.network.split(" + ").includes(p.network)) return false;
        if (!feeMatches(c.annualFee, p.fee)) return false;
        // Invitation-only products enter the shortlist only on opt-in.
        if (!p.includeInviteOnly && c.invitationOnly) return false;
        if (c.discontinued) return false;
        if (hasSalary && (!c.eligibleForSalaryFilter || !Number.isFinite(c.minSalary))) {
          // Reference only. Never enter the grid, counts or automatic Compare.
          if (c.eligibilityPrompt && !c.invitationOnly && !c.evidence.salaryPending
            && Number.isFinite(c.referenceMinimum) && c.referenceMinimum > 0 && c.referenceMinimum <= p.salary) {
            thresholds.add(c.slug);
          } else if (!c.invitationOnly && !c.eligibleForSalaryFilter && c.evidence.salaryPending) {
            // The separate, build-reviewed list never uses salary as a cutoff.
            outsideSalary.add(c.slug);
          }
          return false;
        }
        if (hasSalary && c.minSalary > p.salary) return false;
        return true;
      })
        .map(function (c) {
          var basis = spendBasis(c.earnRates, p.spend, c.evidence);
          return {
            slug: c.slug,
            invitationOnly: c.invitationOnly,
            card: c,
            basis: basis,
            // Compare coverage, never the magnitude of points, miles and
            // percentages with different units and spend denominators.
            coverage: basis.value === null ? 2 : basis.key === "everythingElse" ? 1 : 0,
            annualFee: c.annualFee,
          };
        })
        .sort(function (a, b) {
          return a.coverage - b.coverage || compareKnownAnnualFees(a.annualFee, b.annualFee);
        });

      if (reference && !expand) {
        reference.open = false;
        reference.hidden = thresholds.size === 0;
        reference.querySelector("[data-reference-count]").textContent = String(thresholds.size);
        reference.querySelectorAll("[data-reference-card]").forEach(function (row) {
          row.hidden = !thresholds.has(row.dataset.referenceCard);
        });
      }
      if (alternatives && !expand) {
        alternatives.open = false;
        alternatives.hidden = true;
        alternatives.querySelectorAll("[data-alternative-card]").forEach(function (row) {
          row.hidden = !outsideSalary.has(row.dataset.alternativeCard);
          if (!row.hidden) alternatives.hidden = false;
        });
      }
      var start = expand ? shown : 0;
      var top = ranked.slice(0, start + batchSize);
      var topSlugs = top.map(function (r) {
        return r.slug;
      });
      var bySlug = new Map();
      grid.querySelectorAll(".dp-finder-tile[data-slug]").forEach(function (tile) {
        bySlug.set(tile.getAttribute("data-slug"), tile);
        if (!expand) tile.hidden = true;
      });
      var preferenceLabel = OPTIONS.preferLabels[p.prefer];
      var spendLabel = p.spend === "general" ? "general spending" : OPTIONS.spendLabels[p.spend].toLowerCase();
      var newTiles = top.slice(start).map(function (r) {
        var tile = bySlug.get(r.slug);
        var note = tile.querySelector("[data-finder-match]");
        var labels = [];
        if (r.invitationOnly) labels.push("Invitation only");
        if (r.card.eligibleForSalaryFilter === false) labels.push(r.card.eligibilityPrompt || "Eligibility confirmation pending");
        if (p.prefer !== "none") {
          labels.push("Matches your preference: " + preferenceLabel);
        }
        note.textContent = labels.join(" · ");
        note.hidden = labels.length === 0;

        var card = r.card;
        var evidence = card.evidence;
        var rate = evidence.earnLabels[r.basis.key] || "rate needs confirmation";
        var ranking = r.basis.value === null ? "Not rate-ranked for this spending choice: merchant, channel and reduced-category conditions need checking. No general rate is assumed."
          : p.spend === "general" ? "General spending: " + rate + "."
          : r.basis.key === "everythingElse"
            ? "No separate rate listed for " + spendLabel + "; general-spending rate used: " + rate + "."
            : OPTIONS.spendLabels[p.spend] + ": " + rate + ".";
        tile.querySelector("[data-finder-ranking]").textContent = ranking;

        var applied = [];
        if (hasSalary) {
          if (card.invitationOnly || evidence.salaryPending) {
            applied.push("Confirm salary and eligibility with the bank.");
          } else if (evidence.salaryLabel) {
            applied.push("Meets the listed salary minimum of " + evidence.salaryLabel + " a month.");
          } else {
            applied.push("No positive salary minimum is listed.");
          }
        }
        if (p.network !== "any") applied.push("Network: " + p.network + ".");
        if (p.fee !== "any") {
          applied.push("Fee filter: " + OPTIONS.feeLabels[p.fee] + ".");
        }
        tile.querySelector("[data-finder-filters]").textContent = applied.length ? applied.join(" ") : "No salary, network or fee filter applied.";

        var checks = evidence.feeNotes.concat(evidence.capNotes);
        var categoryCap = evidence.categoryCaps[p.spend === "general" ? "everythingElse" : p.spend];
        if (categoryCap) checks.push(categoryCap);
        if (card.salaryTransferRequired) checks.push("Salary transfer required.");
        if (card.invitationOnly) checks.push("The bank must invite you.");
        if (p.prefer === "lounges") checks.push("Check visit limits and qualifying spend in the issuer terms.");
        if (p.prefer === "status") checks.push("Check the status period and renewal conditions.");
        tile.querySelector("[data-finder-checks]").replaceChildren(...checks.map(function (check) {
          var item = document.createElement("li");
          item.textContent = check;
          return item;
        }));
        tile.hidden = false;
        return tile;
      });
      // Move the actual elements in ranked order, not merely the grid cells.
      if (start) bySlug.get(topSlugs[start - 1]).after(...newTiles);
      else grid.prepend(...newTiles);
      shown = top.length;
      if (moreResults) {
        moreResults.hidden = shown >= ranked.length;
        moreResults.textContent = "Show more matches (" + (ranked.length - shown) + " remaining)";
      }

      count.textContent = ranked.length === 0
        ? "No cards meet your filters"
        : "Showing " + shown + " of " + ranked.length + (ranked.length === 1 ? " card that meets" : " cards that meet") + " your filters";
      var compareLink = document.getElementById("finder-compare");
      if (compareLink) {
        var top3 = topSlugs.slice(0, 3);
        var compareState = cardJourneyParams(new URLSearchParams(window.location.search), new Set(CARDS.map(function (card) { return card.slug; })));
        compareState.set("cards", top3.join(","));
        compareState.set("via", "finder");
        compareLink.href = top3.length >= 2 ? "/cards/compare/?" + compareState : "/cards/compare/";
        compareLink.textContent = top3.length === 3 ? "Compare first 3 matches →" : "Compare 2 matches →";
        compareLink.hidden = top3.length < 2;
      }
      mode.textContent = (p.prefer !== "none" ? "Only confirmed matches for " + preferenceLabel + ". " : "")
        + "Cards with a published rate for " + spendLabel + " come first"
        + (p.spend === "general" ? "" : ", followed by general rates where applicable")
        + ", then cards without a comparable rate. Lower comparable annual fees come first within each group. This is not an approval decision or a ranking by return.";
      mode.hidden = shown === 0;
      if (typeof CustomEvent !== "undefined") document.dispatchEvent?.(new CustomEvent("dp:card-results", { detail: { slugs: topSlugs, state: p } }));

      if (expand) newTiles[0]?.querySelector("h3 a")?.focus();
      if (shown === 0) {
        empty.hidden = false;
        grid.hidden = true;
      } else {
        empty.hidden = true;
        grid.hidden = false;
      }
    }

    // The static build emits the form's default state, so on a shared or
    // bookmarked URL the results were filtered by the query string while
    // every control still showed its default — the reader could not see
    // what was being applied, or change one filter without silently
    // resetting the rest (2026-09-06 audit, F-039).
    function syncControls(p) {
      quick?.querySelectorAll("button[data-prefer]").forEach(function (button) {
        button.setAttribute("aria-pressed", String(button.dataset.prefer === p.prefer));
      });
      var form = document.getElementById("finder-form");
      if (!form) return;
      var salary = form.querySelector('input[name="salary"]');
      if (salary) salary.value = isNaN(p.salary) || p.salary <= 0 ? "" : String(p.salary);
      var prefer = form.querySelector('select[name="prefer"]');
      if (prefer) prefer.value = p.prefer;
      var more = document.getElementById("finder-more");
      if (more && (p.spend !== "general" || p.network !== "any" || p.fee !== "any" || p.includeInviteOnly || p.includeLegacy)) more.open = true;
      [["spend", p.spend], ["network", p.network], ["fee", p.fee]]
        .forEach(function (pair) {
          var el = form.querySelector(
            'input[name="' + pair[0] + '"][value="' + pair[1] + '"]',
          );
          if (el) el.checked = true;
        });
      var invite = form.querySelector('select[name="include_invite_only"]');
      if (invite) invite.value = String(p.includeInviteOnly);
      var legacy = form.querySelector('input[name="include_legacy"]');
      if (legacy) legacy.checked = p.includeLegacy;
    }

    var initial = readParams();
    var filters = document.getElementById("finder-filters");
    if (filters instanceof HTMLDetailsElement) {
      var compactFilters = window.matchMedia("(max-width: 820px)");
      var activeFilters = initial.salary > 0 || initial.prefer !== "none" || initial.spend !== "general"
        || initial.network !== "any" || initial.fee !== "any" || initial.includeInviteOnly || initial.includeLegacy;
      // Default results are immediately visible on phones. Shared filters
      // stay exposed. Without JS, the native disclosure can still open.
      filters.open = !compactFilters.matches || activeFilters;
      compactFilters.addEventListener("change", function () {
        if (!compactFilters.matches) filters.open = true;
      });
    }
    syncControls(initial);
    apply();
    // Quick choices share the URL, selection, ranker and Back behaviour of the drawer.
    if (quick) {
      quick.addEventListener("click", function (event) {
        var preference = event.target.closest("button[data-prefer]")?.dataset.prefer;
        if (!preference || !OPTIONS.prefer.includes(preference)) return;
        var next = cardJourneyParams(new URLSearchParams(window.location.search), new Set(CARDS.map(card => card.slug)));
        if (readParams().prefer === preference) next.delete("prefer");
        else next.set("prefer", preference);
        // Use the same navigation as the filter form. Two pushState changes
        // followed by Back and a review link crashed WebKit in mobile QA.
        window.location.assign("/cards/finder/" + (next.size ? "?" + next : ""));
      });
      quick.hidden = false;
    }
    moreResults?.addEventListener("click", function () { apply(true); });
    window.addEventListener?.("popstate", function () { syncControls(readParams()); apply(); });

    // The form submits by GET, so the address bar already holds the
    // reader's filters; this copies it so a result can be saved or sent.
    var share = document.getElementById("finder-share");
    var shareStatus = document.getElementById("finder-share-status");
    if (share && navigator.clipboard) {
      share.hidden = false;
      share.addEventListener("click", function () {
        var clean = new URL(window.location.href);
        clean.search = cardJourneyParams(new URLSearchParams(clean.search), new Set(CARDS.map(function (card) { return card.slug; }))).toString();
        navigator.clipboard.writeText(clean.href).then(
          function () { if (shareStatus) shareStatus.textContent = "Link copied"; },
          function () { if (shareStatus) shareStatus.textContent = "Copy the address bar to save these results"; }
        );
        window.setTimeout(function () { if (shareStatus) shareStatus.textContent = ""; }, 2500);
      });
    }
  }
