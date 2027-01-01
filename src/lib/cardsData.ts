// Card data layer (L2) — Audit 06: typed features + structured welcomeBonus +
// structured annualFeeWaiver + earn caps.
//
// Loads + validates `src/data/cards.json` — the canonical, machine-readable
// store for every card's attributes. Editorial prose lives separately in
// `src/content/cards/<slug>.mdx` (L3); pages join L2 + L3 by slug.
//
// Schema evolution from Audit 05:
//   - welcomeBonus: string  →  structured object { amount, unit, spend_threshold_aed, qualify_window_days, headline_value_aed }
//   - annualFeeWaiver: string → structured object { year_one_waived, ongoing_threshold_aed, threshold_period }
//   - perks: string[]       →  kept (free-text fallback for stuff not yet typed)
//   - _features: NEW       —  discriminated union of 14 typed perk types
//   - earnRates._caps: NEW  —  monthly cap totals + per-category caps
//
// Per Karim's rule: the scraper does NOT write _features. Editor reads
// scraper-output free-text perks (in _scraped_freetext) and adds typed
// _features by hand. Provenance for _features is always "editor-confirmed".

import { z } from "astro/zod";
import cardsJson from "../data/cards.json";
import { publicCardFacts } from "./cardPublicFacts";
import { hasApplicationHold, hasCurrentApplicationProfile } from "./cardAvailability";
import { welcomeBonusRank, cardHasKnownFeature } from "./cardsDataFormat";
import { hasUsableSalaryMinimum } from "./cardEligibility";

const NETWORK = z.enum([
  "Visa",
  "Mastercard",
  // One issuer product family offering a choice of network variants. This
  // does not assert that all variants share every network-specific benefit.
  "Visa + Mastercard",
  "Amex",
  // 2026-05-20 audit: ENBD Diners Club Credit Card is its own network
  // (was incorrectly tagged as Mastercard in the original scrape).
  "Diners Club",
  // Duo Credit Card carries both Diners Club and Mastercard physical cards.
  "Diners Club + Mastercard",
]);
const EMPLOYMENT_TYPE = z.enum([
  "salaried",
  "self-employed",
  "business-owner",
  "any",
]);
const CARD_CATEGORY = z.enum([
  "travel",
  "cashback",
  "shopping",
  "dining",
  "lifestyle",
  "co-brand",
  "Islamic",
]);

// ── PartnerBrand enum (C1) ───────────────────────────────────────────────
//
// Brand-affinity filter slugs. Codified from the May 2026
// `uaecreditcardmatch.com` competitor analysis Q5 list (20 slugs) plus two
// UAE co-brand staples (du, careem) the competitor missed. Each slug names
// the brand cluster the editor folds together when typing partnerBrands[]
// (per the C1.1 backfill SOP). New slugs require Chairman approval per
// Charter §1.
//
// The single-line JSDoc per slug is the contract the editor SOP references
// when deciding which slug a co-brand mention belongs to.
const PARTNER_BRAND = z.enum([
  /** Emaar group: Dubai Mall, Address Hotels, Burj Khalifa, U by Emaar. */
  "emaar",
  /** Majid Al Futtaim: Carrefour, SHARE, City Centres, MAF malls, VOX. */
  "majid-al-futtaim",
  /** LuLu Hypermarket and LuLu rewards. */
  "lulu",
  /** noon Group: noon.com, noon Minutes, noon Food, NowNow, Namshi. */
  "noon",
  /** Talabat food delivery. */
  "talabat",
  /** ADNOC fuel network and Oasis stores. */
  "adnoc",
  /** ENOC / EPPCO fuel network plus YES Card loyalty. */
  "enoc",
  /** Al-Futtaim Blue Rewards: IKEA, ACE, M&S, Toys R Us, Robinsons. */
  "al-futtaim",
  /** Etihad Airways and Etihad Guest miles. */
  "etihad",
  /** Emirates Airline and Skywards miles. */
  "skywards",
  /** Marriott Bonvoy hotels and rewards. */
  "marriott",
  /** Booking.com travel platform. */
  "booking-com",
  /** Amazon.ae marketplace. */
  "amazon-ae",
  /** Shukran loyalty: Centrepoint, MAX, Splash, Lifestyle, Babyshop,
   *  Shoemart, Homebox, Styli. */
  "shukran",
  /** Aldar properties, Yas Island, Yas Mall (Darna programme). */
  "aldar",
  /** GEMS Education: school fees, bus, canteen, uniforms. */
  "gems",
  /** dnata Travel and Emirates Leisure Retail. */
  "dnata",
  /** Air Arabia airline and AirRewards. */
  "air-arabia",
  /** Etisalat: Smiles app, Smiles rewards, elGrocer. */
  "etisalat",
  /** Choithrams supermarkets. */
  "choithrams",
  /** du telco rewards (not in competitor Q5; UAE-reality addition). */
  "du",
  /** Careem rides and Careem Plus (not in competitor Q5; UAE-reality
   *  addition). */
  "careem",
]);

export type PartnerBrand = z.infer<typeof PARTNER_BRAND>;

/** Per-field provenance — used by the matcher to filter unverified fields. */
const PROVENANCE = z.enum([
  "scraped",
  "editor-confirmed",
  "editor-corrected",
  "needs-review",
  // Chairman-ratified 12 June 2026 (editor-confirmed-null sentinel brief):
  // "this field is null because the editor deliberately nulled it (e.g. an
  // expired welcome cycle)" — distinct from needs-review/absent, and
  // preserved by the weekly scrape merge like the other editor-* states.
  "editor-confirmed-null",
]);

// ── Structured welcomeBonus + annualFeeWaiver ────────────────────────────

const REWARD_UNIT = z.enum([
  "skywards_miles",
  "etihad_guest_miles",
  "qatar_avios",
  "saudia_alfursan",
  "share_points",
  "lulu_points",
  "upoints",
  "fab_rewards",
  "enbd_plus_points",
  "enbd_smiles",
  "adcb_touchpoints",
  "mashreq_salaam",
  "aed_cashback",
  "aed_voucher",
  "aed_credit",
  // ─── 2026-05-20 audit additions (Phase 1 closeout) ───────────────────────
  // Formal recognition of programmes that already exist in cards.json but
  // weren't enumerated. Additive — backwards compatible. Pending Chairman
  // sign-off as a Charter operating-doc amendment.
  "darna_points",
  "dnata_points",
  "marriott_bonvoy_points",
  "noon_credits",
  "red_points",
]);

const WelcomeBonus = z.object({
  amount: z.number().nonnegative(),
  unit: REWARD_UNIT,
  spend_threshold_aed: z.number().nonnegative().nullable(),
  qualify_window_days: z.number().int().positive().nullable(),
  /** Editor-estimated AED equivalent value. Optional, but build-time
   * warning fires if absent on structured form (so sorting / comparison
   * work across cards). Editor backfills via the SOP at
   * .council/sops/features-typing.md when the cycle catches it. */
  headline_value_aed: z.number().nonnegative().optional(),
  /** Phase 2a.0 (2026-05-20): publication's one-line summary, ≤90 chars,
   * AED-first, no marketing language. The matcher prefers this over the
   * derived display string when present. Notes remain the full footnote. */
  headline: z.string().max(90).optional(),
  /** Free-text qualifier kept for display, e.g. "first 3 billing statements". */
  notes: z.string().optional(),
});

/** Bifurcated welcome bonus — for cards that pay different bonuses
 * with vs without salary transfer. At least one branch must be set;
 * the matcher renders the relevant branch based on the reader's
 * salary-transfer filter. */
const WelcomeBonusBifurcated = z
  .object({
    with_salary_transfer: WelcomeBonus.optional(),
    without_salary_transfer: WelcomeBonus.optional(),
  })
  .refine(
    (v) => v.with_salary_transfer !== undefined || v.without_salary_transfer !== undefined,
    "Bifurcated welcomeBonus must set at least one of with_salary_transfer / without_salary_transfer",
  );

const AnnualFeeWaiver = z.object({
  year_one_waived: z.boolean(),
  ongoing_threshold_aed: z.number().nonnegative().nullable(),
  threshold_period: z.enum(["annual", "monthly"]).default("annual"),
  notes: z.string().optional(),
});

// ── Typed feature discriminated union (14 types) ─────────────────────────

const CinemaBogoFeature = z.object({
  type: z.literal("cinema_bogo"),
  operator: z.string(), // "VOX", "Reel", "Roxy"
  max_per_month: z.union([z.number().nonnegative(), z.literal("unlimited")]),
  fb_discount_pct: z.number().min(0).max(100).nullable().optional(),
  min_monthly_spend_aed: z.number().nonnegative().nullable().optional(),
  notes: z.string().optional(),
});

const EntertainerBogoFeature = z.object({
  type: z.literal("entertainer_bogo"),
  program: z.string().default("The Entertainer"),
  scope: z.enum(["unlimited", "limited"]).default("unlimited"),
  notes: z.string().optional(),
});

const LoungeAccessFeature = z.object({
  type: z.literal("lounge_access"),
  network: z.string(), // "DragonPass", "Visa Airport Companion", "Priority Pass", "Marhaba"
  scope: z.union([
    z.literal("unlimited"),
    // "limited": lounge access exists but is capped at a visit count the
    // issuer does not publish — distinct from "unlimited" and from a known
    // visits_per_year. Added 13 June 2026 to resolve the SHARE Signature
    // contradiction (typed unlimited vs review prose "capped, not unlimited
    // like the Infinite"); §6 bars inventing a visit number.
    z.literal("limited"),
    z.object({ visits_per_year: z.number().int().positive() }),
  ]),
  geo: z.array(z.enum(["UAE", "ME", "global"])).default(["UAE"]),
  notes: z.string().optional(),
});

const HotelDiscountFeature = z.object({
  type: z.literal("hotel_discount"),
  operator: z.string(), // "Emaar", "MAF", "Marriott", "Atlantis", "Address"
  discount_pct: z.number().min(0).max(100),
  scope: z.string().optional(), // free-text qualifier ("F&B and spa", "stays only")
});

const HotelEarnBoostFeature = z.object({
  type: z.literal("hotel_earn_boost"),
  operator: z.string(),
  earn_pct: z.number().min(0).max(100),
  notes: z.string().optional(),
});

const GolfFeature = z.object({
  type: z.literal("golf"),
  discount_pct: z.number().min(0).max(100),
  courses_count: z.number().int().nonnegative().optional(),
  scope: z.enum(["UAE", "global"]).default("UAE"),
});

const StatusMatchFeature = z.object({
  type: z.literal("status_match"),
  program: z.string(), // "Skywards", "Etihad Guest", "U by Emaar"
  tier: z.string(), // "Silver", "Platinum"
  duration: z.enum(["year_one", "ongoing"]).default("year_one"),
});

const InsuranceLifeFeature = z.object({
  type: z.literal("insurance_life"),
  cover_aed: z.number().nonnegative(),
});

const InsuranceTravelFeature = z.object({
  type: z.literal("insurance_travel"),
  scope: z.string().optional(),
});

const ConciergeFeature = z.object({
  type: z.literal("concierge"),
  scope: z.enum(["24/7", "business_hours"]).default("24/7"),
});

const TransitCardFeature = z.object({
  type: z.literal("transit_card"),
  /** Networks the card is enrolled into for tap-to-pay. */
  networks: z.array(
    z.enum(["Nol", "Salik", "RTA bus", "Dubai Ferry", "RTA parking"]),
  ),
  notes: z.string().optional(),
});

const ValetFeature = z.object({
  type: z.literal("valet"),
  location: z.string(),
  scope: z.string().optional(),
});

const RoadsideAssistanceFeature = z.object({
  type: z.literal("roadside_assistance"),
  scope: z.enum(["uae", "gcc", "global"]).default("uae"),
});

const TravelDeskDiscountFeature = z.object({
  type: z.literal("travel_desk_discount"),
  flights_pct: z.number().min(0).max(100),
  holiday_pct: z.number().min(0).max(100),
  desk_name: z.string().optional(),
});

const Feature = z.discriminatedUnion("type", [
  CinemaBogoFeature,
  EntertainerBogoFeature,
  LoungeAccessFeature,
  HotelDiscountFeature,
  HotelEarnBoostFeature,
  GolfFeature,
  StatusMatchFeature,
  InsuranceLifeFeature,
  InsuranceTravelFeature,
  ConciergeFeature,
  TransitCardFeature,
  ValetFeature,
  RoadsideAssistanceFeature,
  TravelDeskDiscountFeature,
]);

// ── Earn caps ────────────────────────────────────────────────────────────

const EarnCaps = z.object({
  /** Total cashback/points cap per calendar month, in AED. */
  monthly_max_aed: z.number().nonnegative().nullable().optional(),
  /** Per-category monthly caps, AED-denominated. */
  per_category: z
    .record(
      z.string(),
      z.object({ monthly_aed: z.number().nonnegative() }),
    )
    .optional(),
  /** Some cards require min monthly spend to earn anything. */
  min_monthly_spend_to_qualify_aed: z.number().nonnegative().nullable().optional(),
});

// ── Card schema ──────────────────────────────────────────────────────────

// Every earn-rate category L2 carries. Zod strips undeclared keys, so a
// category missing from this list is silently deleted at module load and
// never reaches a page — the opposite of the fail-fast contract this module
// advertises. That is what happened to `partnerBrands` on 22 cards:
// EarnRateTable.astro added it to CATEGORY_LABELS on 20 May 2026 with a
// comment saying it was there so the headline partner rate "doesn't silently
// drop from the table", and it dropped anyway, one layer earlier, for
// sixteen weeks. `utilities` (12 cards) and `insurance` (9) went the same
// way. Found 10 September 2026.
//
// tests/cards/earn-rate-categories.test.ts fails if cards.json gains a
// category this schema does not declare.
const EarnRates = z
  .object({
    dining: z.number().optional(),
    groceries: z.number().optional(),
    shopping: z.number().optional(),
    travel: z.number().optional(),
    fuel: z.number().optional(),
    entertainment: z.number().optional(),
    /** Narrow subscription categories, not a boost for all entertainment/online spend. */
    digitalEntertainment: z.number().optional(),
    aiSubscriptions: z.number().optional(),
    online: z.number().optional(),
    international: z.number().optional(),
    partnerBrands: z.number().optional(),
    utilities: z.number().optional(),
    insurance: z.number().optional(),
    supermarkets: z.number().optional(),
    quickServiceRestaurants: z.number().optional(),
    autoDealers: z.number().optional(),
    education: z.number().optional(),
    government: z.number().optional(),
    realEstate: z.number().optional(),
    telecom: z.number().optional(),
    charity: z.number().optional(),
    transport: z.number().optional(),
    europe: z.number().optional(),
    airfare: z.number().optional(),
    hotels: z.number().optional(),
    cinema: z.number().optional(),
    /** null = no confirmed universal base. Scoped rows are display-only. */
    everythingElse: z.number().nullable(),
  })
  .extend({ _caps: EarnCaps.optional() });

/** Source-qualified display rows, never calculator/ranking inputs. A regional
 * or named-merchant rate must not be forced into a universal base field. */
export const ScopedEarnRateSchema = z.object({
  key: z.string().regex(/^[a-z][a-z0-9-]*$/),
  label: z.string().min(1).max(140),
  value: z.number().finite().nonnegative(),
  unit: z.string().min(1).max(120),
  denominator: z.object({ amount: z.number().finite().positive(), currency: z.enum(["AED", "USD"]) }).nullable(),
  scope: z.string().min(1).max(1800),
  bound: z.enum(["exact", "upper"]),
}).refine(row => row.unit.startsWith("percent ") ? row.denominator === null : row.denominator !== null,
  "Native earning rows need an explicit spend denominator; percentage rows have no separate denominator");

// Free-text fields that the scraper writes verbatim — kept around so the
// editor can read them when authoring typed _features. Once a field is
// typed, the freetext copy can be dropped on review.
const ScrapedFreetext = z
  .object({
    welcomeBonus: z.string().optional(),
    annualFeeWaiver: z.string().optional(),
    perks: z.array(z.string()).default([]),
    /** C1 — raw evidence trail for partner-brand mentions in the source
     *  markdown. Editor maps these onto PartnerBrand slugs per the C1.1
     *  SOP. Joined with "; " separator by the normaliser. */
    partnerBrands: z.string().optional(),
  })
  .partial();

export const CardDataSchema = z.object({
  bank: z.string(),
  name: z.string(),
  network: NETWORK,
  categories: z.array(CARD_CATEGORY).default([]),

  joiningFee: z
    .object({
      amount: z.number().nonnegative(),
      currency: z.literal("AED").default("AED"),
      /** The issuer quotes an amount without stating its VAT treatment. */
      vatTreatment: z.literal("unspecified").optional(),
    })
    .optional(),
  annualFee: z.object({
    amount: z.number().nonnegative(),
    currency: z.literal("AED").default("AED"),
  }),
  /** A published baseline, not an unconditional first-year charge. */
  standardFeeConditions: z.enum(["waiver-terms", "introductory-offer-unconfirmed", "renewal-only", "renewal-waiver", "standard-only", "kfs-renewal-cohort"]).optional(),
  /**
   * Either the structured object (preferred), a legacy free-text string,
   * or null (no waiver path). Pages render the structured form when
   * present, fall through to the string for cards still on freetext.
   */
  annualFeeWaiver: z.union([AnnualFeeWaiver, z.string()]).nullable().optional(),
  /** null is an unconfirmed/variable exact fee, never a zero-cost claim. */
  fxFee: z.number().min(0).max(10).nullable(),
  fxFeeUpperBound: z.object({
    amount: z.number().min(0).max(10),
    unit: z.literal("percent"),
    vatTreatment: z.enum(["inclusive", "exclusive"]),
    scope: z.enum(["issuer-fx-charges", "issuer-processing-only"]),
    schemeCharges: z.enum(["additional", "included"]),
  }).optional(),
  /** Explicit issuer-only fee, not a total foreign-currency conversion cost.
   * Scheme charges may be additional; consumers must retain the qualifier. */
  fxFeeScope: z.enum(["issuer-processing-only", "issuer-fx-charges-only"]).optional(),
  fxFeeVatTreatment: z.enum(["inclusive", "exclusive", "not-applicable"]).optional(),
  interestRate: z
    .object({ monthly: z.number(), annual: z.number().optional() })
    .optional(),
  minPayment: z.string().optional(),
  cashAdvanceFee: z.string().optional(),

  loyaltyProgram: z.string().optional(),
  earnRates: EarnRates,
  scopedEarnRates: z.array(ScopedEarnRateSchema).min(1).optional(),
  earnUnit: z.string().optional(),

  /** Either structured WelcomeBonus, the bifurcated form (different
   * bonus with vs without salary transfer), a legacy free-text string,
   * or null (no welcome bonus published). */
  welcomeBonus: z
    .union([WelcomeBonus, WelcomeBonusBifurcated, z.string()])
    .nullable()
    .optional(),
  /** Legacy: editor-estimated point/mile count. DEPRECATED 2026-06-11 —
   * raw counts of different currencies are not comparable, so this no
   * longer drives any sort path; ranking surfaces use
   * compareByWelcomeValue (cardsDataFormat.ts). Retained as data only. */
  welcomeBonusValue: z.number().optional(),

  /** Sharia compliance — first-class boolean. Distinct from the `Islamic`
   * tag in `categories` which is for filtering UI only; this field
   * captures whether the issuer represents the card as Sharia-compliant
   * under AAOIFI standards. Editor-confirmed, not scraped. */
  sharia: z.boolean().optional(),

  eligibility: z.object({
    /** null = product-specific salary threshold not confirmed/published.
     * It is never zero, and is excluded from salary-qualified recommendations. */
    minSalary: z.number().nonnegative().nullable(),
    /** Published income floor only; not a salary filter or eligibility decision. */
    publishedMinMonthlyIncome: z.number().positive().optional(),
    publishedIncomeBasis: z.enum(["salary", "salaried-applicants"]).optional(),
    /** null = not confirmed; never silently coerced to "not required". */
    salaryTransferRequired: z.boolean().nullable(),
    residencyRequired: z.boolean().nullable(),
    employmentTypes: z.array(EMPLOYMENT_TYPE).default(["salaried"]),
    minAge: z.number().optional(),
    maxAge: z.number().optional(),
    nationalities: z.string().optional(),
    documents: z.array(z.string()).default([]),
    /** Phase 2a.0 (2026-05-20): when true, the card is issued by
     * invitation only (Priority Banking AUM gate, World Elite tier
     * gate, etc). UI hides the minSalary block and renders a single
     * "Invitation only" qualifier chip. Retires the `minSalary: 250000`
     * sentinel that Phase 1 used as a workaround. */
    invitationOnly: z.boolean().default(false),
  }),

  /** Phase 2a.0 (2026-05-20): structured discontinuation marker.
   * Retires the `annualFeeWaiver.notes` workaround Phase 1 used.
   * UI: SpecCard renders a gold "No longer accepting applications"
   * chip in the head row; the finder filters discontinued cards out
   * of the ranked top-6 unless the reader opts in. */
  discontinuedForNewApplicants: z
    .object({
      /** ISO date the bank stopped accepting applications. */
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      /** Short reader-facing explanation, ≤200 chars. */
      note: z.string().max(200).optional(),
    })
    .optional(),

  /** A current invitation-only description does not by itself establish that
   * new invitations/applications are available. No closure date is invented. */
  applicationAvailability: z.literal("unconfirmed").optional(),

  /** Free-text perks. Kept as fallback for benefits not yet in _features. */
  perks: z.array(z.string()).default([]),
  /** Typed feature array. The matcher reads ONLY this. */
  _features: z.array(Feature).default([]),

  /**
   * Brand-affinity taxonomy (C1, May 2026). When a card carries a co-brand
   * relationship or earns boosted points at a specific UAE retailer / airline
   * / hotel group, that brand slug goes here. Editor-typed only — the
   * scraper writes raw evidence to `_scraped_freetext.partnerBrands` for
   * the editor to map onto slugs per the C1.1 backfill SOP. Charter §6:
   * no LLM mapping from freetext to slugs.
   *
   * Optional with no default — absence is meaningful (the audit relies on
   * `_provenance.partnerBrands === "needs-review"` to detect unbackfilled
   * cards). Empty array vs undefined are NOT equivalent.
   */
  partnerBrands: z.array(PARTNER_BRAND).optional(),

  transferPartners: z.array(z.string()).default([]),

  applyUrl: z.url().optional(),
  kfsUrl: z.url().optional(),
  lastVerified: z.coerce.date(),
  sources: z.array(z.url()).min(1),
  /** Name the checked documents without serving the issuer's links. The
   * canonical URLs and source receipts are still required for audit. */
  publicIssuerReferences: z.object({
    mode: z.literal("text-only"),
    documents: z.array(z.object({
      title: z.string().trim().min(1).max(100).regex(/^[^<>:/]+$/),
      detail: z.string().trim().min(1).max(240).regex(/^(?!.*(?:https?:|www\.|<|>))/i),
    })).min(1),
  }).optional(),
  /** Offline/manual primary-source maintenance; never silently enrolled in
   * the existing paid scraper/monitor fleet. */
  refreshMode: z.literal("manual-primary").optional(),

  /** Phase 2a.2.3 (2026-05-20): VAT treatment of stored fee figures.
   * "inclusive" (default) = AED amounts in this record already include 5% UAE VAT.
   * "exclusive" = AED amounts are pre-VAT; UI must retain that qualifier
   * unless using an independently supported tax-inclusive calculation. */
  vatPolicy: z.enum(["inclusive", "exclusive"]).default("inclusive"),

  /** Per-field provenance map. Keys mirror dotted paths into the data. */
  _provenance: z.record(z.string(), PROVENANCE).default({}),
  /** Field-level primary-source audit trail. Observed dates do not replace
   * lastVerified; an individual field review is not a whole-card refresh. */
  _fieldEvidence: z.record(z.string(), z.array(z.object({
    parserId: z.string().min(1),
    productScope: z.string().min(1),
    unit: z.string().min(1),
    vatTreatment: z.enum(["inclusive", "exclusive", "not-applicable"]),
    sourceUrl: z.url(),
    capturedAt: z.string().datetime(),
    sourceTextSha256: z.string().regex(/^[a-f0-9]{64}$/),
    sourceBodySha256: z.string().regex(/^[a-f0-9]{64}$/).nullable(),
    sourceRepresentation: z.enum(["http-decoded-response-body", "visible-main-dom-and-accessibility-snapshot", "pdftotext-layout", "pypdf-plain", "pypdf-layout"]).default("http-decoded-response-body"),
    captureMethod: z.enum(["public-http-reader", "normal-public-browser-ui"]).default("public-http-reader"),
    sourceSnapshotSha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
    sourceScope: z.string().optional(),
    sourceExtraction: z.enum(["pdftotext-layout", "pypdf-plain", "pypdf-layout", "http-decoded-readable-text", "http-decoded-html-excerpt"]).optional(),
    sourceStartByte: z.number().int().nonnegative().optional(),
    sourceEndByte: z.number().int().nonnegative().optional(),
    firstLine: z.number().int().positive(),
    lastLine: z.number().int().positive(),
    rawText: z.string().min(1),
    rawTextSha256: z.string().regex(/^[a-f0-9]{64}$/),
  }).refine(v => v.lastLine >= v.firstLine, "source evidence lines must be ordered")
    .refine(v => v.sourceRepresentation === "visible-main-dom-and-accessibility-snapshot"
      ? v.sourceBodySha256 === null && v.captureMethod === "normal-public-browser-ui" && v.sourceSnapshotSha256 !== undefined
      : v.sourceRepresentation === "pdftotext-layout"
      ? v.sourceBodySha256 !== null && v.captureMethod === "public-http-reader" && v.sourceSnapshotSha256 === undefined
        && (v.sourceExtraction === undefined || v.sourceExtraction === "pdftotext-layout")
      : v.sourceRepresentation === "pypdf-plain"
      ? v.sourceBodySha256 !== null && v.captureMethod === "public-http-reader" && v.sourceSnapshotSha256 === undefined
        && v.sourceExtraction === "pypdf-plain" && !!v.sourceScope
      : v.sourceRepresentation === "pypdf-layout"
      ? v.sourceBodySha256 !== null && v.captureMethod === "normal-public-browser-ui" && v.sourceSnapshotSha256 === undefined
        && v.sourceExtraction === "pypdf-layout" && v.sourceScope !== undefined
      : v.sourceBodySha256 !== null,
      "DOM evidence needs a snapshot without HTTP bytes; PDF text needs original-document bytes and the declared extraction method"))).optional(),
  /** Visible unresolved source conflicts, not a machine guess at resolution. */
  _dataIssues: z.record(z.string(), z.string().min(1)).optional(),
  _lastScraped: z.string().nullable().default(null),
  /** ISO date string. Required as of Stage 1 schema hardening (2026-05-10):
   * every card must have an editorial review date. Future PRs that touch
   * a card's data without updating _lastReviewed will be flagged in the
   * council sign-off. */
  _lastReviewed: z
    .string()
    .refine((s) => !Number.isNaN(Date.parse(s)), "_lastReviewed must be an ISO date string"),
  /** Raw scraper output kept verbatim so the editor can author typed
   * fields from it. Optional. */
  _scraped_freetext: ScrapedFreetext.optional(),
}).refine(c => c.fxFeeUpperBound === undefined || c.fxFee === null,
  "A variable FX upper bound requires fxFee:null; it is not an exact scalar fee")
  .refine(c => c.scopedEarnRates === undefined || new Set(c.scopedEarnRates.map(r => r.key)).size === c.scopedEarnRates.length,
    "Scoped earning keys must be unique")
  .refine(c => c.scopedEarnRates === undefined || c.scopedEarnRates.every(row => (c._fieldEvidence?.[`scopedEarnRates.${row.key}`]?.length ?? 0) > 0),
    "Every scoped earning row needs its own source evidence")
  .refine(c => c.eligibility.publishedMinMonthlyIncome === undefined ||
    (c.eligibility.minSalary === null && (c._fieldEvidence?.["eligibility.publishedMinMonthlyIncome"]?.length ?? 0) > 0),
    "Published income floors require exact source evidence and stay separate from salary matching")
  .refine(c => c.eligibility.publishedIncomeBasis === undefined || c.eligibility.publishedMinMonthlyIncome !== undefined,
    "A published income basis cannot exist without a sourced amount")
  .refine(c => c.standardFeeConditions === undefined ||
    (c.refreshMode === "manual-primary" && (c._fieldEvidence?.annualFee?.length ?? 0) > 0),
    "A conditional standard fee requires scoped primary evidence")
  .refine(c => c.standardFeeConditions !== "kfs-renewal-cohort" ||
    (typeof c.annualFeeWaiver === "object" && c.annualFeeWaiver?.year_one_waived === true &&
      c.annualFeeWaiver.ongoing_threshold_aed === null && !c.joiningFee &&
      c._provenance.joiningFee === "needs-review" &&
      (c._fieldEvidence?.annualFeeWaiver?.length ?? 0) > 0),
    "A cohort-scoped KFS renewal requires separately evidenced primary first-year waiver, with joining fee and renewal waiver threshold held");

export type CardData = z.infer<typeof CardDataSchema>;
export type CardFeature = z.infer<typeof Feature>;
export type StructuredWelcomeBonus = z.infer<typeof WelcomeBonus>;
export type StructuredAnnualFeeWaiver = z.infer<typeof AnnualFeeWaiver>;
export type RewardUnit = z.infer<typeof REWARD_UNIT>;

const AllCardsSchema = z.record(z.string(), CardDataSchema);

// Validate at module load — fail fast on any schema drift.
const validated = AllCardsSchema.parse(cardsJson);

// Build-time warning — only surface bonuses that genuinely cannot be priced.
// A missing headline_value_aed is not itself drift: welcomeBonusRank uses the
// approved per-unit baseline where one exists. Unpriced units stay out of the
// numeric ranking until an editor records a source-backed AED value.
{
  const unpricedWelcomeBonuses: string[] = [];
  for (const [slug, card] of Object.entries(validated)) {
    const wb = card.welcomeBonus;
    if (
      wb &&
      typeof wb === "object" &&
      "amount" in wb &&
      "unit" in wb &&
      wb.headline_value_aed === undefined &&
      welcomeBonusRank(wb).tier === "unpriced"
    ) {
      unpricedWelcomeBonuses.push(slug);
    }
  }
  if (unpricedWelcomeBonuses.length > 0) {
    console.warn(
      `[cardsData] ${unpricedWelcomeBonuses.length} welcome bonus(es) remain unpriced because no approved AED baseline or source-backed headline_value_aed exists: ${unpricedWelcomeBonuses.join(", ")}. Leave unranked until editor verification.`,
    );
  }
}

// ── Helpers ──────────────────────────────────────────────────────────────

function publicCardProfile(slug: string, card: CardData): CardData {
  const profile = publicCardFacts(card);
  // The 2026 bank captures remain intact. Do not surface either lapsed
  // promotion in a new application, or suppress a replacement offer.
  if (slug === "emirates-islamic-switch-cashback" &&
      typeof profile.welcomeBonus === "string" &&
      profile.welcomeBonus.endsWith("(welcome offer valid until 31 December 2026).")) {
    delete profile.welcomeBonus;
    delete profile.welcomeBonusValue;
  }
  if (slug === "mashreq-cashback") {
    profile.perks = profile.perks.map(perk => perk.replace(
      /^50% off Deluxe-Plus seats at Cinepolis \(up to 8 tickets\/month, to 31 December 2026\), /, ""
    )).filter(Boolean);
  }
  if (!hasApplicationHold(slug)) return profile;

  // 13 Dec 2026: the UAE Gold page returns 404 and both UAE catalogues
  // omit it. The family KFS still names Gold. Keep the 18 Nov capture
  // intact for replay, but don't offer applications or link to the old
  // page from either the footer or the per-field source notes.
  profile.applicationAvailability = "unconfirmed";
  delete profile.applyUrl;
  profile.sources = [
    ...(profile.kfsUrl ? [profile.kfsUrl] : []),
    "https://www.nbk.com/uae/personal/cards/credit-cards.html",
  ];
  profile._fieldEvidence = Object.fromEntries(
    Object.entries(profile._fieldEvidence ?? {})
      .map(([key, pins]) => [key, pins.filter(pin => profile.sources.includes(pin.sourceUrl))] as const)
      .filter(([, pins]) => pins.length > 0),
  );
  profile._dataIssues = {
    ...profile._dataIssues,
    reviewScope: "The fee and account information below reflects the earlier Gold terms, not a current offer.",
    eligibility: "The earlier terms required an NBK account. No standalone minimum salary was verified.",
  };
  return profile;
}

export function getCardData(slug: string): CardData | undefined {
  const card = validated[slug];
  return card ? publicCardProfile(slug, card) : undefined;
}

export function getAllCards(): Array<CardData & { slug: string }> {
  return Object.entries(validated)
    .map(([slug, data]) => ({ slug, ...publicCardProfile(slug, data) }))
    .sort((a, b) => {
      const left = a.eligibility.minSalary, right = b.eligibility.minSalary;
      if (left === null) return right === null ? a.name.localeCompare(b.name) : 1;
      if (right === null) return -1;
      return left - right;
    });
}

/** Cards the issuer is still onboarding new applicants for. Filters out any
 * card whose L2 entry carries `discontinuedForNewApplicants` (e.g. ENBD
 * Manchester United, closed 2025-06-01). The slug page still renders for
 * these — see /cards/[slug].astro using getAllCards — so existing
 * cardholders can read the review and inbound links don't 404. Directory
 * listings, the homepage intel band, and the bank-hub card grid should use
 * this helper to surface only currently-applicable products to readers.
 * Brief: .council/briefs/2026-05-28-cards-archived-schema-field.md */
export function getActiveCards(): Array<CardData & { slug: string }> {
  return getAllCards().filter(hasCurrentApplicationProfile);
}

export function getEditorConfirmedCards(): Array<CardData & { slug: string }> {
  const matcherKeys = ["annualFee", "fxFee", "eligibility", "earnRates"];
  return getActiveCards().filter((c) => {
    if (!hasUsableSalaryMinimum(c)) return false;
    for (const k of matcherKeys) {
      const p = c._provenance[k];
      if (p === "scraped" || p === "needs-review") return false;
    }
    return true;
  });
}

export function getCardsByBank(
  bankSlug: string,
): Array<CardData & { slug: string }> {
  return getActiveCards().filter((c) => c.bank === bankSlug);
}

/** Find all currently-issued cards whose _features array includes the given
 * type. Filters out discontinued cards so perk-based discovery does not
 * recommend products closed to new applicants. */
export function getCardsWithFeature(
  featureType: CardFeature["type"],
): Array<CardData & { slug: string }> {
  return getActiveCards().filter((c) =>
    cardHasKnownFeature(c, featureType),
  );
}

// Pure formatting helpers live in cardsDataFormat.ts so they're testable
// without astro:content. Re-export so existing imports keep working.
export {
  welcomeBonusDisplay,
  welcomeBonusHeadline,
  FEATURE_CHIP_LABELS,
  annualFeeLabel,
  annualFeeWaiverDisplay,
  isStructuredWelcomeBonus,
  isBifurcatedWelcomeBonus,
  isStructuredAnnualFeeWaiver,
  shortCardLabel,
  cardComparisonRows,
} from "./cardsDataFormat";
export type {
  ShortCardLabel,
  ComparisonRow,
  ComparisonWinner,
  CardForComparison,
} from "./cardsDataFormat";

/**
 * Strip the _caps sub-object from earnRates, returning only the per-category
 * numeric multipliers. Useful for legacy code that expects a flat
 * Record<string, number | undefined>.
 */
export function earnRatesNumeric(
  rates: CardData["earnRates"],
): Record<string, number | undefined> {
  const { _caps: _ignored, ...rest } = rates;
  return Object.fromEntries(Object.entries(rest).filter((entry): entry is [string, number] => typeof entry[1] === "number" && Number.isFinite(entry[1])));
}
