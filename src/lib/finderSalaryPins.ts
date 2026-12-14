// 2026-12-14, UAE. Exact rendered product-page lines from the public reader,
// not HTTP-body captures or new L2 values. Only evidence for the separate
// monthly-minimum reference; no inference about other eligibility conditions.
// Replay ENBD lines with parseMinSalary; HSBC also requires its named KFS pin.
// No Duo / Emirati variant (segment) or Marriott World / Voyager World (conflict).
type SalaryPin = { sourceUrl: string; line: number; rawText: string };

export const finderSalaryPins: Readonly<Partial<Record<string, SalaryPin>>> = {
  "emirates-nbd-darna-select-visa": {
    sourceUrl: "https://www.emiratesnbd.com/en/cards/credit-cards/darna-select-visa-credit-card",
    line: 2029, rawText: "Minimum salary: AED 5,000",
  },
  "emirates-nbd-darna-visa-infinite": {
    sourceUrl: "https://www.emiratesnbd.com/en/cards/credit-cards/darna-visa-infinite-credit-card",
    line: 2112, rawText: "Minimum salary: AED 30,000",
  },
  "emirates-nbd-darna-visa-signature": {
    sourceUrl: "https://www.emiratesnbd.com/en/cards/credit-cards/darna-visa-signature-credit-card",
    line: 2070, rawText: "Minimum salary: AED 12,000",
  },
  "emirates-nbd-diners-club": {
    sourceUrl: "https://www.emiratesnbd.com/en/cards/credit-cards/diners-club-credit-card",
    line: 1986, rawText: "Minimum salary: AED 12,000",
  },
  "emirates-nbd-dnata-platinum": {
    sourceUrl: "https://www.emiratesnbd.com/en/cards/credit-cards/dnata-platinum-credit-card",
    line: 1997, rawText: "Minimum salary: AED 5,000",
  },
  "emirates-nbd-dnata-world": {
    sourceUrl: "https://www.emiratesnbd.com/en/cards/credit-cards/dnata-world-credit-card",
    line: 2094, rawText: "Minimum salary: AED 20,000",
  },
  "emirates-nbd-etihad-guest-elevate": {
    sourceUrl: "https://www.emiratesnbd.com/en/cards/credit-cards/etihad-guest-visa-elevate",
    line: 2090, rawText: "Minimum salary: AED 30,000",
  },
  "emirates-nbd-etihad-guest-inspire": {
    sourceUrl: "https://www.emiratesnbd.com/en/cards/credit-cards/etihad-guest-visa-inspire",
    line: 2082, rawText: "Minimum salary: AED 12,000",
  },
  "emirates-nbd-go4it-gold": {
    sourceUrl: "https://www.emiratesnbd.com/en/cards/credit-cards/go4it-gold-credit-card",
    line: 1870, rawText: "Minimum salary: AED 5,000",
  },
  "emirates-nbd-go4it-platinum": {
    sourceUrl: "https://www.emiratesnbd.com/en/cards/credit-cards/go4it-platinum-credit-card",
    line: 2145, rawText: "Minimum salary: AED 12,000",
  },
  "emirates-nbd-lulu-247-platinum": {
    sourceUrl: "https://www.emiratesnbd.com/en/cards/credit-cards/lulu-247-platinum-credit-card",
    line: 2119, rawText: "Minimum salary: AED 12,000",
  },
  "emirates-nbd-lulu-247-titanium": {
    sourceUrl: "https://www.emiratesnbd.com/en/cards/credit-cards/lulu-247-titanium-credit-card",
    line: 2051, rawText: "Minimum salary: AED 5,000",
  },
  "emirates-nbd-marriott-bonvoy-world-elite": {
    sourceUrl: "https://www.emiratesnbd.com/en/cards/credit-cards/marriott-bonvoy-world-elite-mastercard-credit-card",
    line: 2248, rawText: "Minimum salary: AED 25,000",
  },
  "emirates-nbd-mastercard-platinum": {
    sourceUrl: "https://www.emiratesnbd.com/en/cards/credit-cards/mastercard-platinum-credit-card",
    line: 2084, rawText: "Minimum salary: AED 12,000",
  },
  "emirates-nbd-noon-one": {
    sourceUrl: "https://www.emiratesnbd.com/en/cards/credit-cards/noon-one-visa-credit-card",
    line: 1966, rawText: "Minimum salary: AED 5,000",
  },
  "emirates-nbd-share-visa-infinite": {
    sourceUrl: "https://www.emiratesnbd.com/en/cards/credit-cards/share-visa-infinite-credit-card",
    line: 2099, rawText: "Minimum salary: AED 30,000",
  },
  "emirates-nbd-share-visa-signature": {
    sourceUrl: "https://www.emiratesnbd.com/en/cards/credit-cards/share-visa-signature-credit-card",
    line: 2069, rawText: "Minimum salary: AED 12,000",
  },
  "emirates-nbd-skywards-infinite": {
    sourceUrl: "https://www.emiratesnbd.com/en/cards/credit-cards/skywards-infinite-credit-card?source=quick-search",
    line: 2137, rawText: "Minimum salary: AED 30,000",
  },
  "emirates-nbd-skywards-signature": {
    sourceUrl: "https://www.emiratesnbd.com/en/cards/credit-cards/skywards-signature-credit-card",
    line: 2133, rawText: "Minimum salary: AED 12,000",
  },
  "emirates-nbd-u-by-emaar-family": {
    sourceUrl: "https://www.emiratesnbd.com/en/cards/credit-cards/u-by-emaar-family-credit-card",
    line: 1963, rawText: "Minimum salary: AED 5,000",
  },
  "emirates-nbd-u-by-emaar-infinite": {
    sourceUrl: "https://www.emiratesnbd.com/en/cards/credit-cards/u-by-emaar-infinite-credit-card",
    line: 2004, rawText: "Minimum salary: AED 30,000",
  },
  "emirates-nbd-visa-flexi": {
    sourceUrl: "https://www.emiratesnbd.com/en/cards/credit-cards/visa-flexi-credit-card",
    line: 2112, rawText: "Minimum salary: AED 12,000",
  },
  "emirates-nbd-visa-infinite": {
    sourceUrl: "https://www.emiratesnbd.com/en/cards/credit-cards/visa-infinite-credit-card",
    line: 2182, rawText: "Minimum salary: AED 30,000",
  },
  "emirates-nbd-visa-platinum": {
    sourceUrl: "https://www.emiratesnbd.com/en/cards/credit-cards/visa-platinum-credit-card",
    line: 1982, rawText: "Minimum salary: AED 12,000",
  },
  "emirates-nbd-webshopper": {
    sourceUrl: "https://www.emiratesnbd.com/en/cards/credit-cards/webshopper-credit-card",
    line: 1955, rawText: "Minimum salary: AED 5,000",
  },
  "hsbc-cash-plus": {
    sourceUrl: "https://www.hsbc.ae/credit-cards/products/cash-plus/",
    line: 332, rawText: "  * earn at least AED 30,000 a month",
  },
  "hsbc-skywards-infinite": {
    sourceUrl: "https://www.hsbc.ae/credit-cards/products/skywards-infinite/",
    line: 352, rawText: "  * Earn at least AED 30,000 a month",
  },
};
