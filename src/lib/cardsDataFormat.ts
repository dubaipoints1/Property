// Pure formatting helpers for the card data layer.
//
// Lives separately from cardsData.ts so it can be unit-tested without
// pulling in `astro:content` (which is a virtual module unavailable to
// node:test running under tsx).
import { cardSalaryLabel } from "./cardEligibility";
import { cardFeeNeedsReview, hasUnconfirmedAdvertisedFeeWaiver } from "./cardFeeProvenance";
import type { CardData } from "./cardsData";
import incomeChecks from "../data/card-income-checks.json";

export type RewardUnit =
  | "skywards_miles"
  | "etihad_guest_miles"
  | "qatar_avios"
  | "saudia_alfursan"
  | "share_points"
  | "lulu_points"
  | "upoints"
  | "fab_rewards"
  | "enbd_plus_points"
  | "enbd_smiles"
  | "adcb_touchpoints"
  | "mashreq_salaam"
  | "aed_cashback"
  | "aed_voucher"
  | "aed_credit"
  // 2026-05-20 audit additions — mirror REWARD_UNIT in cardsData.ts.
  | "darna_points"
  | "dnata_points"
  | "marriott_bonvoy_points"
  | "noon_credits"
  | "red_points";

export interface StructuredWelcomeBonus {
  amount: number;
  unit: RewardUnit;
  spend_threshold_aed: number | null;
  qualify_window_days: number | null;
  headline_value_aed?: number;
  /** Phase 2a.0 (2026-05-20): ≤90-char publication one-liner. Matcher
   * prefers this over the derived display string when present. */
  headline?: string;
  notes?: string;
}

/** Phase 2a.0 (2026-05-20): structured discontinuation marker.
 * Mirrors `discontinuedForNewApplicants` on the Zod schema in cardsData.ts.
 * `date` must be a YYYY-MM-DD ISO string. */
export interface DiscontinuedForNewApplicants {
  date: string;
  note?: string;
}

/** Bifurcated welcome bonus — different bonuses for cards that pay
 * differently with vs without salary transfer. Schema requires at least
 * one branch be set. */
export interface StructuredWelcomeBonusBifurcated {
  with_salary_transfer?: StructuredWelcomeBonus;
  without_salary_transfer?: StructuredWelcomeBonus;
}

export interface StructuredAnnualFeeWaiver {
  year_one_waived: boolean;
  ongoing_threshold_aed: number | null;
  threshold_period: "annual" | "monthly";
  notes?: string;
}

const REWARD_UNIT_LABELS: Record<RewardUnit, string> = {
  skywards_miles: "Skywards Miles",
  etihad_guest_miles: "Etihad Guest Miles",
  qatar_avios: "Qatar Avios",
  saudia_alfursan: "Saudia Alfursan Miles",
  share_points: "SHARE Points",
  lulu_points: "LuLu Points",
  upoints: "UPoints",
  fab_rewards: "FAB Rewards",
  enbd_plus_points: "ENBD Plus Points",
  enbd_smiles: "ENBD Smiles",
  adcb_touchpoints: "ADCB TouchPoints",
  mashreq_salaam: "Mashreq Salaam",
  aed_cashback: "AED cashback",
  aed_voucher: "AED voucher",
  aed_credit: "AED statement credit",
  // 2026-05-20 audit additions
  darna_points: "Darna Points",
  dnata_points: "dnata Points",
  marriott_bonvoy_points: "Marriott Bonvoy Points",
  noon_credits: "noon credits",
  red_points: "RED Points",
};

export function isStructuredWelcomeBonus(
  v: unknown,
): v is StructuredWelcomeBonus {
  return typeof v === "object" && v !== null && "amount" in v && "unit" in v;
}

export function isBifurcatedWelcomeBonus(
  v: unknown,
): v is StructuredWelcomeBonusBifurcated {
  return (
    typeof v === "object" &&
    v !== null &&
    !("amount" in v) &&
    ("with_salary_transfer" in v || "without_salary_transfer" in v)
  );
}

export function isStructuredAnnualFeeWaiver(
  v: unknown,
): v is StructuredAnnualFeeWaiver {
  return typeof v === "object" && v !== null && "year_one_waived" in v;
}

// ── Welcome-bonus AED ranking (2026-06-11) ───────────────────────────────
//
// Published AED-per-point baselines from the programme overview pages,
// mirrored from .council/sops/value-to-me-convention.md. Currencies whose
// issuer publishes no redemption rate or exchange ratio (ADCB TouchPoints,
// FAB Rewards, ENBD Plus Points, …) are deliberately absent — an unpriced
// bonus must not be ranked as if it were worth AED 0, and fabricating a
// rate would breach Charter §6. This replaces the legacy
// `welcomeBonusValue` field on every sort path: that field compared raw
// counts of miles, four bank point currencies and dirhams against each
// other, which is how a phantom 500k figure once held the #1 top-pick
// slot on /cards/.
const REWARD_UNIT_AED: Partial<Record<RewardUnit, number>> = {
  skywards_miles: 0.02, // programs/skywards.mdx — 2 fils/Mile
  etihad_guest_miles: 0.02, // programs/etihad-guest.mdx — 2 fils/Mile
  qatar_avios: 0.03, // SOP baseline (~3 fils; ranking-grade, not display)
  share_points: 0.1, // 10 points = AED 1
  lulu_points: 0.01,
  upoints: 0.02,
  dnata_points: 0.02,
  marriott_bonvoy_points: 0.025, // programs/marriott-bonvoy.mdx — 2.5 fils
  aed_cashback: 1,
  aed_voucher: 1,
  aed_credit: 1,
};

export type WelcomeRank =
  | { tier: "priced"; aed: number }
  | { tier: "unpriced" }
  | { tier: "none" };

export function welcomeBonusRank(welcomeBonus: unknown): WelcomeRank {
  let wb = welcomeBonus;
  if (isBifurcatedWelcomeBonus(wb)) {
    wb = wb.with_salary_transfer ?? wb.without_salary_transfer;
  }
  if (isStructuredWelcomeBonus(wb)) {
    if (wb.headline_value_aed != null) {
      return { tier: "priced", aed: wb.headline_value_aed };
    }
    const rate = REWARD_UNIT_AED[wb.unit];
    if (rate != null) return { tier: "priced", aed: wb.amount * rate };
    return { tier: "unpriced" };
  }
  if (typeof wb === "string" && wb.trim() !== "") return { tier: "unpriced" };
  return { tier: "none" };
}

/** Sort comparator for ranking surfaces: priced bonuses by AED value
 * descending, then unpriced-but-present, then no bonus. Ties preserve
 * input order (Array.prototype.sort is stable). */
export function compareByWelcomeValue(
  a: { welcomeBonus?: unknown },
  b: { welcomeBonus?: unknown },
): number {
  const tierScore = { priced: 2, unpriced: 1, none: 0 } as const;
  const ra = welcomeBonusRank(a.welcomeBonus ?? null);
  const rb = welcomeBonusRank(b.welcomeBonus ?? null);
  if (ra.tier !== rb.tier) return tierScore[rb.tier] - tierScore[ra.tier];
  if (ra.tier === "priced" && rb.tier === "priced") return rb.aed - ra.aed;
  return 0;
}

/** Legacy currency classifier. Finder gates calls on positive programme
 * evidence in finderEvidence; the homepage retains its existing behaviour
 * for records without a programme name. */
export function loyaltyTag(
  loyaltyProgram: string | undefined | null,
): "cashback" | "miles" | "points" {
  const l = (loyaltyProgram ?? "").toLowerCase();
  if (l.includes("cashback") || l.includes("aed") || l === "") return "cashback";
  if (
    l.includes("skywards") ||
    l.includes("etihad") ||
    l.includes("avios") ||
    l.includes("alfursan") ||
    /\bmiles\b/.test(l) // Smiles is a points programme, not airline miles.
  )
    return "miles";
  return "points";
}

function singleWelcomeBonusDisplay(v: StructuredWelcomeBonus): string {
  const amount = v.amount.toLocaleString();
  const unit = REWARD_UNIT_LABELS[v.unit] ?? v.unit;
  let s = `${amount} ${unit}`;
  if (v.spend_threshold_aed && v.qualify_window_days) {
    s += ` · spend AED ${v.spend_threshold_aed.toLocaleString()} in ${v.qualify_window_days} days`;
  } else if (v.spend_threshold_aed) {
    s += ` · spend AED ${v.spend_threshold_aed.toLocaleString()}`;
  }
  if (v.notes) s += ` · ${v.notes}`;
  return s;
}

export function welcomeBonusDisplay(
  v:
    | StructuredWelcomeBonus
    | StructuredWelcomeBonusBifurcated
    | string
    | null
    | undefined,
): string {
  if (v === undefined || v === null) return "";
  if (v === "Welcome offer pending source review.") return "Unconfirmed. Check with the bank before applying.";
  if (typeof v === "string") return v;
  if (isStructuredWelcomeBonus(v)) {
    return singleWelcomeBonusDisplay(v);
  }
  if (isBifurcatedWelcomeBonus(v)) {
    // Render with-salary-transfer first if present (the headline path);
    // fall through to without if that's the only branch set.
    const primary = v.with_salary_transfer ?? v.without_salary_transfer;
    const isWith = v.with_salary_transfer !== undefined;
    if (!primary) return "";
    const tag = isWith ? "with salary transfer" : "without salary transfer";
    return `${singleWelcomeBonusDisplay(primary)} · ${tag}`;
  }
  return "";
}

/**
 * Short form of the welcome bonus suitable for listing-tile chrome where
 * vertical space is constrained. Prefers the editor-typed `headline` field
 * on L2 (a clean one-line summary) and falls back to `${amount} ${unit}`
 * only when no headline is set. Never appends `spend_threshold_aed`,
 * `qualify_window_days`, or `notes` — those belong on the review page
 * (`welcomeBonusDisplay` above), not on a scan-affordance.
 *
 * Charter §6 compliant: `headline` is editor-typed in L2, not LLM-re-extracted.
 */
export function welcomeBonusHeadline(
  v:
    | StructuredWelcomeBonus
    | StructuredWelcomeBonusBifurcated
    | string
    | null
    | undefined,
): string {
  if (v === undefined || v === null) return "";
  if (v === "Welcome offer pending source review.") return "Unconfirmed. Check with the bank before applying.";
  if (typeof v === "string") return v;
  if (isStructuredWelcomeBonus(v)) {
    if (v.headline) return v.headline;
    const amount = v.amount.toLocaleString();
    const unit = REWARD_UNIT_LABELS[v.unit] ?? v.unit;
    return `${amount} ${unit}`;
  }
  if (isBifurcatedWelcomeBonus(v)) {
    const primary = v.with_salary_transfer ?? v.without_salary_transfer;
    if (!primary) return "";
    if (primary.headline) return primary.headline;
    const amount = primary.amount.toLocaleString();
    const unit = REWARD_UNIT_LABELS[primary.unit] ?? primary.unit;
    return `${amount} ${unit}`;
  }
  return "";
}

/**
 * Short canonical labels for typed `_features` discriminated-union entries.
 * Used by listing-tile perk chips so the chips read as scan-affordances
 * (one or two keywords each) instead of truncated marketing prose.
 */
export const FEATURE_CHIP_LABELS: Record<string, string> = {
  cinema_bogo: "Cinema BOGO",
  entertainer_bogo: "Entertainer",
  lounge_access: "Lounge access",
  hotel_discount: "Hotel discount",
  hotel_earn_boost: "Hotel earn boost",
  golf: "Golf",
  status_match: "Status match",
  insurance_life: "Life insurance",
  insurance_travel: "Travel insurance",
  concierge: "Concierge",
  transit_card: "Nol / Salik",
  valet: "Valet",
  roadside_assistance: "Roadside assist",
  travel_desk_discount: "Travel desk",
};

// ── Phase 2a.2: CardComparison helpers ───────────────────────────────────
//
// Pure helpers consumed by `src/components/cards/CardComparison.astro`
// and tested in `tests/cards/card-comparison.test.ts`. Live here (not
// in `cardsData.ts`) so the test runner doesn't have to resolve the
// `astro:content` virtual module — same separation rationale as
// `welcomeBonusDisplay` above.

/** Known issuer-name prefixes the comparison header strips so the
 * card name reads as "Skywards Infinite" rather than "Emirates NBD
 * Skywards Infinite" in the cramped header row. Order matters: longest
 * prefix first so "Emirates NBD" matches before "Emirates" would.
 * Each entry is a `[prefix, acronym]` pair — the acronym is rendered
 * as the small eyebrow above the short card name. */
const BANK_PREFIXES: ReadonlyArray<readonly [string, string]> = [
  ["Emirates NBD ", "ENBD"],
  ["Standard Chartered ", "SC"],
  ["First Abu Dhabi Bank ", "FAB"],
  ["Commercial Bank of Dubai ", "CBD"],
  ["Dubai Islamic Bank ", "DIB"],
  ["Abu Dhabi Islamic Bank ", "ADIB"],
  ["Abu Dhabi Commercial Bank ", "ADCB"],
  ["Mashreq ", "Mashreq"],
  ["RAKBANK ", "RAKBANK"],
  ["HSBC ", "HSBC"],
  ["Citibank ", "Citi"],
  ["Citi ", "Citi"],
  ["FAB ", "FAB"],
  ["ADCB ", "ADCB"],
  ["CBD ", "CBD"],
  ["DIB ", "DIB"],
  ["ENBD ", "ENBD"],
];

export interface ShortCardLabel {
  /** Card name with the known issuer prefix stripped. */
  shortName: string;
  /** Uppercase issuer acronym ("ENBD", "FAB", "ADCB", "Mashreq", …).
   * Empty string when no known prefix matched — caller decides whether
   * to render the eyebrow row in that case. */
  acronym: string;
}

/** Strip a known bank-name prefix from `card.name` so the comparison
 * header reads as the card-only label ("Skywards Infinite") with the
 * bank as a separate eyebrow ("ENBD"). When the name doesn't carry a
 * recognised prefix, returns the full name and an empty acronym. */
export function shortCardLabel(card: { name: string }): ShortCardLabel {
  const name = card.name;
  for (const [prefix, acronym] of BANK_PREFIXES) {
    if (name.startsWith(prefix)) {
      return { shortName: name.slice(prefix.length), acronym };
    }
  }
  return { shortName: name, acronym: "" };
}

// ── Comparison row spec ──────────────────────────────────────────────────

/** Canonical "what's the headline earn rate" label map — used by
 * EarnRateTable.is-top, CardComparison, and AtAGlance. Keep one
 * implementation. */
export const CATEGORY_LABELS_FOR_TOP: Record<string, string> = {
  dining: "Dining",
  groceries: "Groceries",
  shopping: "Shopping",
  travel: "Travel",
  fuel: "Fuel",
  entertainment: "Entertainment",
  online: "Online",
  international: "International",
  everythingElse: "Everything",
  partnerBrands: "Partner",
};

const AED_INT_FMT = new Intl.NumberFormat("en-AE", {
  style: "currency",
  currency: "AED",
  maximumFractionDigits: 0,
});
const AED_DEC_FMT = new Intl.NumberFormat("en-AE", {
  style: "currency",
  currency: "AED",
  maximumFractionDigits: 2,
});

/** Canonical AED formatter — integer-precision when the amount has no
 * fractional part (annual fees: "AED 1,575"), 2dp when it does
 * (joining fees: "AED 3,148.95"). Lifted from FeeBlock so AtAGlance,
 * CardComparison and any future card surface format identically. */
export function formatAED(amount: number): string {
  return Number.isInteger(amount) ? AED_INT_FMT.format(amount) : AED_DEC_FMT.format(amount);
}

/** Minimal shape needed by `annualFeeLabel`. */
export interface CardForAnnualFee {
  name?: string;
  annualFee: { amount: number };
  vatPolicy?: "inclusive" | "exclusive";
  joiningFee?: { amount: number } | null;
  annualFeeWaiver?: unknown;
  standardFeeConditions?: CardData["standardFeeConditions"];
  _provenance?: Record<string, string> | null;
}

/**
 * Year-1 vs year-2 annual-fee qualifier (F-UX-3 + audit follow-up, 1 June 2026).
 *
 * When a card has a year-1 joining premium (`joiningFee.amount > annualFee.amount`)
 * OR a year-1 waiver (`annualFeeWaiver.year_one_waived === true`), the bare AED
 * figure on listing tiles is the year-2+ rate; the qualifier disambiguates so the
 * reader doesn't see a contradiction against the body text or against the same
 * card's listing on a different surface.
 *
 * Returns:
 *   { amount: "AED 735", qual: "year 2+" }   — joining fee or year-1 waiver applies
 *   { amount: "AED 315", qual: null }        — flat-fee card, no qualifier needed
 *   { amount: "Free",    qual: null }        — annualFee.amount === 0
 *
 * Charter §6 compliant: reads typed numerics from L2 only (joiningFee.amount,
 * annualFee.amount, annualFeeWaiver.year_one_waived); no LLM extraction.
 */
/**
 * "September 2026"-style stamp for a listing title, taken from the newest
 * `lastVerified` among the cards shown — never from the build clock. The
 * directory and comparison titles stamped `new Date()` until the
 * 2026-09-06 audit (F-014), which re-dated every page on every deploy
 * regardless of whether anything had been re-verified.
 */
export function verifiedMonthStamp(
  cards: ReadonlyArray<{ lastVerified?: string | Date | null }>,
): string | null {
  let newest = 0;
  for (const c of cards) {
    if (!c.lastVerified) continue;
    const t = new Date(c.lastVerified).getTime();
    if (!Number.isNaN(t) && t > newest) newest = t;
  }
  return newest
    ? new Date(newest).toLocaleDateString("en-GB", { month: "long", year: "numeric" })
    : null;
}

export function annualFeeLabel(card: CardForAnnualFee, options: { separateVatLabel?: boolean } = {}): {
  amount: string;
  qual: string | null;
} {
  if (cardFeeNeedsReview(card, "annualFee")) return { amount: "Pending", qual: hasUnconfirmedAdvertisedFeeWaiver(card) ? "waiver advertised" : null };
  const amount = card.annualFee.amount === 0 ? "Free"
    : formatAED(card.annualFee.amount) + (card.vatPolicy === "exclusive" && !options.separateVatLabel ? " + VAT" : "");
  if (card.standardFeeConditions === "renewal-only") return { amount, qual: "year 2+; initial terms pending" };
  if (card.standardFeeConditions === "renewal-waiver") return { amount, qual: "year 2+" };
  if (card.standardFeeConditions === "kfs-renewal-cohort") return { amount, qual: "Key Facts Statement, year 2+; legacy rates differ" };
  if (card.standardFeeConditions === "introductory-offer-unconfirmed") return { amount, qual: "first-year offer pending" };
  if (card.standardFeeConditions === "standard-only") return { amount, qual: "first-year and renewal terms unconfirmed" };
  if (card.standardFeeConditions === "waiver-terms" && card.name === "Ajman Bank LIFE Cashback World Credit Card"
      && card.vatPolicy === "inclusive") {
    return { amount: options.separateVatLabel ? amount : amount + " incl. VAT", qual: "initial waiver only; renewal waiver unconfirmed" };
  }
  if (card.standardFeeConditions === "waiver-terms") return { amount, qual: "waiver terms apply" };
  const jf = card.joiningFee?.amount;
  if (!cardFeeNeedsReview(card, "joiningFee") && typeof jf === "number" && jf > card.annualFee.amount) {
    return { amount, qual: "year 2+" };
  }
  const waiver = card.annualFeeWaiver;
  const waiverPending = Object.entries(card._provenance ?? {}).some(([key, state]) => state === "needs-review" && /^annualFeeWaiver(?:\.|$)/.test(key));
  if (
    !waiverPending && waiver &&
    typeof waiver === "object" &&
    "year_one_waived" in waiver &&
    (waiver as { year_one_waived?: unknown }).year_one_waived === true
  ) {
    return { amount, qual: "year 2+" };
  }
  return { amount, qual: null };
}

/** Minimal shape of a card object needed by `cardComparisonRows`.
 * Kept structural so tests don't need to import the full CardData. */
export interface CardForComparison {
  name: string;
  annualFee: { amount: number };
  vatPolicy?: CardForAnnualFee["vatPolicy"];
  joiningFee?: { amount: number; vatTreatment?: "unspecified" } | null;
  standardFeeConditions?: CardForAnnualFee["standardFeeConditions"];
  eligibility: {
    minSalary: number | null;
    invitationOnly?: boolean;
    publishedMinMonthlyIncome?: number;
    publishedIncomeBasis?: "salary" | "salaried-applicants";
  };
  _fieldEvidence?: CardData["_fieldEvidence"];
  _provenance?: Record<string, string> | null;
  earnRates: Record<string, number | unknown | undefined>;
  /** L2 earnUnit + categories — drive whether the top-earn comparison row
   * renders "5%" (cashback) or "5×" (points). §6 unit-integrity. */
  earnUnit?: string | null;
  categories?: readonly string[];
  welcomeBonus?:
    | StructuredWelcomeBonus
    | StructuredWelcomeBonusBifurcated
    | string
    | null;
  _features?: ReadonlyArray<Record<string, unknown>>;
}

export type ComparisonWinner = "left" | "right" | "tie" | "none";

export interface ComparisonRow {
  /** Row key — stable for test snapshots. */
  key:
    | "annualFee"
    | "joiningFee"
    | "minSalary"
    | "topEarn"
    | "welcome"
    | "lounge";
  /** Full label (desktop). */
  label: string;
  /** Short label for <720px rendering. Falls through to `label` when
   * the desktop and mobile labels are identical. */
  mobileLabel?: string;
  /** Optional subtext shown beneath the label on mobile only. */
  subtext?: string;
  /** Display string per side. */
  leftValue: string;
  rightValue: string;
  /** Which side wins this row. `"none"` for rows that deliberately
   * carry no winner highlight (welcome bonus). `"tie"` when both
   * sides match on the dimension that drives the winner rule. */
  winner: ComparisonWinner;
}

// ── Per-row data extraction ──────────────────────────────────────────────

// Fixed category-iteration order — mirrors EarnRateTable's CATEGORY_LABELS
// so the "winning" category on a tie is deterministic across (a) the
// component reading Zod-parsed data and (b) tests reading raw JSON.
// Without this, a card with dining 2× and travel 2× would surface
// "Dining 2×" when read via Zod and "Travel 2×" when read from JSON
// in different key order — same outcome, different label.
const TOP_EARN_ITERATION_ORDER = [
  "dining",
  "groceries",
  "shopping",
  "travel",
  "fuel",
  "entertainment",
  "online",
  "international",
  "partnerBrands",
];

/** Canonical "what's the headline earn rate" source — used by
 * EarnRateTable.is-top, CardComparison, and AtAGlance. Keep one
 * implementation. Iterates a fixed key order so ties resolve
 * deterministically across Zod-parsed data and raw JSON. */
export function earnRateFieldPending(provenance: Record<string, string | undefined> | null | undefined, key: string): boolean {
  return Object.entries(provenance ?? {}).some(([field, state]) => state === "needs-review"
    && (field === "earnUnit" || field === "earnRates" || field === "earnRates.model" || field.startsWith("earnRates.model.")
      || field === `earnRates.${key}` || field.startsWith(`earnRates.${key}.`)));
}

export function topEarnEntry(earnRates: Record<string, unknown>, provenance?: Record<string, string | undefined> | null):
  | { key: string; label: string; value: number }
  | null {
  let best: { key: string; label: string; value: number } | null = null;
  for (const key of TOP_EARN_ITERATION_ORDER) {
    if (earnRateFieldPending(provenance, key)) continue;
    if (!(key in earnRates)) continue;
    const val = earnRates[key];
    if (typeof val !== "number" || !Number.isFinite(val)) continue;
    if (!best || val > best.value) {
      best = {
        key,
        label: CATEGORY_LABELS_FOR_TOP[key] ?? key,
        value: val,
      };
    }
  }
  return best;
}

// ── Earn-value unit suffix (§6 numeric-integrity fix, 2026-05-29) ─────────
//
// Earn rates are stored as a bare number in `earnRates`. For points cards
// the number is a points-per-AED multiplier → renders "2×". For cashback
// cards the same field holds a percentage → must render "5%", not "5×".
// Before this helper every renderer hard-coded "{value}×", so a 5%-cashback
// card read "5×" site-wide (caught at the PR #180 Chairman gate).
//
// The signal is `earnUnit`: a unit that STARTS with "%" (e.g. "% cashback",
// "% as ENBD Plus Points") or contains "cashback" is a percentage; one
// containing "per AED" / "per USD" / "points" / "miles" / "multiplier" is a
// points multiplier. When earnUnit is absent we fall back to the cashback
// category.
//
// "Starts with %", not "contains %": points cards carry parenthetical notes
// like "Skywards Miles per USD 1 spent (EU/UK at 50%)" — the "50%" there is a
// rate note, not the earn unit. A bare `includes("%")` mis-flagged every such
// card as cashback (caught in QA: Skywards Infinite rendered "2%" not "2×").
// Check the %/cashback branch FIRST — "% as ENBD Plus Points" contains both
// "%" and "points" and must resolve to percentage.

/** True when a card's earn values are percentages rather than
 * points-per-AED multipliers. */
export function earnIsPercentage(
  earnUnit?: string | null,
  categories?: readonly string[],
): boolean {
  const u = (earnUnit ?? "").trim().toLowerCase();
  if (u.startsWith("%") || u.includes("cashback")) return true;
  if (
    u.includes("per aed") ||
    u.includes("per usd") ||
    u.includes("multiplier") ||
    u.includes("points") ||
    u.includes("miles")
  ) {
    return false;
  }
  return (categories ?? []).some((c) => c.toLowerCase() === "cashback");
}

/** Format a single earn value with the correct unit suffix —
 * "5%" for cashback / %-denominated schemes, "2×" for points multipliers. */
export function formatEarnValue(
  value: number,
  earnUnit?: string | null,
  categories?: readonly string[],
): string {
  return earnIsPercentage(earnUnit, categories) ? `${value}%` : `${value}×`;
}

/**
 * Extract the spend basis carried by an L2 earn-unit string.
 *
 * Banks publish points against different denominators (AED 1, AED 10,
 * AED 200, USD 1). Dropping that denominator changes the meaning of the
 * number, so compact surfaces must never append a guessed `per AED 1`.
 */
export function earnRateBasis(earnUnit?: string | null): string | null {
  const unit = (earnUnit ?? "").trim();
  const perCurrency = unit.match(/\bper\s+(AED|USD)\s+([0-9]+(?:\.[0-9]+)?)/i);
  if (perCurrency) {
    const currency = perCurrency[1]?.toUpperCase();
    const amount = perCurrency[2];
    return currency && amount ? `per ${currency} ${amount}` : null;
  }
  if (/\bmultiplier\s+on\s+base\s+earn\s+rate\b/i.test(unit)) {
    return "base earn";
  }
  return null;
}

/** Format an earn rate without losing its source denominator. */
export function formatEarnRate(
  value: number,
  earnUnit?: string | null,
  categories?: readonly string[],
): string {
  const formatted = formatEarnValue(value, earnUnit, categories);
  if (earnIsPercentage(earnUnit, categories)) return formatted;
  const basis = earnRateBasis(earnUnit);
  return basis ? `${formatted} ${basis}` : formatted;
}

/** A conservative comparison key for deciding whether two raw rates are
 * actually commensurable. Percentages compare with percentages. Points rates
 * compare only when both the reward currency and spend denominator match. */
export function earnRateComparisonKey(
  earnUnit?: string | null,
  categories?: readonly string[],
): string | null {
  if (earnIsPercentage(earnUnit, categories)) return "percentage";
  const unit = (earnUnit ?? "").trim();
  const perCurrency = unit.match(
    /^(.+?)\s+per\s+(AED|USD)\s+([0-9]+(?:\.[0-9]+)?)(?:\s+spent)?/i,
  );
  if (perCurrency) {
    const reward = perCurrency[1]?.trim().toLowerCase().replace(/\s+/g, " ");
    const currency = perCurrency[2]?.toUpperCase();
    const amount = perCurrency[3];
    return reward && currency && amount
      ? `${reward}|${currency}|${amount}`
      : null;
  }
  return null;
}

interface LoungeFeature {
  type: "lounge_access";
  network: string;
  // "limited" = access exists, capped at an issuer-unpublished visit count
  // (added 13 June 2026; mirrors the Zod schema in cardsData.ts).
  scope: "unlimited" | "limited" | { visits_per_year: number };
}

type FeatureEvidenceCard = { _features?: ReadonlyArray<{ type?: unknown }>; _provenance?: Record<string, string> | null };
/** An untyped or held benefit is unknown, not evidence that none exists.
 * Supports both semantic and index-based subtree provenance. */
export function cardFeatureNeedsReview(card: FeatureEvidenceCard, featureType?: string): boolean {
  return Object.entries(card._provenance ?? {}).some(([field, state]) => {
    if (state !== "needs-review") return false;
    if (field === "_features") return true;
    if (!field.startsWith("_features.")) return false;
    if (!featureType) return true;
    const part = field.slice("_features.".length).split(".")[0];
    if (part === featureType) return true;
    if (/^\d+$/.test(part)) {
      const typed = card._features?.[Number(part)];
      return typed === undefined || typed.type === featureType;
    }
    return false;
  });
}
export function cardHasKnownFeature(card: FeatureEvidenceCard, featureType: string): boolean {
  return !cardFeatureNeedsReview(card, featureType) && (card._features ?? []).some(f => f.type === featureType);
}

export function loungeFeatureOf(card: CardForComparison): LoungeFeature | null {
  if (cardFeatureNeedsReview(card, "lounge_access")) return null;
  const features = card._features ?? [];
  for (const f of features) {
    if ((f as { type?: string }).type === "lounge_access") {
      return f as unknown as LoungeFeature;
    }
  }
  return null;
}

export function loungeDisplay(f: LoungeFeature | null): string {
  if (!f) return "None";
  if (f.scope === "unlimited") return `${f.network} — unlimited`;
  if (f.scope === "limited") return `${f.network} — visits capped`;
  if (typeof f.scope === "object" && "visits_per_year" in f.scope) {
    return `${f.network} — ${f.scope.visits_per_year} visits/yr`;
  }
  return f.network;
}

function loungeScore(f: LoungeFeature | null): number {
  if (!f) return 0;
  if (f.scope === "unlimited") return Number.POSITIVE_INFINITY;
  // "limited" (capped, count unknown) ranks below any card with a known
  // positive visit count and far below unlimited — the conservative,
  // honest placement when the issuer doesn't publish the cap.
  if (f.scope === "limited") return 1;
  if (typeof f.scope === "object" && "visits_per_year" in f.scope) {
    return f.scope.visits_per_year;
  }
  return 1;
}

function welcomeHeadlineFor(card: CardForComparison): string {
  const wb = card.welcomeBonus;
  if (!wb) return "—";
  if (typeof wb === "string") return wb;
  if (isStructuredWelcomeBonus(wb)) {
    return wb.headline ?? welcomeBonusDisplay(wb);
  }
  if (isBifurcatedWelcomeBonus(wb)) {
    return welcomeBonusDisplay(wb);
  }
  return "—";
}

/** Pick a winner where lower is better (fees, minimum salary). */
function lowerWins(a: number | null, b: number | null): ComparisonWinner {
  if (a === null && b === null) return "none";
  if (a === null) return "right";
  if (b === null) return "left";
  if (a === b) return "tie";
  return a < b ? "left" : "right";
}

/** Pick a winner where higher is better (earn rate, lounge generosity). */
function higherWins(a: number, b: number): ComparisonWinner {
  if (a === b) return "tie";
  return a > b ? "left" : "right";
}

/** A separately evidenced income floor is display-only, even when the
 * remaining eligibility conditions are on hold. Never feed it to a ranker. */
export function comparisonPublishedIncome(
  card: Pick<CardForComparison, "eligibility" | "_provenance" | "_fieldEvidence">,
  now = new Date(),
) {
  const { minSalary, invitationOnly, publishedMinMonthlyIncome: amount, publishedIncomeBasis: basis } = card.eligibility;
  const key = "eligibility.publishedMinMonthlyIncome";
  if (minSalary !== null || invitationOnly || card._provenance?.["eligibility.invitationOnly"] === "needs-review"
    || card._provenance?.[key] !== "editor-confirmed" || !card._fieldEvidence?.[key]?.length
    || card._provenance?.["eligibility.publishedIncomeBasis"] === "needs-review"
    || amount === undefined || !Number.isFinite(amount) || amount <= 0) return null;
  // A bank recheck renews only this field, never the card's lastVerified
  // or matching eligibility. Bind the receipt to the exact L2 evidence.
  const pin = card._fieldEvidence[key][0];
  const check = incomeChecks.find(r => r.product === pin.productScope);
  const normalise = (url: string) => url.replace("https://www.dib.ae/", "https://dib.ae/");
  if (check && (check.held || check.pin !== pin.rawTextSha256 || check.amount !== amount
    || check.basis !== (basis ?? "income") || normalise(check.sourceUrl) !== normalise(pin.sourceUrl)
    || !check.sha256?.match(/^[a-f0-9]{64}$/) || !check.verifiedOn || !check.line)) return null;
  const day = 86_400_000;
  const dubaiDay = (ms: number) => Math.floor((ms + 4 * 3_600_000) / day);
  const age = dubaiDay(now.getTime()) - dubaiDay(Date.parse(check?.verifiedOn ?? pin.capturedAt));
  if (!(age >= 0 && age <= 30)) return null;
  const label = basis === "salary" ? "Published minimum salary"
    : basis === "salaried-applicants" ? "Minimum salary (salaried applicants)" : "Published minimum income";
  return { label, amount: formatAED(amount) };
}

/** Build the canonical 6-row comparison spec for two cards. Pure: the
 * Astro component does no number-crunching beyond rendering this. */
export function cardComparisonRows(
  left: CardForComparison,
  right: CardForComparison,
  now = new Date(),
): ComparisonRow[] {
  const rows: ComparisonRow[] = [];

  // 1. Annual fee (year 2+)
  {
    const lFee = left.annualFee.amount;
    const rFee = right.annualFee.amount;
    const lPending = cardFeeNeedsReview(left, "annualFee");
    const rPending = cardFeeNeedsReview(right, "annualFee");
    const scopedFee = (card: CardForComparison, pending: boolean) => {
      if (pending) return "Pending";
      const { amount, qual } = annualFeeLabel(card, { separateVatLabel: true });
      return card.standardFeeConditions && qual ? `${amount} · ${qual}` : amount;
    };
    rows.push({
      key: "annualFee",
      label: "Annual fee (year 2+)",
      mobileLabel: "Annual fee",
      subtext: "year 2+",
      leftValue: scopedFee(left, lPending),
      rightValue: scopedFee(right, rPending),
      winner: lPending || rPending || left.standardFeeConditions || right.standardFeeConditions
        || (left.vatPolicy ?? "inclusive") !== (right.vatPolicy ?? "inclusive") ? "none" : lowerWins(lFee, rFee),
    });
  }

  // 2. Joining fee (year 1). A null here means the bank publishes no
  // joining fee for the card — which is not the same as a verified
  // AED 0 — so a one-sided null never takes the winner highlight, and
  // a row where neither card has a published joining fee is omitted
  // rather than rendered as "— vs —".
  {
    const lJoin = left.joiningFee?.amount ?? null;
    const rJoin = right.joiningFee?.amount ?? null;
    const lPending = cardFeeNeedsReview(left, "joiningFee");
    const rPending = cardFeeNeedsReview(right, "joiningFee");
    const vatUnspecified = ((lJoin ?? 0) > 0 && left.joiningFee?.vatTreatment === "unspecified")
      || ((rJoin ?? 0) > 0 && right.joiningFee?.vatTreatment === "unspecified");
    if (lJoin !== null || rJoin !== null || lPending || rPending) {
      rows.push({
        key: "joiningFee",
        label: "Joining fee (year 1)",
        mobileLabel: "Joining fee",
        subtext: "year 1",
        leftValue: lPending ? "Pending" : lJoin === null ? "—" : formatAED(lJoin),
        rightValue: rPending ? "Pending" : rJoin === null ? "—" : formatAED(rJoin),
        winner:
          lPending || rPending || vatUnspecified || lJoin === null || rJoin === null
            || (left.vatPolicy ?? "inclusive") !== (right.vatPolicy ?? "inclusive") ? "none" : lowerWins(lJoin, rJoin),
      });
    }
  }

  // 3. Minimum salary
  {
    const lInvite = left.eligibility.invitationOnly === true;
    const rInvite = right.eligibility.invitationOnly === true;
    const lSalary = lInvite || left._provenance?.eligibility === "needs-review" || left._provenance?.["eligibility.minSalary"] === "needs-review" ? null : left.eligibility.minSalary;
    const rSalary = rInvite || right._provenance?.eligibility === "needs-review" || right._provenance?.["eligibility.minSalary"] === "needs-review" ? null : right.eligibility.minSalary;
    const leftFloor = comparisonPublishedIncome(left, now);
    const rightFloor = comparisonPublishedIncome(right, now);
    const value = (card: CardForComparison, floor: ReturnType<typeof comparisonPublishedIncome>) =>
      floor ? `${floor.amount}/mo · ${floor.label}. Other conditions unconfirmed.` : cardSalaryLabel(card, { perMonth: true });
    rows.push({
      key: "minSalary",
      label: leftFloor || rightFloor ? "Salary or income" : "Minimum salary",
      mobileLabel: leftFloor || rightFloor ? "Salary or income" : "Min salary",
      leftValue: value(left, leftFloor),
      rightValue: value(right, rightFloor),
      winner: lSalary === null || rSalary === null ? "none" : lowerWins(lSalary, rSalary),
    });
  }

  // 4. Top earn rate (single highest non-base category)
  {
    const lTop = topEarnEntry(left.earnRates as Record<string, unknown>, left._provenance);
    const rTop = topEarnEntry(right.earnRates as Record<string, unknown>, right._provenance);
    const lValue = lTop
      ? `${lTop.label} ${formatEarnRate(lTop.value, left.earnUnit, left.categories)}`
      : "—";
    const rValue = rTop
      ? `${rTop.label} ${formatEarnRate(rTop.value, right.earnUnit, right.categories)}`
      : "—";
    let winner: ComparisonWinner;
    if (!lTop || !rTop) winner = "none";
    else {
      const leftKey = earnRateComparisonKey(left.earnUnit, left.categories);
      const rightKey = earnRateComparisonKey(right.earnUnit, right.categories);
      winner = leftKey && leftKey === rightKey
        ? higherWins(lTop.value, rTop.value)
        : "none";
    }
    rows.push({
      key: "topEarn",
      label: "Top earn rate",
      leftValue: lValue,
      rightValue: rValue,
      winner,
    });
  }

  // 5. Welcome bonus — never highlighted (temporal + bundled)
  {
    rows.push({
      key: "welcome",
      label: "Welcome bonus",
      leftValue: welcomeHeadlineFor(left),
      rightValue: welcomeHeadlineFor(right),
      winner: "none",
    });
  }

  // 6. Lounge access
  {
    const lF = loungeFeatureOf(left);
    const rF = loungeFeatureOf(right);
    const lPending = cardFeatureNeedsReview(left, "lounge_access");
    const rPending = cardFeatureNeedsReview(right, "lounge_access");
    rows.push({
      key: "lounge",
      label: "Lounge access",
      leftValue: lPending ? "Pending" : loungeDisplay(lF),
      rightValue: rPending ? "Pending" : loungeDisplay(rF),
      winner: lPending || rPending || (!lF && !rF) ? "none" : higherWins(loungeScore(lF), loungeScore(rF)),
    });
  }

  return rows;
}

export function annualFeeWaiverDisplay(
  v: StructuredAnnualFeeWaiver | string | null | undefined,
): string {
  if (v === undefined || v === null) return "";
  if (typeof v === "string") return v;
  const parts: string[] = [];
  if (v.year_one_waived) parts.push("year-one waived");
  if (v.ongoing_threshold_aed !== null && v.ongoing_threshold_aed !== undefined) {
    if (v.ongoing_threshold_aed === 0) {
      // A zero threshold means the ongoing waiver is unconditional —
      // "AED 0 annual spend ongoing" read like a glitch (10 June 2026
      // fresh-eyes audit, seen on the card-finder fee chips).
      parts.push("no ongoing spend requirement");
    } else {
      const period = v.threshold_period === "monthly" ? "monthly" : "annual";
      parts.push(
        `AED ${v.ongoing_threshold_aed.toLocaleString()} ${period} spend ongoing`,
      );
    }
  }
  let s = parts.join(", ");
  if (s.length > 0) s = s.charAt(0).toUpperCase() + s.slice(1);
  if (v.notes) s += s ? ` (${v.notes})` : v.notes;
  return s;
}
