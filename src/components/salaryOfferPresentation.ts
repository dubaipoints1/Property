import type { SalaryTransferOffer } from "../lib/salaryTransfer";
import { getSalaryOfferRules, salaryOfferSourceNote } from "../lib/salaryTransferRules";

type Campaign = Pick<SalaryTransferOffer, "id" | "bankSlug" | "sourceUrl" | "comparisonNote">;

/** Compact summaries need the same qualifying conditions as the bank page. */
export function salaryQualification(offer: Campaign): string | undefined {
  if (offer.comparisonNote || salaryOfferSourceNote(offer)) return;
  const rules = getSalaryOfferRules(offer);
  if (rules?.accountRewardComponent) {
    return "These examples are for non-UAE nationals. The total includes separate cashback for taking out a new eligible Covered Card and meeting its spending requirement.";
  }
  if (rules?.confirmHighestTier) {
    return [rules.accountEligibilityNote, "The Premier salary reward also requires qualifying Global Money transactions. A lower Premier salary threshold applies to Emiratis."].filter(Boolean).join(" ");
  }
  if (rules?.financeAlternative) {
    return "Salary transfer alone does not qualify. You need an eligible Covered Card or finance facility. Check with DIB if you already hold one.";
  }
  if (rules?.trackerExamples && offer.id === "fab-20-percent-2026") {
    return "Illustrative total over 12 qualifying months. Each month requires qualifying savings or new-card spending.";
  }
  return rules?.accountEligibilityNote;
}

/** A bank page is not a salary profile. Only pass a public campaign ID
 * when there is a single unambiguous route; never guess an amount. */
export function bankCalculatorHref(offers: Campaign[]) {
  const [offer] = offers;
  const id = offers.length === 1 && offer && !offer.comparisonNote && !salaryOfferSourceNote(offer)
    ? offer.id : "all";
  return `/salary-transfer/calculator/?compare=${encodeURIComponent(id)}`;
}

/** Null means standard calculator. Unknown, expired or duplicate targets
 * still open a neutral calculator, never the sample salary or another bank. */
export function requestedBankOffer(params: URLSearchParams, offers: Campaign[]) {
  const ids = params.getAll("compare");
  if (!ids.length) return null;
  const offer = ids.length === 1 && offers.find((o) => o.id === ids[0]);
  return offer && !offer.comparisonNote && !salaryOfferSourceNote(offer) ? offer.id : "all";
}

export function publicConditionsHref(offer: Campaign) {
  // Keep the important DIB eligibility warning before the reader's first tier.
  return `/salary-transfer/${offer.bankSlug}/${offer.bankSlug === "dib" ? "" : `#${offer.id}`}`;
}
