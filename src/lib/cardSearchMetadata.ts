import type { CardData } from "./cardsData";
import { cardFeeAmountLabel } from "./cardFeeFacts";
import { hasUnconfirmedAdvertisedFeeWaiver } from "./cardFeeProvenance";
import { cardHasUnresolvedTerms, cardSalaryLabel } from "./cardEligibility";
import { annualFeeLabel, CATEGORY_LABELS_FOR_TOP, formatEarnRate, topEarnEntry } from "./cardsDataFormat";

/** Search and Product descriptions carry the same source limitations as
 * the visible profile; a source-record date is not an unrestricted verdict. */
export function cardSearchMetadata(card: CardData) {
  const partial = card.refreshMode === "manual-primary";
  // Long names and conditional prices must fit without clipping the qualification.
  if (partial && card.bank === "adib" && card.applicationAvailability === "unconfirmed"
      && card.name === "ADIB Exceed Visa Platinum Covered Card") {
    return {
      kind: "source profile",
      description: `${card.name} partial source profile · Existing holders only · Standard annual fee: ${cardFeeAmountLabel(card)} · Terms pending`,
    };
  }
  if (partial && card.bank === "adib" && card.name === "ADIB Emirates Skywards Visa Infinite Card (Gold fast-track option)") {
    return {
      kind: "source profile",
      description: `ADIB Skywards Visa Infinite (Gold fast-track option) partial source profile · Standard annual fee: ${cardFeeAmountLabel(card)} · Terms pending`,
    };
  }
  if (partial && card.bank === "emirates-islamic" && card.name === "Emirates Islamic Skywards Black Credit Card (without Gold fast track)") {
    return {
      kind: "source profile",
      description: `Emirates Islamic Skywards Black (without Gold fast track) partial source profile · Standard annual fee: ${cardFeeAmountLabel(card)} · Terms pending`,
    };
  }
  if (partial && hasUnconfirmedAdvertisedFeeWaiver(card)) {
    return {
      kind: "source profile",
      description: `${card.name} partial source profile · Annual fee: waiver advertised; confirm applicable charges · Terms pending`,
    };
  }
  if (partial && card.standardFeeConditions === "renewal-only" &&
      ["Emirates NBD Voyager World Elite Credit Card", "RAKBANK Air Arabia Platinum Mastercard Credit Card"].includes(card.name)) {
    return {
      kind: "source profile",
      description: `${card.name} partial source profile · Standard annual fee: ${cardFeeAmountLabel(card)} from year two · Terms pending`,
    };
  }
  if (partial && card.bank === "al-masraf" && card.sharia === true
      && card.applicationAvailability === "unconfirmed" && card.standardFeeConditions === "standard-only") {
    return {
      kind: "source profile",
      description: `${card.name} partial source profile · Standard annual fee: ${cardFeeAmountLabel(card)} · Terms pending; new applications unconfirmed`,
    };
  }
  if (partial && card.bank === "ajman-bank" && card.standardFeeConditions === "waiver-terms"
      && card.name === "Ajman Bank LIFE Cashback World Credit Card") {
    return {
      kind: "source profile",
      description: `${card.name} partial source profile · Standard annual fee: ${cardFeeAmountLabel(card)} · Initial waiver conditions · Terms pending`,
    };
  }
  const limited = cardHasUnresolvedTerms(card);
  const top = topEarnEntry(card.earnRates as Record<string, unknown>, card._provenance);
  const topLabel = top ? CATEGORY_LABELS_FOR_TOP[top.key] ?? top.key : null;
  const qualification = partial ? annualFeeLabel(card).qual : null;
  const qualifier = qualification === "year 2+" ? " from year two"
    : qualification ? ` · ${qualification}` : "";
  const noMembershipFees = partial && card.eligibility.publishedIncomeBasis === "salaried-applicants"
    && card.annualFee.amount === 0 && card.joiningFee?.amount === 0
    && card._provenance?.annualFee === "editor-confirmed" && card._provenance?.joiningFee === "editor-confirmed";
  return {
    kind: partial ? "source profile" : "review",
    description: [
      `${card.name} ${partial ? "partial source profile" : "review"}`,
      hasUnconfirmedAdvertisedFeeWaiver(card) ? "Annual fee: waiver advertised; confirm applicable charges" :
        noMembershipFees ? "Standard annual fee: none; no listed joining fee" : `Standard annual fee: ${cardFeeAmountLabel(card)}${qualifier}`,
      limited && card.standardFeeConditions === "introductory-offer-unconfirmed" ? "Terms pending" :
        limited ? "Terms pending; read source notes" : `Minimum salary: ${cardSalaryLabel(card)}`,
      !limited && top && topLabel ? `${formatEarnRate(top.value, card.earnUnit, card.categories)} ${topLabel}` : null,
    ].filter(Boolean).join(" · "),
  };
}
