// Only editions checked against their own final action dates.
// Retain the original URL as a dated record, not a current entry or search result.
const december26 = new Set([
  "emirates-skywards-mile-a-minute-dubai-book-by-5-november",
  "emirates-skywards-season-of-rewards-2026",
  "etihad-fare-sale-book-by-31-july-2026",
  "etihad-guest-points-exchange-bonus-up-to-40-percent-31-october",
  "etihad-miles-rate-holds-2-94-fils-second-sale",
  "ihg-one-rewards-choice-points-promo-ends-31-august",
  "marriott-bonvoy-skywards-5000-points-one-stay",
  "may-2026-welcome-cycles-end-31-may",
  "qatar-avios-transfer-bonus-uae-banks-31-october",
  "qatar-privilege-deals-october-sharjah-book-by-14-october",
  "rakbank-salary-cash-reward-closes-31-august",
  "skywards-season-of-rewards-final-week-31-august",
  "abu-dhabi-family-forum-al-bahia-square-december-2026",
  "abu-dhabi-maritime-heritage-festival-2026-times-tickets",
  "address-winter-uae-one-night-book-by-23-december",
  "ajman-almurabbaa-free-festival-separate-tarab-ticket-2026",
  "al-ain-thuraya-festival-exhibition-museum-oasis-passes-2026",
  "arabian-days-tickets",
  "city-walk-collectors-hub",
  "difc-icd-brookfield-place-festive-market-2026",
  "dubai-3-day-super-sale-eid-extension-november-2026",
  "dubai-basketball-ilirija-aed15-student-pass-december-2026",
  "dubai-eid-al-etihad-2026-city-walk-bluewaters",
  "dubai-eid-al-etihad-metro-and-public-parking-2026",
  "dubai-shopping-festival-bay-free-concert-registration",
  "emirates-eid-al-etihad-onboard-dubai-lounges-december-2026",
  "emirates-skywards-buy-miles-bonus-december-2026",
  "emirates-thanksgiving-dubai-us-check-flight-menu",
  "festival-city-brunch-refunds",
  "frieze-abu-dhabi-2026-public-tickets-mamsha-sculpture",
  "gitex-dubai-summit-expo-venues-metro-2026",
  "global-village-taylor-swift-tribute-november-25-2026",
  "hatta-art-creator-camp-december-family-sessions",
  "legoland-dubai-hotel-uae-national-day-theme-park-tickets-2026",
  "legoland-hotel-dubai-stay-deadline-december-2026",
  "marina-festive-market-pass",
  "rove-expo-city-winter-city-brunch-december-2026",
  "mercato-eid-al-etihad-workshop-timetable-2026",
  "motn-2026-al-ain-al-dhafra-opening-hours",
  "riverland-pinoy-fest-date-ticket-check-2026",
  "rove-at-the-park-dubai-one-park-ticket-stay-december-2026",
  "sharjah-desert-theatre-december-2026-venue-and-times",
  "sharjah-eid-al-etihad-museums-fort-maritime-kalba-2026",
  "sheikh-zayed-festival-eid-al-etihad-al-wathba-2026",
  "six-senses-palm-dubai-december-wellness-package",
  "yas-island-disney-concert-tickets-abu-dhabi-december-2026"
]);
const december30 = new Set([
  ...december26,
  "emirates-christmas-festive-menu-check-your-flight-2026",
  "taj-dubai-december-breakfast-offer-2026",
]);
export const retiredNews = new Set([
  ...december30,
  "adib-jumbo-december-covered-card-discount-2026",
  "al-hilal-amazon-app-december-code-2026",
  "dib-noon-minutes-thursday-dib25-december-2026",
  "hilton-honors-more-points-to-play-uae-hotels-31-december",
  "hyatt-delta-bonus-tier-night-december-2026",
  "ihg-one-rewards-triple-points-app-second-stay-31-december",
  "ihg-voco-dubai-triple-base-points-december-2026",
  "oneandonly-royal-mirage-new-year-resident-gala-2026",
  "rove-dubai-attraction-tickets-direct-rate-december-2026",
]);
export const inNewsDesks = (entry: {id: string}) => !retiredNews.has(entry.id);
// Keep the archive decision from rewriting historical edition replays.
export const inEdition = (entry: {id:string}, asOf: Date) =>
  +asOf < Date.parse("2026-12-26T00:00:00+04:00") ||
  (+asOf < Date.parse("2026-12-30T21:39:00+04:00") ? !december26.has(entry.id)
    : +asOf < Date.parse("2027-01-01T17:08:43+04:00") ? !december30.has(entry.id) : inNewsDesks(entry));
