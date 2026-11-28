import type { CardData } from "./cardsData";
import { hasUsableGenericEarnRate } from "./cardEarnModel";
import { cardHasUnresolvedTerms } from "./cardEligibility";
import { cardFeeNeedsReview } from "./cardFeeProvenance";

// Keep this list shared by the payload, the spend controls and both models.
export const SPEND_CATEGORIES = ["dining", "groceries", "fuel", "travel", "online", "utilities", "entertainment"] as const;
type SpendCategory = typeof SPEND_CATEGORIES[number];
type Cap = NonNullable<CardData["earnRates"]["_caps"]>;
type CalculatorRates = Pick<CardData["earnRates"], SpendCategory> & {
  everythingElse: number;
  _caps?: Pick<Cap, "monthly_max_aed" | "min_monthly_spend_to_qualify_aed"> & {
    per_category?: Partial<Record<SpendCategory, { monthly_aed: number }>>;
  };
};
export type CalculatorRankingModel = Pick<CardData, "earnUnit" | "loyaltyProgram" | "categories"> & {
  earnRates: CalculatorRates;
  annualFeeAED: number | null;
  lastVerified: Date | string;
  unresolvedTerms: boolean;
};
export type FullCalculatorCard = CardData & { slug: string };
export type CalculatorCard = Pick<FullCalculatorCard, "slug" | "name" | "bank"> & {
  /** Null keeps the card selectable in the wallet without making up a rate. */
  model: CalculatorRankingModel | null;
};
export type CalculatorCardInput = FullCalculatorCard | CalculatorCard;

/** Derive the two evidence gates before serialising, while every held
 * source/eligibility field is still available. The browser has no need for
 * the records themselves, issuer URLs, applicant terms or scraper archives. */
export function calculatorRankingModel(card: CalculatorCardInput): CalculatorRankingModel | null {
  if ("model" in card) return card.model;
  if (!hasUsableGenericEarnRate(card)) return null;
  const earnRates: CalculatorRates = { everythingElse: card.earnRates.everythingElse };
  for (const k of SPEND_CATEGORIES) {
    const rate = card.earnRates[k];
    if (rate !== undefined) earnRates[k] = rate;
  }
  const caps = card.earnRates._caps;
  if (caps) {
    const projected: NonNullable<CalculatorRates["_caps"]> = {};
    if (caps.monthly_max_aed !== undefined) projected.monthly_max_aed = caps.monthly_max_aed;
    if (caps.min_monthly_spend_to_qualify_aed !== undefined) projected.min_monthly_spend_to_qualify_aed = caps.min_monthly_spend_to_qualify_aed;
    if (caps.per_category) {
      projected.per_category = {};
      for (const k of SPEND_CATEGORIES) {
        const cap = caps.per_category[k];
        if (cap !== undefined) projected.per_category[k] = { monthly_aed: cap.monthly_aed };
      }
    }
    earnRates._caps = projected;
  }
  // Match the calculator's existing VAT convention; the Finder and Compare
  // first-year/renewal model intentionally has a different evidence threshold.
  const annualFeeAED = cardFeeNeedsReview(card, "annualFee") || card.standardFeeConditions === "standard-only" || card.standardFeeConditions === "kfs-renewal-cohort" ? null
    : card.vatPolicy === "exclusive" ? Math.round(card.annualFee.amount * 105) / 100 : card.annualFee.amount;
  return {
    earnUnit: card.earnUnit,
    loyaltyProgram: card.loyaltyProgram,
    categories: [...card.categories],
    earnRates,
    annualFeeAED,
    lastVerified: card.lastVerified,
    unresolvedTerms: cardHasUnresolvedTerms(card),
  };
}

/** Preserve order and every wallet identity, including unrankable cards.
 * An explicit allowlist also makes it impossible to serialise issuer links
 * (including source material held for text-only profiles). */
export function calculatorCardPayload(cards: readonly FullCalculatorCard[]): CalculatorCard[] {
  return cards.map(card => ({ slug: card.slug, name: card.name, bank: card.bank, model: calculatorRankingModel(card) }));
}
