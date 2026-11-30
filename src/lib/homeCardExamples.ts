import type { CardData } from "./cardsData";
import { hasCurrentApplicationProfile } from "./cardAvailability";
import { cardHasUnresolvedTerms, cardSalaryLabel } from "./cardEligibility";
import { cardFeeAmountLabel, cardFeeNeedsReview } from "./cardFeeFacts";
import { annualFeeLabel } from "./cardsDataFormat";

/** Authored examples, not a score, rotation or market-wide recommendation.
 * The source reviews remain authoritative; no reward-rate or bonus figure
 * is copied into this presentation configuration. */
export const HOME_CARD_EXAMPLE_CHOICES = [
  {
    id: "first-card",
    slug: "liv-cashback",
    label: "First card / low fee",
    why: "An example with no annual fee, before you decide whether a paid card fits.",
    check: "Monthly spend tiers, reduced categories and the assigned-limit cap matter. Confirm the card and repayment terms before applying.",
    revisit: "The annual fee, qualifying-spend tiers or eligibility requirements change.",
  },
  {
    id: "everyday-cashback",
    slug: "citi-cashback",
    label: "Everyday cashback",
    why: "An example for eligible domestic purchases, with cashback credited automatically.",
    check: "Assigned-credit-limit and transaction exclusions apply. Check the fee waiver; overseas cashback is not a guaranteed net return.",
    revisit: "The annual-fee waiver, eligible purchases or credit-limit rules change.",
  },
  {
    id: "travel-miles",
    slug: "emirates-nbd-skywards-signature",
    label: "Travel / miles",
    why: "A direct Skywards-earning example for readers with an Emirates redemption in mind.",
    check: "Joining and renewal charges are separate. Check geographic earning rules, named merchant categories and the current welcome conditions.",
    revisit: "The joining or renewal fees, earning scope or programme terms change.",
  },
] as const;

export type HomeExampleCard = CardData & { slug: string };
export interface HomeExampleFact {
  label: string;
  value: string;
  qualifier?: string;
}

/** Pure: callers supply the already validated public card profiles.
 * Omit an unavailable selection rather than quietly replace it with the
 * largest bonus, retain an obsolete explanation or block unrelated pages. */
export function selectHomeCardExamples(cards: readonly HomeExampleCard[]) {
  const bySlug = new Map(cards.map(card => [card.slug, card]));
  return HOME_CARD_EXAMPLE_CHOICES.flatMap(choice => {
    const card = bySlug.get(choice.slug);
    if (!card || !hasCurrentApplicationProfile(card)) {
      return [];
    }
    if (choice.id === "first-card" && (cardFeeNeedsReview(card, "annualFee") || card.annualFee.amount !== 0)) {
      return [];
    }
    const annual = annualFeeLabel(card);
    const facts: HomeExampleFact[] = [
      { label: "Annual fee", value: cardFeeAmountLabel(card), ...(annual.qual ? { qualifier: annual.qual } : {}) },
      { label: "Minimum monthly salary", value: cardSalaryLabel(card) },
    ];
    if (card.joiningFee != null || cardFeeNeedsReview(card, "joiningFee")) {
      facts.push({ label: "Joining fee", value: cardFeeAmountLabel(card, "joiningFee"), qualifier: "Check the first-year terms separately" });
    }
    const recordedAt = new Date(card.lastVerified);
    if (!Number.isFinite(recordedAt.getTime())) return [];
    return [{
      ...choice,
      card,
      facts,
      reviewHref: `/cards/${choice.slug}/`,
      sourceHref: `/cards/${choice.slug}/#card-review-sources`,
      partial: cardHasUnresolvedTerms(card),
      recordedAt: recordedAt.toISOString(),
      recordedLabel: recordedAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }),
    }];
  });
}

export function homeExamplesCompareHref(examples: readonly { slug: string }[]): string | undefined {
  if (examples.length < 2) return undefined;
  return `/cards/compare/?cards=${examples.map(example => encodeURIComponent(example.slug)).join(",")}`;
}
