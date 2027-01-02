import { getStockEntry } from "./stockManifest";

// Listing-only associations: the file photo identifies a subject, not a
// particular departure, seat, meal or offer. Never borrow by desk alone.
const emirates = {
  slug: "news-skywards-miles-expiry-birthday-month-rule-ends-2027",
  caption: "File photo: Emirates A380",
};
const files = new Map([
  ["emirates-islamic-esavings-salary-cashback-january-2027", {
    slug: "news-enbd-bonus-interest-salary-transfer-explained",
    caption: "File photo: saving money",
  }],
  ["gha-discovery-mubadala-claim-year-hotel-status-2027", {
    slug: "guide-best-uae-cards-hotel-points-2026",
    caption: "File photo: room key, not a participating hotel",
  }],
  ["salary-transfer-fab-emirates-nbd-january-2027", {
    slug: "news-enbd-bonus-interest-salary-transfer-explained",
    caption: "File photo: saving money",
  }],
  ["emirates-islamic-amazon-prime-welcome-january-2027", {
    slug: "deal-emirates-islamic-switch-cashback-welcome-aed500",
    caption: "File photo: card payment, not an Amazon card",
  }],
  ["adcb-traveller-cashback-supermarkets-march-2027", {
    slug: "news-dib-consumer-cashback-grocery-school-fee-caps-cut-10-october",
    caption: "File photo: supermarket trolley",
  }],
  ["accor-mobile-flexible-rate-uae-hotels-may-2027", {
    slug: "guide-best-uae-cards-hotel-points-2026",
    caption: "File photo: room key, not a participating hotel",
  }],
  ["emirates-nbd-plus-saver-new-money-january-2027", {
    slug: "news-enbd-bonus-interest-salary-transfer-explained",
    caption: "File photo: saving money",
  }],
  ["emirates-airlink-cape-town-skywards-extra-baggage", emirates],
  ["adib-visa-debit-draw-conflicting-dates", {
    slug: "deal-emirates-islamic-switch-cashback-welcome-aed500",
    caption: "File photo: card payment, not an ADIB card",
  }],
  ["emirates-kuala-lumpur-ek346-a380-may", emirates],
  // An unbranded phone, not a plastic card: only wallet transactions qualify.
  ["cbd-wallet-bonus-super-saver-infinite", {
    slug: "card-wio-credit",
    caption: "File photo: mobile wallet payment",
  }],
  ["citi-premier-vox-solo-pairs-careem", {
    slug: "deal-mashreq-cinepolis-50pct-tickets",
    caption: "File photo: cinema seating",
  }],
  ["hilton-ihg-rollover-nights-year-end", {
    slug: "news-hilton-honors-more-points-to-play-uae-hotels-31-december",
    caption: "File photo: Hilton hotel",
  }],
  ["turkish-miles-expiry-ticket-uae", {
    slug: "news-rakbank-salary-cash-reward-closes-31-august",
    caption: "File photo: hourglass",
  }],
  ["jumeirah-beach-hotel-bonus-upgrade", {
    slug: "guide-best-uae-cards-hotel-points-2026",
    caption: "File photo: room key, not the featured hotel",
  }],
  ["enbd-etihad-dining-miles", {
    slug: "card-fab-etihad-guest-infinite",
    caption: "File photo: Etihad Airways",
  }],
  ["emirates-casablanca-lounge-access", emirates],
  ["etihad-a321lr-delhi-bengaluru-schedule", {
    slug: "card-emirates-nbd-etihad-guest-inspire",
    caption: "File photo: Etihad 787, not the A321LR",
  }],
  ["etihad-december-promo-seats", {
    slug: "news-etihad-miles-rate-holds-2-94-fils-second-sale",
    caption: "File photo: Etihad 787",
  }],
  ["emirates-family-check-in", emirates],
  ["emirates-christmas-festive-menu-check-your-flight-2026", emirates],
  ["gitex-dubai-summit-expo-venues-metro-2026", {
    slug: "card-emirates-nbd-go4it-gold",
    caption: "File photo: Dubai Metro interior",
  }],
]);

export function hasPhoto(slug: string) {
  const entry = getStockEntry(slug);
  return entry?.source === "pexels" || entry?.source === "unsplash";
}

export function listingPhoto(id: string) {
  const slug = `news-${id}`;
  if (hasPhoto(slug)) return { slug, caption: undefined };
  const file = files.get(id);
  return file && hasPhoto(file.slug) ? file : undefined;
}
