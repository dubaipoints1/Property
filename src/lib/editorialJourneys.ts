// Explicit, collection-scoped navigation for articles that lack references in
// their frontmatter. Keep it separate from claims, eligibility and source dates.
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

const daysOut: Journey = {
  action: { href: "/guides/#days-out", label: "Plan another UAE day out", kind: "directory" },
};
const hotelNews: Journey = {
  action: { href: "/news/hotels/", label: "Read more hotel news", kind: "directory" },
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

const news: Readonly<Record<string, Journey>> = {
  "abu-dhabi-dune-exhibition": { guides: ["saadiyat-museums-pass-bundle-versus-single-ticket"] },
  "festival-city-brunch-refunds": { guides: ["uae-card-refund-cashback-checklist", "best-dining-cards-uae-2026"] },
  "dxb-festive-market": { guides: ["dxb-emirates-flydubai-pushchair-check-in"] },
  "emaar-dubai-countdown-cirque-burj-park-2026": daysOut,
  "marina-festive-market-pass": daysOut,
  "flydubai-dubai-weddings": { guides: ["emirates-flydubai-codeshare-extra-baggage"] },
  "etihad-guest-milesbooster": { programmes: ["etihad-guest"], hideFromHubAt: "2026-12-19T00:00:00+04:00" },
  "anantara-palm-year-end-sale-resident-rate-december-2026": { guides: [hotelHold] },
  "dib-emirati-covered-card-launch-offer-january-2027": { bank: "dib" },
  "etihad-abu-dhabi-malta-summer-2027": { guides: ["etihad-city-check-in-abu-dhabi-versus-airport", etihadCoach] },
  "etihad-gothenburg-chauffeur-ticket-eligibility": { guides: [etihadCoach] },
  "flydubai-december-europe-returns": { guides: ["emirates-flydubai-codeshare-extra-baggage"] },
  // Airline and hotel programmes, including cross-programme stories.
  "accor-caravan-hatta-four-times-reward-points": { programmes: ["accor-all"] },
  "accor-ennismore-uae-first-stay-points-december-2026": {
    programmes: ["accor-all"], hideFromHubAt: "2026-12-28T00:00:00+04:00",
  },
  "accor-qatar-airways-linking-bonus-qualifying-stay-december-2026": {
    programmes: ["accor-all", "qatar-privilege-club"], hideFromHubAt: "2026-12-15T03:00:00+04:00",
  },
  "canopy-dubai-the-greens": {
    programmes: ["hilton-honors"], guides: ["hilton-confirmed-connecting-rooms"],
  },
  "etihad-december-promo-seats": {
    action: { href: "/calculator/cash-or-miles/", label: "Compare cash and miles for your flights", kind: "tool" },
    programmes: ["etihad-guest"], hideFromHubAt: "2026-12-25T00:00:00+04:00",
  },
  "etihad-hyatt-mile-transfer": { programmes: ["etihad-guest", "world-of-hyatt"] },
  "hilton-emea-sale-dubai-card-guarantee-2027": { programmes: ["hilton-honors"], guides: [hotelHold] },
  "hyatt-delta-bonus-tier-night-december-2026": { programmes: ["world-of-hyatt"] },
  "ihg-voco-dubai-triple-base-points-december-2026": { programmes: ["ihg-one-rewards"] },
  "marriott-skywards-your-world-rewards-register-before-paid-stay-december-2026": {
    programmes: ["marriott-bonvoy", "skywards"], guides: ["uae-hotel-missing-stay-hilton-marriott-claim"],
  },
  "qatar-first-flight-avios": { programmes: ["qatar-privilege-club"] },
  "qatar-privilege-club-indigo-earn-avios-uae": { programmes: ["qatar-privilege-club"] },
  "skywards-miles-mall-online-shopping-bonus-ends-6-december-2026": { programmes: ["skywards"] },
  "world-of-hyatt-2027-free-night-suite-award-check": { programmes: ["world-of-hyatt"] },

  // A bank link is not a claim that all of its cards qualify for an offer.
  "adib-jumbo-december-covered-card-discount-2026": adibOffer,
  "adib-sharaf-dg-discount": adibOffer,
  "adib-talabat-eid-al-etihad-app-card-checkout-2026": adibOffer,
  "adib-temporary-covered-card-limit-increase-ends-20-december": { bank: "adib" },
  "al-hilal-amazon-app-december-code-2026": alHilalOffer,
  "al-hilal-sharaf-dg-december-card-direct-2026": alHilalOffer,
  "emirates-nbd-u-by-emaar-invited-gift-card-11-december-2026": { bank: "emirates-nbd", action: cardDeals },
  "enbd-visa-winter-cashback": { bank: "emirates-nbd", guides: ["uae-card-refund-cashback-checklist"] },
  "ms-foodhall-dubai-festival-city-blue-rewards": { guides: ["uae-grocery-cashback-merchant-category-checkout"] },
  "rakbank-air-arabia-web-fare-discount-december-2026": { bank: "rakbank", guides: [airArabiaBaggage] },
  "rakbank-jaywan-mastercard": { bank: "rakbank" },

  // Booking logistics, card holds and check-in.
  "address-winter-uae-one-night-book-by-23-december": { guides: [hotelHold] },
  "air-arabia-sharjah-frankfurt-duesseldorf-rail-december-2026": { guides: [airArabiaBaggage] },
  "etihad-abu-dhabi-gothenburg-year-round-december-2026": { guides: [etihadCoach] },
  "etihad-abu-dhabi-stopover-hotel-december-blackouts-2026": { guides: [hotelHold] },
  "four-seasons-dubai-residents-key-difc-or-beach-2026": { guides: [hotelHold] },
  "gha-discovery-dollar-purchase": { guides: [hotelHold] },
  "millennium-second-room-offer": { guides: [bookingForOthers] },
  "oneandonly-royal-mirage-new-year-resident-gala-2026": { guides: [hotelHold] },
  "rove-at-the-park-dubai-one-park-ticket-stay-december-2026": { ...daysOut, guides: [hotelHold] },
  "taj-dubai-december-breakfast-offer-2026": { guides: [hotelHold] },
  "zabeel-saray-pool-access": hotelNews,

  // Use an actual reader topic when no venue-specific guide exists. Avoid
  // sending a reader to a different event's ticket instructions.
  "arabian-days-tickets": daysOut,
  "city-walk-collectors-hub": daysOut,
  "dawahi-festival-sharjah-al-qarayen-park-5-december-2026": daysOut,
  "dubai-basketball-ilirija-aed15-student-pass-december-2026": daysOut,
  "dubai-eid-al-etihad-metro-and-public-parking-2026": daysOut,
  "dubai-parks-silver-pass-festive-blackout-dates-2026": daysOut,
  "dxb-winter-festival-south-gate-ticket-2026": { guides: ["dubai-shopping-festival-2026"] },
  "expo-city-terra-winter-camp-standard-prices-december-2026": daysOut,
  "guggenheim-abu-dhabi-opening-ticket-time-december-2026": {
    guides: ["saadiyat-museums-pass-bundle-versus-single-ticket"],
  },
  "liwa-village-admission-separate-activities-december-2026": daysOut,
  "madinat-jumeirah-festive-market-free-entry-2026": daysOut,
  "rak-eats-manar-mall-promenade-december-2026": daysOut,
  "riverland-pinoy-fest-date-ticket-check-2026": daysOut,
  "souk-al-freej-dates": daysOut,
  "yas-winter-spectacular-check-two-park-ticket-dates": daysOut,
};

const guides: Readonly<Record<string, Journey>> = {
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
