// Explicit, collection-scoped navigation. News explainers must address a
// decision in the story itself; omit them if none fits. Keep navigation
// separate from claims, eligibility and source dates.
// Only a story about a programme belongs on its hub, not every route or sale
// from the same airline. The same programme IDs give readers a way back.
type Journey = {
  programmes?: readonly string[];
  bank?: string;
  guides?: readonly string[];
  action?: { href: string; label: string; kind: "directory" | "tool" };
  // Optional, exclusive stop for a hub teaser if a booking deadline comes
  // before the article's review date. Never extends staleAfter.
  hideFromHubAt?: string;
};

const hotelHold = "uae-hotel-card-incidental-hold-versus-charge";
const bookingForOthers = "uae-hotel-paying-for-another-guest-card-check-in";
const pointsCancellation = "uae-hotel-points-booking-cancellation-cash-charge";
const agentChanges = "uae-flight-travel-agent-changes-and-refunds";
const etihadCoach = "etihad-shuttle-dubai-al-ain-before-booking";
const airArabiaBaggage = "air-arabia-uae-basic-value-ultimate-baggage";
const cardDeals = { href: "/deals/", label: "Browse current card deals", kind: "directory" } as const;
const adibOffer: Journey = { bank: "adib", action: cardDeals };
const alHilalOffer: Journey = { bank: "al-hilal", action: cardDeals };
const welcomeSpend: Journey = { guides: ["uae-card-welcome-bonus-posting-date"] };
const cashOrMiles = { href: "/calculator/cash-or-miles/", label: "Compare cash and miles for your flights", kind: "tool" } as const;

const news: Readonly<Record<string, Journey>> = {
  "adib-smiles-spending-bonus": { bank: "adib", ...welcomeSpend },
  "emirates-casablanca-lounge-access": { programmes: ["skywards"] },
  "emirates-islamic-cashback-thresholds": { bank: "emirates-islamic" },
  "enbd-etihad-dining-miles": { programmes: ["etihad-guest"], guides: ["uae-grocery-cashback-merchant-category-checkout"] },
  "gha-titanium-brand-stays": { guides: ["gha-discovery-titanium-breakfast-second-room-dubai"] },
  "western-sydney-mashreq-avios": { programmes: ["qatar-privilege-club"], action: cashOrMiles },
  "abu-dhabi-dune-exhibition": { guides: ["saadiyat-museums-pass-bundle-versus-single-ticket"] },
  "etihad-guest-milesbooster": { programmes: ["etihad-guest"], hideFromHubAt: "2026-12-19T00:00:00+04:00" },
  "dib-emirati-covered-card-launch-offer-january-2027": { bank: "dib" },
  "etihad-abu-dhabi-malta-summer-2027": { guides: [etihadCoach] },
  "flydubai-december-europe-returns": { guides: ["emirates-flydubai-codeshare-extra-baggage"] },
  // Airline and hotel programmes, including cross-programme stories.
  "accor-caravan-hatta-four-times-reward-points": { programmes: ["accor-all"] },
  "accor-ennismore-uae-first-stay-points-december-2026": {
    programmes: ["accor-all"], hideFromHubAt: "2026-12-28T00:00:00+04:00",
  },
  "accor-qatar-airways-linking-bonus-qualifying-stay-december-2026": {
    programmes: ["accor-all", "qatar-privilege-club"], hideFromHubAt: "2026-12-15T03:00:00+04:00",
  },
  "canopy-dubai-the-greens": { programmes: ["hilton-honors"] },
  "cash-or-miles-emirates-three-quotes": { action: cashOrMiles, guides: ["skywards-business-class-redemptions-2026"] },
  "cash-or-miles-etihad-abu-dhabi-muscat": { action: cashOrMiles },
  "cash-or-miles-uae-flight-break-even": { action: cashOrMiles },
  "etihad-december-promo-seats": {
    action: cashOrMiles,
    programmes: ["etihad-guest"], hideFromHubAt: "2027-01-01T00:00:00+04:00",
  },
  "etihad-hyatt-mile-transfer": { programmes: ["etihad-guest", "world-of-hyatt"] },
  "hilton-emea-sale-dubai-card-guarantee-2027": { programmes: ["hilton-honors"] },
  "hyatt-delta-bonus-tier-night-december-2026": { programmes: ["world-of-hyatt"] },
  "ihg-voco-dubai-triple-base-points-december-2026": { programmes: ["ihg-one-rewards"] },
  "marriott-skywards-your-world-rewards-register-before-paid-stay-december-2026": {
    programmes: ["marriott-bonvoy", "skywards"], guides: ["uae-hotel-missing-stay-hilton-marriott-claim"],
  },
  "qatar-avios-sharjah-privilege-deals-december-2026": {
    action: cashOrMiles,
    programmes: ["qatar-privilege-club"], hideFromHubAt: "2026-12-15T00:00:00+04:00",
  },
  "qatar-first-flight-avios": { programmes: ["qatar-privilege-club"] },
  "qatar-privilege-club-indigo-earn-avios-uae": { programmes: ["qatar-privilege-club"] },
  "skywards-miles-mall-online-shopping-bonus-ends-6-december-2026": { programmes: ["skywards"] },
  "world-of-hyatt-2027-free-night-suite-award-check": { programmes: ["world-of-hyatt"] },

  // A bank link is not a claim that all of its cards qualify for an offer.
  "adcb-365-cashback-earn-table-rebalance-2026": { guides: ["best-cashback-cards-uae-2026"] },
  "adcb-essential-cashback-welcome-bonus-cut-aed-300": welcomeSpend,
  "adib-marriott-bonvoy-cards-launch-uae": { guides: ["best-uae-cards-hotel-points-2026", "uae-card-welcome-bonus-posting-date"] },
  "adib-jumbo-december-covered-card-discount-2026": adibOffer,
  "adib-sharaf-dg-discount": adibOffer,
  "adib-talabat-eid-al-etihad-app-card-checkout-2026": adibOffer,
  "adib-temporary-covered-card-limit-increase-ends-20-december": { bank: "adib" },
  "al-hilal-amazon-app-december-code-2026": alHilalOffer,
  "al-hilal-sharaf-dg-december-card-direct-2026": alHilalOffer,
  "citi-cashback-joining-bonus-doubles-aed-300": welcomeSpend,
  "citi-welcome-ladder-aed-300-to-1500-runs-to-31-january-2027": welcomeSpend,
  "dib-consumer-cashback-grocery-school-fee-caps-cut-10-october": { guides: ["best-grocery-cards-uae-2026"] },
  "dib-school-fees-instalments-conversion-january-2027": { bank: "dib" },
  "emirates-islamic-emarati-covered-card-aed-1000-welcome-cashback-31-october": welcomeSpend,
  "emirates-islamic-switch-welcome-extended-30-september": welcomeSpend,
  "emirates-nbd-u-by-emaar-invited-gift-card-11-december-2026": { bank: "emirates-nbd", action: cardDeals },
  "enbd-visa-winter-cashback": { bank: "emirates-nbd", guides: ["paying-abroad-local-currency-versus-aed-card-check"] },
  "mashreq-24x7-cashback-card-check-your-spend": { bank: "mashreq", guides: ["best-cashback-cards-uae-2026"] },
  "mashreq-cashback-category-rate-cut-13-june-2026": { guides: ["best-cashback-cards-uae-2026"] },
  "may-2026-welcome-cycles-end-31-may": welcomeSpend,
  "ms-foodhall-dubai-festival-city-blue-rewards": { guides: ["uae-grocery-cashback-merchant-category-checkout"] },
  "rakbank-air-arabia-web-fare-discount-december-2026": { bank: "rakbank", guides: [airArabiaBaggage] },
  "rakbank-jaywan-mastercard": { bank: "rakbank" },
  "uae-card-change-log-citi-cash-back-application-route": welcomeSpend,
  "uae-salary-switch-payout-calendar": { guides: ["salary-transfer-mechanics-2026"] },
  "uae-salary-switch-scorecard": { guides: ["salary-transfer-mechanics-2026"] },

  // The article explicitly asks readers to price their flight with bags.
  "air-arabia-sharjah-frankfurt-duesseldorf-rail-december-2026": { guides: [airArabiaBaggage] },
};

const guides: Readonly<Record<string, Journey>> = {
  "palm-jumeirah-late-checkout": { programmes: ["hilton-honors", "marriott-bonvoy"] },
  "etihad-family-baggage": { guides: ["etihad-city-check-in-abu-dhabi-versus-airport"] },
  "etihad-family-card-vouchers": { programmes: ["etihad-guest"], bank: "fab" },
  "enoc-skywards-apple-pay": { programmes: ["skywards"] },
  "emirates-nbd-statement-date": { bank: "emirates-nbd", guides: ["emirates-nbd-first-card-statement-payment-check", "emirates-nbd-credit-card-paid-before-auto-debit"] },
  "fab-travel-flight-voucher": { bank: "fab", guides: [agentChanges, hotelHold] },
  "hilton-digital-key": { programmes: ["hilton-honors"], guides: [bookingForOthers, "hilton-confirmed-connecting-rooms"] },
  "fab-travel-cashback": { bank: "fab", guides: [agentChanges, "uae-card-refund-cashback-checklist"] },
  "sofitel-palm-accor-points": { programmes: ["accor-all"], guides: [hotelHold] },
  "accor-suite-upgrade-deadline": { programmes: ["accor-all"], guides: ["sofitel-palm-accor-points"] },
  "adcb-airport-touchpoints": { bank: "adcb", guides: ["uae-airport-lounges-card-access-2026"] },
  "emirates-nbd-credit-card-paid-before-auto-debit": { bank: "emirates-nbd", guides: ["emirates-nbd-first-card-statement-payment-check"] },
  "gha-discovery-titanium-breakfast-second-room-dubai": { guides: [bookingForOthers, hotelHold] },
  "etihad-city-check-in-abu-dhabi-versus-airport": { guides: [etihadCoach] },
  "adcb-touchpoints-flex-digital-jaywan-uae": { bank: "adcb" },
  "emirates-inflight-wifi": { programmes: ["skywards"] },
  "enbd-visa-split-payment-protection": { bank: "emirates-nbd", guides: ["uae-credit-card-instalment-refund"] },
  "etihad-cash-upgrade-bid-original-ticket-terms": { guides: ["etihad-guest-missing-miles-claim-route-uae"] },
  "etihad-guest-missing-miles-claim-route-uae": { programmes: ["etihad-guest"] },
  "etihad-refund-replaced-card": { guides: [agentChanges, "uae-card-refund-cashback-checklist"] },
  [etihadCoach]: { guides: ["uae-airport-lounges-card-access-2026"] },
  "hilton-confirmed-connecting-rooms": { guides: [bookingForOthers, hotelHold] },
  "ihg-confirmable-suite-upgrade-uae-paid-rate-check": { programmes: ["ihg-one-rewards"] },
  "marriott-bonvoy-gift-stay-or-transfer-points-uae": { programmes: ["marriott-bonvoy"] },
  "samsung-uae-etihad-guestpay": { programmes: ["etihad-guest"], action: cardDeals },
  "skywards-miles-dubai-duty-free": { programmes: ["skywards"] },
  "skywards-rail-ticket": { programmes: ["skywards"], guides: ["skywards-miles-dubai-duty-free"] },
  "uae-car-hire-card-deposit-preauthorisation-check": { guides: [hotelHold] },
  "uae-card-refund-cashback-checklist": { guides: ["uae-credit-card-instalment-refund"] },
  "uae-flight-ticket-same-passenger-name-correction": { guides: [agentChanges] },
  "uae-grocery-cashback-merchant-category-checkout": { guides: ["best-grocery-cards-uae-2026"] },
  "uae-hotel-missing-stay-hilton-marriott-claim": { programmes: ["hilton-honors", "marriott-bonvoy"] },
  [pointsCancellation]: { programmes: ["marriott-bonvoy", "ihg-one-rewards"] },
  "uae-marriott-card-free-night-award-expiry-rebooking": { programmes: ["marriott-bonvoy"], guides: [pointsCancellation] },
};

export const editorialJourneys = { news, guides };

export function editorialJourney(section: "news" | "guides" | "deals", id: string): Journey | undefined {
  if (section === "deals") return;
  const entries = editorialJourneys[section];
  return Object.hasOwn(entries, id) ? entries[id] : undefined;
}
