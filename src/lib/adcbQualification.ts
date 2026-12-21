import type { CardData } from "./cardsData";
import { hasCurrentApplicationProfile } from "./cardAvailability";

// Build only. Public product-page reader lines captured 21 December 2026,
// rechecked 22 December (Dubai). Not full HTTP receipts or fresh card dates.
// Keep the issuer's truncated “ou” verbatim. Betaqti is a separate segment.
type Pin = { name: string; sourceUrl: string; line: number; rawText: string };
export const adcbRoutePins: Readonly<Partial<Record<string, Pin>>> = {
  "adcb-365-cashback": {
    name: "ADCB 365 Cashback Credit Card",
    sourceUrl: "https://www.adcb.com/en/personal/cards/credit-cards/365-cashback-card.aspx",
    line: 253, rawText: "You need to have a minimum salary of\u00a0AED5,000 or be eligible for a credit limit of at least\u00a0AED3,000",
  },
  "adcb-essential-cashback": {
    name: "ADCB Essential Cashback Credit Card",
    sourceUrl: "https://www.adcb.com/en/personal/cards/credit-cards/essential-cashback-credit-card.aspx",
    line: 192, rawText: "You need to have a minimum salary of AED 5,000 or be eligible for a credit limit of at least AED 3,000",
  },
  "adcb-lulu-platinum": {
    name: "ADCB LuLu Credit Card",
    sourceUrl: "https://www.adcb.com/en/personal/cards/credit-cards/adcb-lulu-credit-card.aspx",
    line: 147, rawText: "You need to have a minimum monthly salary of AED 8,000 or be eligible for a credit limit of at least AED 15,000",
  },
  "adcb-lulu-titanium-gold": {
    name: "ADCB LuLu Titanium Gold Credit Card",
    sourceUrl: "https://www.adcb.com/en/personal/cards/credit-cards/adcb-lulu-titanium-gold-credit-card",
    line: 101, rawText: "You need to have a minimum salary of AED 5,000 or be eligible for a credit limit of at least AED 3,000",
  },
  "adcb-shukran": {
    name: "ADCB Shukran Credit Card",
    sourceUrl: "https://www.adcb.com/en/personal/cards/credit-cards/shukran-credit-card",
    line: 198, rawText: "You need to have a minimum salary of\u00a0AED5,000 or be eligible for a credit limit of at least\u00a0AED3,000",
  },
  "adcb-talabat": {
    name: "ADCB Talabat Credit Card",
    sourceUrl: "https://www.adcb.com/en/personal/cards/credit-cards/talabat-credit-card.aspx",
    line: 202, rawText: "You need to have a minimum salary of AED 5,000 or be eligible for a credit limit of at least AED 3,500",
  },
  "adcb-touchpoints-infinite": {
    name: "ADCB TouchPoints Infinite Credit Card",
    sourceUrl: "https://www.adcb.com/en/personal/cards/credit-cards/touchpoint-ic",
    line: 215, rawText: "ou need to have a minimum salary of AED 25,000 or be eligible for a credit limit of at least AED 25,000",
  },
  "adcb-touchpoints-platinum": {
    name: "ADCB TouchPoints Platinum Credit Card",
    sourceUrl: "https://www.adcb.com/en/personal/cards/credit-cards/touchpoint-platinum-cc",
    line: 182, rawText: "You need to have a minimum salary of\u00a0AED5,000 or be eligible for a credit limit of at least\u00a0AED3,000",
  },
  "adcb-touchpoints-titanium-gold": {
    name: "ADCB TouchPoints Titanium Gold Credit Card",
    sourceUrl: "https://www.adcb.com/en/personal/cards/credit-cards/touchpoint-tg-cc.aspx",
    line: 260, rawText: "You need to have a minimum salary of AED 5,000 or be eligible for a credit limit of at least AED 3,000",
  },
  "adcb-traveller": {
    name: "ADCB Traveller Credit Card",
    sourceUrl: "https://www.adcb.com/en/personal/cards/credit-cards/traveller-credit-card.aspx",
    line: 182, rawText: "You need to have a minimum salary of AED 20,000 or be eligible for a credit limit of at least AED 20,000",
  },
};

/** Link to existing conditional evidence, never supply a salary match or a
 * reference minimum. A changed product, note or source needs a new review. */
export function adcbQualificationSource(card: CardData & { slug: string }): string | undefined {
  const pin = adcbRoutePins[card.slug];
  if (card.bank !== "adcb" || !pin?.sourceUrl || card.name !== pin.name
    || !hasCurrentApplicationProfile(card) || card.eligibility.invitationOnly !== false
    || card.publicIssuerReferences || !card.sources.includes(pin.sourceUrl)
    || card._provenance?.sources !== "scraped" || card._provenance.eligibility !== "needs-review"
    || Object.keys(card._provenance).some(key => key.startsWith("eligibility."))) return;
  const salary = card.eligibility.minSalary;
  if (!salary || !Number.isSafeInteger(salary) || salary < 0
    || card.eligibility.publishedMinMonthlyIncome !== undefined
    || card.eligibility.salaryTransferRequired !== null || card.eligibility.residencyRequired !== null
    || card.eligibility.employmentTypes.join() !== "salaried" || card.eligibility.nationalities !== undefined
    || card.eligibility.minAge !== undefined || card.eligibility.maxAge !== undefined || card.eligibility.documents.length) return;

  // Compare strings only. No new amounts, scraped-field changes or assumptions
  // about approval. Tests replay both exact source tokens with the AED parser.
  const text = pin.rawText.replace(/\s+/g, " ").replace(/AED(?=\d)/g, "AED ");
  const pair = text.match(/^Y?ou need to have a minimum (?:monthly )?salary of (AED [\d,]+) or be eligible for a credit limit of at least (AED [\d,]+)$/);
  if (!pair || pair[1] !== "AED " + salary.toLocaleString("en-US")) return;
  const note = "The current product offers a salary route of " + pair[1] +
    " OR eligibility for a credit limit of at least " + pair[2] + ". Neither guarantees approval. " +
    "Salary-transfer, residency and employment conditions are not fully confirmed; the previous qualification summary remains unconfirmed.";
  if (card._dataIssues?.eligibility === note) return pin.sourceUrl;
}
