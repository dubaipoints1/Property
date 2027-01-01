import { Fragment } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { installTrackerResponsiveFocus } from "../../scripts/trackerResponsiveFocus.mjs";
import { observeTrackerIssuerMark } from "../../scripts/trackerIssuerArtwork.mjs";
import { salaryJourneyHref, salaryJourneyParams, salaryJourneyState, type SalaryJourneyState } from "../../lib/readerJourneyState";
import {
  offerTitle,
  type SalaryBand,
  type SalaryTransferOffer,
  type RewardType,
} from "../../lib/salaryTransfer";
import { daysToSalaryOfferEnd } from "../../lib/salaryTransferWindow";
import { compareSalaryOffersByReward, getSalaryOfferRules, salaryOfferComparisonNote, salaryOfferLowerBandQualification, salaryOfferSourceNote } from "../../lib/salaryTransferRules";
import {
  accountOnlyTrackerTiers,
  salaryBandsOverlap,
  type TrackerSalaryBand,
  selectTrackerReward,
  TRACKER_SALARY_BANDS as BANDS,
} from "../../lib/salaryTransferTrackerBands";
import { bankMark } from "../../lib/logos";
import type { TrackerCardPath } from "../../lib/salaryTransferTrackerImages";
import type { SalaryTransferTimeline as Timeline } from "../../lib/salaryTransferTimeline";
import { isStale } from "../../lib/verification";
import SalaryTransferTimeline from "../SalaryTransferTimeline";
import { useSalaryTransferWindow } from "./useSalaryTransferWindow";
import "./salaryTransferTracker.css";

// Salary-Transfer Tracker island. Markup + styling ported from the Claude
// Design artifact "Salary-Transfer Tracker (standalone)" (imported 27 June
// 2026): a segmented salary-band control, multi-select filter chips, a
// value/expiry sort, and a sortable sticky-header table (desktop) that
// swaps to one card per offer on mobile (CSS-only), with an expandable
// "fine print + verification" detail per offer.
//
// The design's vanilla-JS STATE/render() is reference only — this Preact
// island is the single rendering path. Data is the real getLiveOffers()
// feed (SalaryTransferOffer[]); the design's `tier` / `fallBelowFee` /
// `newCustomerOnly` sample fields are NOT stored structurally, so the
// details use the source-backed terms (clawback, card requirement,
// Sharia, verified date + source). Timeline summaries are prepared at
// build time and gated against the exact campaign terms.

interface Props {
  offers: SalaryTransferOffer[];
  scope?: TrackerSalaryBand;
  cardPaths: Record<string, TrackerCardPath>;
  timelines: Record<string, Timeline>;
  deferIssuerMarks?: boolean;
}

type SortKey = "value" | "expiry";

const fmt = (n: number) => n.toLocaleString("en-AE");
const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
const validClass = (n: number) => (n <= 14 ? "urgent" : n <= 45 ? "soon" : "far");
const validText = (n: number) =>
  n < 0 ? "Ended" : n === 0 ? "Ends today" : n === 1 ? "Ends tomorrow" : `Ends in ${n} days`;

function CampaignValidity({ offer, timeline, now }: { offer: SalaryTransferOffer; timeline?: Timeline; now: Date | null }) {
  if (timeline?.endDate !== "published") {
    return <span class="dpst-chip-valid far">{timeline ? "No fixed end published" : "Check bank deadline"}</span>;
  }
  const end = fmtDate(offer.validUntil);
  if (!now) {
    return <span class="dpst-chip-valid far">Bank deadline: <time dateTime={offer.validUntil.slice(0, 10)}>{end}</time></span>;
  }
  const days = daysToSalaryOfferEnd(offer.validUntil, now);
  return (
    <span class={`dpst-chip-valid ${validClass(days)}`} title={`Bank deadline: ${end}`}>
      <span class="dot" aria-hidden="true" />
      {validText(days)}
    </span>
  );
}

// Reward-type → badge class + label. cashback_monthly shares the teal
// "cashback" treatment; points gets its own scoped variant.
const badgeClass = (t: RewardType) =>
  t === "cash"
    ? "cash"
    : t === "voucher"
      ? "voucher"
      : t === "cashback_monthly"
        ? "cashback"
        : "points";
const badgeLabel = (t: RewardType) =>
  t === "cash"
    ? "Cash"
    : t === "voucher"
      ? "Voucher"
      : t === "cashback_monthly"
        ? "Cashback"
        : "Points";

// Short logo tag from the bank name (e.g. "ADCB", or initials for
// multi-word names like "Emirates NBD" → "ENBD").
function logoTag(name: string): string {
  if (name.length <= 6) return name.toUpperCase();
  return name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 4);
}

function rewardRange(tier: SalaryBand): string {
  const min = fmt(tier.minSalary);
  if (tier.maxSalary === null) return `AED ${min}+`;
  return `AED ${min}–${fmt(tier.maxSalary)}`;
}

function SalaryForReward({ offer, reward }: { offer: SalaryTransferOffer; reward: SalaryBand }) {
  const min = Math.min(...offer.salaryBands.map((b) => b.minSalary));
  const example = getSalaryOfferRules(offer)?.trackerExamples;
  return (
    <span class="dpst-salary">
      <span>{example ? `Example: AED ${fmt(reward.minSalary)}` : rewardRange(reward)}</span>
      {min < reward.minSalary && <small>{salaryOfferLowerBandQualification(offer) ?? `Offer starts at AED ${fmt(min)}`}</small>}
    </span>
  );
}

function RewardValue({ reward, note }: { reward: SalaryBand; note?: string }) {
  return (
    <>
      <span class="dpst-value">
        <span class="cur">AED</span>
        {fmt(reward.rewardAmount)}
      </span>
      {note && <small class="dpst-reward-note">{note}</small>}
    </>
  );
}

function TrackerReward({ offer, reward, note }: { offer: SalaryTransferOffer; reward: SalaryBand; note?: string }) {
  if (offer.comparisonNote) {
    return <small class="dpst-reward-note"><strong>Not ranked</strong><br />See conditions</small>;
  }
  return <RewardValue reward={reward} note={note} />;
}

function bankOfferHref(offer: SalaryTransferOffer, journey: SalaryJourneyState) {
  const anchor = offer.comparisonNote ? `#${offer.id}` : "";
  return salaryJourneyHref(`/salary-transfer/${offer.bankSlug}/${anchor}`, { ...journey, offer: offer.id });
}

function DeferredIssuerMark({ mark, label }: { mark: ReturnType<typeof bankMark>; label: string }) {
  const target = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (target.current) return observeTrackerIssuerMark(target.current, () => setVisible(true));
  }, []);
  return (
    <span ref={target} class={`dpst-issuer-mark${mark.plated ? " is-plated" : ""} is-viewport-mark${loaded ? " is-loaded" : ""}`} aria-hidden="true">
      {visible && <img src={mark.src} alt="" width="48" height="28" decoding="async"
        onLoad={() => setLoaded(true)} data-logo-fallback />}
      <span class="dpst-issuer-fallback">{label}</span>
    </span>
  );
}

function BankIdentity({ offer, journey, deferMark, compact = false }: { offer: SalaryTransferOffer; journey: SalaryJourneyState; deferMark: boolean; compact?: boolean }) {
  // Salary offers identify banks and may have multiple product paths. A
  // logo never suggests that a particular credit card is part of an offer.
  const mark = bankMark(offer.bankSlug);
  return (
    <div class="dpst-bank">
      {deferMark ? <DeferredIssuerMark mark={mark} label={logoTag(offer.bankName)} /> :
      <span class={`dpst-issuer-mark${mark.plated ? " is-plated" : ""}`} aria-hidden="true">
        <img src={mark.src} alt="" width="48" height="28" loading="lazy" decoding="async" data-logo-fallback />
        <span class="dpst-issuer-fallback">{logoTag(offer.bankName)}</span>
      </span>}
      <span class="dpst-bank-copy">
        <a
          href={bankOfferHref(offer, journey)}
          class="dpst-bank-name"
          onClick={(event) => event.stopPropagation()}
        >
          {offer.bankName}
        </a>
        <span class="dpst-bank-tier">{compact || offer.comparisonNote ? offerTitle(offer.bankName, offer.name) : offer.name}</span>
        <a class="dpst-history" href={`/salary-transfer/history/${offer.bankSlug}/`}
          aria-label={`Offer history for ${offer.bankName}`} onClick={(event) => event.stopPropagation()}>Offer history</a>
      </span>
    </div>
  );
}

export default function SalaryTransferTracker({ offers, scope, cardPaths, timelines, deferIssuerMarks = false }: Props) {
  const trackerRoot = useRef<HTMLElement>(null);
  const { currentOffers, dubaiNow } = useSalaryTransferWindow(offers, timelines);
  useEffect(() => {
    if (trackerRoot.current) return installTrackerResponsiveFocus(trackerRoot.current);
  }, []);
  // band: index into BANDS, or null = all bands (kept for our thin live
  // data, where defaulting to one band could hide offers).
  const [band, setBand] = useState<number | null>(null);
  const [cash, setCash] = useState(false);
  const [noCard, setNoCard] = useState(false);
  const [sharia, setSharia] = useState(false);
  const [sort, setSort] = useState<SortKey>("value");
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [restored, setRestored] = useState(false);
  const [exactSalary, setExactSalary] = useState<number | undefined>(undefined);
  const [calculatorChoices, setCalculatorChoices] = useState<Pick<SalaryJourneyState, "products" | "stay">>({});
  const activeBand = scope ?? (band === null ? null : BANDS[band]);
  const journey: SalaryJourneyState = {
    band: activeBand?.slug, cash, noCard, sharia, sort,
    offer: [...open][0], returnBand: scope?.slug, salary: exactSalary,
    products: calculatorChoices.products?.filter(product => !noCard || product !== "credit_card"), stay: calculatorChoices.stay,
  };
  // Restore before the first interactive paint. An explicit tap on the
  // server-rendered buttons (including a second tap to clear) wins over the URL.
  useLayoutEffect(() => {
    const state = salaryJourneyState(new URLSearchParams(location.search));
    const earlyBand = trackerRoot.current?.dataset.pendingBand;
    if (trackerRoot.current) delete trackerRoot.current.dataset.pendingBand;
    const index = BANDS.findIndex(item => item.slug === (earlyBand ?? state.band));
    if (!scope && index >= 0) setBand(index);
    setCash(state.cash); setNoCard(state.noCard); setSharia(state.sharia); setSort(state.sort);
    setExactSalary(earlyBand === undefined ? state.salary : undefined);
    setCalculatorChoices({ products: state.products, stay: state.stay });
    if (state.offer && offers.some(offer => offer.id === state.offer)) setOpen(new Set([state.offer]));
    setRestored(true);
  }, []);
  useEffect(() => {
    if (!restored) return;
    const url = new URL(location.href);
    for (const key of ["st_band", "st_cash", "st_no_card", "st_sharia", "st_sort", "st_offer", "st_return", "st_salary", "st_products", "st_stay"]) url.searchParams.delete(key);
    for (const [key, value] of salaryJourneyParams(journey)) url.searchParams.set(key, value);
    history.replaceState(null, "", url.pathname + url.search + url.hash);
  }, [restored, band, cash, noCard, sharia, sort, open, exactSalary, scope, calculatorChoices]);

  const activeFilterCount = [cash, noCard, sharia].filter(Boolean).length;
  const filterCountLabel = activeFilterCount ? `${activeFilterCount} filter${activeFilterCount > 1 ? "s" : ""}` : "";
  const appliedLabel = (activeBand ? `Band: ${activeBand.label}` : "All bands") + (filterCountLabel ? ` · ${filterCountLabel}` : "");

  const rows = useMemo(() => {
    const expiry = (offer: SalaryTransferOffer) => timelines[offer.id]?.endDate === "published"
      ? daysToSalaryOfferEnd(offer.validUntil, dubaiNow ?? undefined)
      : Infinity;
    return currentOffers
      .flatMap((offer) => {
        const path = cardPaths[offer.id];
        if ((noCard && offer.creditCardRequired && !path?.financeAlternative) ||
          (sharia && !offer.sharia)) return [];
        const accountLabel = path?.accountRewardComponent;
        const tiers = noCard && accountLabel ? accountOnlyTrackerTiers(offer.salaryBands, accountLabel) : offer.salaryBands;
        // Reference routes may match filters, but must never select or exhibit
        // their largest advertised amount as a comparison result.
        const reward = offer.comparisonNote
          ? tiers.find((tier) => (!cash || tier.rewardType === "cash") && (!activeBand || salaryBandsOverlap(tier, activeBand)))
          : selectTrackerReward(tiers, activeBand, cash);
        if (!reward) return [];
        const accountAmount = accountLabel
          ? accountOnlyTrackerTiers([reward], accountLabel)[0]?.rewardAmount
          : undefined;
        const rewardNote = accountLabel
          ? noCard
            ? "Account reward only"
            : accountAmount !== undefined && accountAmount < reward.rewardAmount
              ? "Includes optional card reward"
              : undefined
          : path?.financeAlternative
            ? noCard ? "Qualifying finance required without a card" : "Eligible Covered Card or finance required"
            : undefined;
        const offerRules = getSalaryOfferRules(offer);
        const example = offerRules?.trackerExamples;
        return [{ offer, reward, rewardNote: offer.comparisonNote ? undefined : salaryOfferSourceNote(offer) ?? salaryOfferComparisonNote(offer, reward)
          ?? offerRules?.accountEligibilityNote
          ?? (example ? "Bank example · total over 12 qualifying months" : rewardNote) }];
      })
      .sort((a, b) => {
        if (a.offer.comparisonNote || b.offer.comparisonNote) {
          return Number(Boolean(a.offer.comparisonNote)) - Number(Boolean(b.offer.comparisonNote));
        }
        if (sort === "value") return compareSalaryOffersByReward(a, b);
        const aExpiry = expiry(a.offer);
        const bExpiry = expiry(b.offer);
        return aExpiry === bExpiry ? 0 : aExpiry - bExpiry;
      });
  }, [currentOffers, activeBand, cash, noCard, sharia, sort, cardPaths, timelines, dubaiNow]);

  const toggleOpen = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const clearFilters = () => {
    setCash(false);
    setNoCard(false);
    setSharia(false);
  };

  const banksTracked = new Set(currentOffers.map((o) => o.bankSlug)).size;

  // Per-offer detail (fine print + verification). Real fields only.
  const Detail = ({ o }: { o: SalaryTransferOffer }) => {
    const sourceNote = salaryOfferSourceNote(o);
    const path = cardPaths[o.id];
    const cardExample = path?.example;
    return (
    <>
      <SalaryTransferTimeline offer={o} timeline={timelines[o.id]} heading="h2" showHistory={false} />
      <div class="dpst-fineblock">
        <div class="dpst-finehead">Commitment</div>
        <div class="dpst-fineitem">
          <span class="k">Reward type</span>
          <span class="v">
            {o.salaryBands.map((b) => badgeLabel(b.rewardType)).filter((v, i, a) => a.indexOf(v) === i).join(" / ")}
          </span>
        </div>
        {o.clawbackTerms && <p class="dpst-finenote">{o.clawbackTerms}</p>}
      </div>
      <div class="dpst-fineblock">
        <div class="dpst-finehead">Eligibility</div>
        {o.comparisonNote && <p class="dpst-finenote">{o.comparisonNote} <a href={bankOfferHref(o, journey)}>Read offer details →</a></p>}
        <div class="dpst-fineitem">
          {path?.financeAlternative ? (
            <><span class="k">Bundle requirement</span><span class="v warn">Eligible card or finance</span></>
          ) : (
            <>
              <span class="k">Credit card required</span>
              <span class={`v ${o.creditCardRequired ? "warn" : "ok"}`}>{o.creditCardRequired ? "Yes" : "No"}</span>
            </>
          )}
        </div>
        <div class="dpst-fineitem">
          <span class="k">Sharia-compliant</span>
          <span class={`v ${o.sharia ? "ok" : ""}`}>{o.sharia ? "Yes" : "No"}</span>
        </div>
        {o.requirements.length > 0 && (
          <ul class="dpst-finereqs">
            {o.requirements.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        )}
        {cardExample && (
          <figure class="dpst-card-example">
            <img src={cardExample.src} alt="" width={cardExample.width} height={cardExample.height} loading="lazy" decoding="async" />
            <figcaption>
              <a href={`/cards/${cardExample.slug}/`}>{cardExample.name}</a>
              <span>One eligible card option. Qualifying finance is an alternative.</span>
              <small>Card image: {cardExample.issuer}</small>
            </figcaption>
          </figure>
        )}
      </div>
      <div class="dpst-verified">
        <div class="vrow">
          {!sourceNote && <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="3"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>}{" "}
          {sourceNote ? "Source needs confirmation" : "Source-verified"}
        </div>
        <div class={`vdate${isStale(o.lastVerified) ? " is-stale" : ""}`}>
          {sourceNote ? (
            <>{sourceNote}. Confirm the terms with the bank. Last confirmed review: <b>{fmtDate(o.lastVerified)}</b>.</>
          ) : (
            <>Last checked <b>{fmtDate(o.lastVerified)}</b> against the bank's published terms.</>
          )}
          {isStale(o.lastVerified) && (
            <>
              {" "}
              <span class="drift">
                More than 90 days ago — pending re-verification.
              </span>
            </>
          )}
        </div>
      </div>
    </>
    );
  };

  return (
    <section ref={trackerRoot} class="dpst dpst-responsive" aria-label="UAE salary-transfer offer tracker">
      <noscript>
        <p>Saved offer list. With JavaScript off, offers stay on this page after their deadlines. Check the bank’s current terms before switching.</p>
      </noscript>
      {/* CONTROLS */}
      <div class="dpst-tray">
      <div class="dpst-controls">
        {!scope && <>
        <span class="dpst-ctrl-label" id="dpst-band-label">
          <span class="dpst-wide">Your monthly salary band</span>
          <span class="dpst-phone">Monthly salary (AED)</span>
          <span class="dpst-phone dpst-tap-help">Tap again to clear</span>
        </span>
        <div
          class="dpst-bands"
          role="group"
          aria-labelledby="dpst-band-label"
        >
          {band !== null && (
            <span
              class="dpst-band-slider"
              style={{ transform: `translateX(${band * 100}%)` }}
              aria-hidden="true"
            />
          )}
          {BANDS.map((b, i) => (
            <button
              key={b.label}
              type="button"
              class="dpst-band"
              value={b.slug}
              title={b.label}
              aria-label={b.shortLabel.replace("<", "under ")}
              aria-pressed={band === i}
              onClick={() => { setBand(band === i ? null : i); setExactSalary(undefined); }}
            >
              <span class="dpst-wide">{b.shortLabel}</span>
              <span class="dpst-phone">{b.shortLabel.replace(/^AED /, "")}</span>
            </button>
          ))}
        </div>
        <p class="dpst-band-help">Select a band again to clear it.</p>
        </>}

        <details class="dpst-options">
          <summary>
            <svg class="dpst-phone" aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
              <path d="M3 7h3m6 0h9M3 17h9m6 0h3" />
              <circle cx="9" cy="7" r="3" /><circle cx="15" cy="17" r="3" />
            </svg>
            <span>Filters and sort</span>
            <span class="dpst-options-state">{filterCountLabel ? `${filterCountLabel} active` : (sort === "value" ? "By reward value" : "Ending soonest")}</span>
          </summary>
        <div class="dpst-ctrl-row">
          <fieldset class="dpst-option-group">
            <legend class="dpst-ctrl-label">Filters <span class="dpst-legend-hint">Choose any combination</span></legend>
            <div class="dpst-chips">
              <label class="dpst-filter-choice">
                <input type="checkbox" checked={cash} onChange={() => setCash(!cash)} />
                <span>Cash only</span>
              </label>
              <label class="dpst-filter-choice">
                <input type="checkbox" checked={noCard} onChange={() => setNoCard(!noCard)} />
                <span>No credit card required</span>
              </label>
              <label class="dpst-filter-choice">
                <input type="checkbox" checked={sharia} onChange={() => setSharia(!sharia)} />
                <span>Sharia-compliant</span>
              </label>
              <button
                type="button"
                class="dp-ui-action dp-ui-quiet"
                onClick={() => {
                  clearFilters();
                  setBand(null);
                }}
              >
                Clear all
              </button>
            </div>
            {noCard && <p class="dpst-filter-note">Some offers still require another product, such as qualifying finance.</p>}
          </fieldset>
          <fieldset class="dpst-option-group">
            <legend class="dpst-ctrl-label">Sort by</legend>
            <div class="dpst-sort" role="group" aria-label="Sort offers">
              <button
                type="button"
                class="dpst-sort-btn dp-ui-filter"
                aria-pressed={sort === "value"}
                onClick={() => setSort("value")}
              >
                Reward value{" "}
                <span class="arrow" aria-hidden="true">
                  ↓
                </span>
              </button>
              <button
                type="button"
                class="dpst-sort-btn dp-ui-filter"
                aria-pressed={sort === "expiry"}
                onClick={() => setSort("expiry")}
              >
                Ends soonest
              </button>
            </div>
          </fieldset>
        </div>
        </details>
      </div>

      {/* RESULT COUNT */}
      <div class="dpst-meta" role="status">
        <span class="dpst-count">
          <b>{rows.length}</b> offer{rows.length === 1 ? "" : "s"}<span class="dpst-wide"> match{rows.length === 1 ? "es" : ""} your filters</span>
        </span>
        <span class="applied">{appliedLabel}</span>
      </div>
      <p class="dpst-salary-note dpst-wide">
        Rewards shown are the highest within the selected range. Check the salary beside each reward; lower salaries may qualify for a different amount.
        {rows.some(({ offer }) => offer.comparisonNote) && " Offers marked ‘Not ranked’ are listed for reference, not included in reward comparisons or estimates."}
      </p>
      <div class="dpst-calc-link">
        <a class="dp-ui-action dp-ui-primary" href={salaryJourneyHref("/salary-transfer/calculator/", journey)}>
          <span>Calculate<span class="dpst-wide"> for my salary</span> →</span>
        </a>
        <span class="dpst-wide">Your link includes your choices. Enter your salary in the calculator; a band is not an exact salary.</span>
      </div>
      </div>
      <div class="dpst-phone dpst-reward-help">
        <p>Maximum rewards shown. Check the salary required.</p>
        <details>
          <summary>How it works</summary>
          <p>A lower salary in the same band may earn less. Use the calculator for your exact salary. Offers marked ‘Not ranked’ are for reference only. Check the bank’s terms before switching.</p>
        </details>
        <small>Your link includes your choices.</small>
      </div>

      {offers.length === 0 ? (
        <div class="dpst-empty">
          <div class="mark" aria-hidden="true">
            ⌀
          </div>
          <h2>No current offers in the latest sweep.</h2>
          <p>
            We list salary-transfer offers only while bank material supports
            them. None were current at the latest editorial sweep — check back,
            or see the methodology below for how we source them.
          </p>
        </div>
      ) : rows.length === 0 ? (
        <div class="dpst-empty">
          <div class="mark" aria-hidden="true">
            ⌀
          </div>
          <h2>No offers match — yet.</h2>
          <p>
            No current salary-transfer offers fit this band and filter combination.
            Loosen a filter to see more.
          </p>
          <button
            type="button"
            class="dp-ui-action dp-ui-primary"
            onClick={() => {
              clearFilters();
              setBand(null);
            }}
          >
            Clear filters
          </button>
        </div>
      ) : (
        <>
          {/* TABLE (desktop) */}
          <div class="dpst-tablewrap">
            <table class="dpst-table">
              <caption class="sr-only">Current salary-transfer offers, rewards, qualifying salary and published validity</caption>
              <thead>
                <tr>
                  <th scope="col">Bank</th>
                  <th scope="col">Reward type</th>
                  <th
                    scope="col"
                    class={`sortable${sort === "value" ? " sorted" : ""}`}
                    aria-sort={sort === "value" ? "descending" : "none"}
                  >
                    <button type="button" class="dpst-column-sort" onClick={() => setSort("value")}>
                      Headline value <span class="sort-ind" aria-hidden="true">↓</span>
                    </button>
                  </th>
                  <th scope="col">Salary for reward</th>
                  <th
                    scope="col"
                    class={`sortable${sort === "expiry" ? " sorted" : ""}`}
                    aria-sort={sort === "expiry" ? "ascending" : "none"}
                  >
                    <button type="button" class="dpst-column-sort" onClick={() => setSort("expiry")}>
                      Validity <span class="sort-ind" aria-hidden="true">↕</span>
                    </button>
                  </th>
                  <th scope="col">
                    <span class="sr-only">Expand</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ offer: o, reward, rewardNote }) => {
                  const isOpen = open.has(o.id);
                  return (
                    <Fragment key={o.id}>
                      <tr
                        class={`dpst-row${isOpen ? " is-open" : ""}`}
                        onClick={() => toggleOpen(o.id)}
                      >
                        <td class="col-bank">
                          <BankIdentity offer={o} journey={journey} deferMark={deferIssuerMarks} />
                          {o.comparisonNote && <p class="dpst-reference-condition">{o.comparisonNote}</p>}
                        </td>
                        <td>
                          <span class={`dpst-badge ${badgeClass(reward.rewardType)}`}>
                            <span class="ic" aria-hidden="true" />
                            {badgeLabel(reward.rewardType)}
                          </span>
                        </td>
                        <td>
                          <TrackerReward offer={o} reward={reward} note={rewardNote} />
                        </td>
                        <td class="dpst-band-cell">{o.comparisonNote ? "See bank terms" : <SalaryForReward offer={o} reward={reward} />}</td>
                        <td>
                          <CampaignValidity offer={o} timeline={timelines[o.id]} now={dubaiNow} />
                        </td>
                        <td>
                          <button
                            type="button"
                            class="dpst-expand"
                            aria-label={`Payday to payout and fine print for ${o.comparisonNote ? o.name : o.bankName}`}
                            aria-expanded={isOpen}
                            aria-controls={`dpst-desktop-${o.id}`}
                            onClick={(event) => {
                              event.stopPropagation();
                              toggleOpen(o.id);
                            }}
                          >
                            ▾
                          </button>
                        </td>
                      </tr>
                      <tr class="dpst-detail-row" id={`dpst-desktop-${o.id}`} hidden={!isOpen}>
                        <td colSpan={6}>
                          <div class="dpst-detail">
                            <div class="dpst-detail-inner">
                              {isOpen && <Detail o={o} />}
                            </div>
                          </div>
                        </td>
                      </tr>
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* CARDS (mobile) */}
          <div class="dpst-cards">
            {rows.map(({ offer: o, reward, rewardNote }) => {
              const isOpen = open.has(o.id);
              return (
                <div
                  key={o.id}
                  class={`dpst-card${isOpen ? " is-open" : ""}`}
                >
                  <div class="dpst-card-head">
                    <BankIdentity offer={o} journey={journey} deferMark={deferIssuerMarks} compact />
                    <div class="dpst-card-val">
                      <TrackerReward offer={o} reward={reward} note={rewardNote} />
                    </div>
                  </div>
                  {/* One chip line instead of three label rows (19 Oct
                      2026 UX review): reward type · salary band · days
                      left, keeping the urgency colours. */}
                  <div class="dpst-card-chips">
                    <span class={`dpst-badge ${badgeClass(reward.rewardType)}`}>
                      <span class="ic" aria-hidden="true" />
                      {badgeLabel(reward.rewardType)}
                    </span>
                    <CampaignValidity offer={o} timeline={timelines[o.id]} now={dubaiNow} />
                  </div>
                  <p class="dpst-card-salary">
                    <span>Salary for reward</span>
                    {o.comparisonNote ? <span>See bank terms</span> : <SalaryForReward offer={o} reward={reward} />}
                  </p>
                  {o.comparisonNote && <p class="dpst-reference-condition">{o.comparisonNote}</p>}
                  <button
                    type="button"
                    class="dpst-card-acc"
                    aria-label={`Fine print & timeline for ${o.comparisonNote ? o.name : o.bankName}`}
                    aria-expanded={isOpen}
                    aria-controls={`dpst-mobile-${o.id}`}
                    onClick={() => toggleOpen(o.id)}
                  >
                    Fine print &amp; timeline{" "}
                    <span class="chev" aria-hidden="true">
                      ▾
                    </span>
                  </button>
                  <div class="dpst-card-detail" id={`dpst-mobile-${o.id}`} hidden={!isOpen}>
                    <div class="dpst-card-detail-inner">
                      {isOpen && <Detail o={o} />}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* FOOTER */}
      <div class="dpst-foot">
        <span class="left">
          Offers listed from <b>{banksTracked} UAE bank{banksTracked === 1 ? "" : "s"}</b>{" "}
          · check each row’s source status and terms
        </span>
        <span>
          {/* Absolute path + hash: the tracker also renders on the five
              /salary-transfer/aed-* band pages, where a bare #methodology
              has no target (July 2026 anchor audit). */}
          Verdicts are DubaiPoints' own ·{" "}
          <a href="/salary-transfer/#methodology">Methodology →</a>
        </span>
      </div>
    </section>
  );
}
