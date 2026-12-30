// These are editorial paths through the existing guide library, not inferred
// categories. A newly published, unmapped guide still appears under More guides.
export const guideTopics = [
  {
    id: "credit-cards",
    navLabel: "Credit cards",
    title: "Choose a card",
    description: "Check eligibility, compare rewards and understand the fees before you apply.",
    links: [{ href: "/cards/finder/", label: "Find cards for your salary" }],
    guideIds: [
      "expat-starter-first-credit-card",
      "emirates-nbd-plus-points-school-fees-or-cashback",
      "standard-chartered-journey-airport-ride-duty-free",
      "emirates-nbd-balance-transfer-early-settlement",
      "aecb-credit-report-walkthrough",
      "best-cashback-cards-uae-2026",
      "best-dining-cards-uae-2026",
      "best-entry-level-cards-2026",
      "best-fuel-cards-uae-2026",
      "best-grocery-cards-uae-2026",
      "best-lounge-access-cards-uae-2026",
      "best-no-annual-fee-cards-uae-2026",
      "best-premium-cards-2026",
      "best-skywards-cards-uae-2026",
      "best-uae-cards-hotel-points-2026",
      "emirates-nbd-credit-card-paid-before-auto-debit",
      "emirates-nbd-statement-date",
      "fab-travel-flight-voucher",
      "fab-travel-cashback",
      "emirates-nbd-first-card-statement-payment-check",
      "enbd-visa-split-payment-protection",
      "golden-visa-cards",
      "pay-rent-credit-card-uae-2026",
      "paying-abroad-local-currency-versus-aed-card-check",
      "uae-airport-lounges-card-access-2026",
      "uae-card-refund-cashback-checklist",
      "uae-card-welcome-bonus-posting-date",
      "uae-credit-card-cash-advance-checklist",
      "uae-credit-card-closure-checklist",
      "uae-credit-card-eligibility-2026",
      "uae-credit-card-instalment-refund",
      "uae-credit-card-renewal-recurring-payments",
      "uae-grocery-cashback-merchant-category-checkout",
      "uae-supplementary-credit-card-spending-limit",
    ],
  },
  {
    id: "salary-and-banking",
    navLabel: "Salary & banking",
    title: "Switch salary and bank accounts",
    description: "Compare accounts, understand salary transfers and read UAE money guides.",
    links: [
      { href: "/salary-transfer/", label: "See the Salary Tracker" },
      { href: "/banks/", label: "Browse UAE banks" },
    ],
    guideIds: [
      "salary-transfer-mechanics-2026",
      "emirates-nbd-close-dormant-salary-account",
      "hsbc-uae-direct-debit-change-biller",
      "choosing-first-uae-bank",
      "expat-starter-avoid-mistakes",
      "expat-starter-banking-basics",
      "uae-corporate-tax-overview",
    ],
  },
  {
    id: "points-and-miles",
    navLabel: "Points & miles",
    title: "Use points and miles",
    description: "Compare transfers and redemptions, or find out how to claim missing points.",
    links: [
      { href: "/transfer-finder/", label: "Find transfer routes" },
      { href: "/airlines/", label: "Browse airline programmes" },
    ],
    guideIds: [
      "expat-starter-points-101",
      "ihg-dubai-bonus-points-package-elite-status",
      "qatar-british-airways-avios-refund-account",
      "marriott-bonvoy-five-nights-one-reservation",
      "hilton-honors-family-rooms-one-bill",
      "ba-household-avios-children-uae",
      "enoc-skywards-apple-pay",
      "etihad-family-card-vouchers",
      "adcb-touchpoints-flex-digital-jaywan-uae",
      "best-uae-points-programmes-premium-cabin-2026",
      "etihad-guest-missing-miles-claim-route-uae",
      "gha-discovery-titanium-breakfast-second-room-dubai",
      "sofitel-palm-accor-points",
      "accor-suite-upgrade-deadline",
      "adcb-airport-touchpoints",
      "ihg-confirmable-suite-upgrade-uae-paid-rate-check",
      "marriott-bonvoy-gift-stay-or-transfer-points-uae",
      "ramadan-iftars-on-points",
      "samsung-uae-etihad-guestpay",
      "skywards-business-class-redemptions-2026",
      "skywards-miles-dubai-duty-free",
      "skywards-rail-ticket",
      "skywards-missing-flight-miles-emirates-flydubai-uae",
      "uae-hotel-missing-stay-hilton-marriott-claim",
      "uae-hotel-points-booking-cancellation-cash-charge",
      "uae-marriott-card-free-night-award-expiry-rebooking",
      "uae-transfer-ratios-2026",
    ],
  },
  {
    // Retain the original anchor for readers who bookmarked this topic.
    id: "travel-and-days-out",
    navLabel: "Travel",
    title: "Plan a trip",
    description: "Check flight and hotel rules and travel costs before booking.",
    links: [{ href: "/news/airlines/", label: "Read the latest airline news" }],
    guideIds: [
      "air-arabia-uae-basic-value-ultimate-baggage",
      "air-arabia-poland-choose-your-airport",
      "dubai-city-check-in-emirates-flydubai",
      "emirates-economy-seat-fees-skywards-companions",
      "flydubai-skywards-classic-reward-cash-miles-change",
      "dxb-emirates-flydubai-pushchair-check-in",
      "emirates-flydubai-codeshare-extra-baggage",
      "emirates-inflight-wifi",
      "etihad-cash-upgrade-bid-original-ticket-terms",
      "etihad-city-check-in-abu-dhabi-versus-airport",
      "etihad-family-baggage",
      "etihad-refund-replaced-card",
      "etihad-shuttle-dubai-al-ain-before-booking",
      "expat-starter-car-costs",
      "hilton-digital-key",
      "palm-jumeirah-late-checkout",
      "hilton-confirmed-connecting-rooms",
      "hotel-best-price-guarantee-uae-accor-ihg",
      "uae-airline-credit-etihad-money-flydubai-voucher",
      "uae-car-hire-card-deposit-preauthorisation-check",
      "uae-flight-ticket-same-passenger-name-correction",
      "uae-flight-travel-agent-changes-and-refunds",
      "uae-hotel-card-incidental-hold-versus-charge",
      "uae-hotel-paying-for-another-guest-card-check-in",
      "uae-tourist-vat-refund-before-bag-drop",
    ],
  },
  {
    id: "days-out",
    navLabel: "Days out",
    title: "Plan a UAE day out",
    description: "Compare tickets, check dates and see what a dining or shopping offer covers.",
    links: [],
    guideIds: [
      "saadiyat-museums-pass-bundle-versus-single-ticket",
      "dubai-brunch-on-credit-card-discounts",
      "dubai-shopping-festival-2026",
      "expo-winter-city-choose-ticket-date",
      "abu-dhabi-boat-show-2026-plan-marina-visit",
    ],
  },
] as const;

const topicByGuideId = new Map<string, string>();
for (const topic of guideTopics) {
  for (const id of topic.guideIds) topicByGuideId.set(id, topic.id);
}

export function groupGuides<T extends { id: string }>(guides: readonly T[]) {
  const groups = guideTopics.map(({ guideIds, ...topic }) => {
    const members = guides.filter((guide) => topicByGuideId.get(guide.id) === topic.id);
    const anchor = members.find((guide) => guide.id === guideIds[0]);
    return { ...topic, guides: anchor ? [anchor, ...members.filter((guide) => guide !== anchor)] : members };
  });

  const more = guides.filter((guide) => !topicByGuideId.has(guide.id));
  return [
    ...groups.filter((group) => group.guides.length > 0),
    ...(more.length ? [{ id: "more-guides", navLabel: "More guides", title: "More guides", description: "More from the DubaiPoints guide library.", links: [], guides: more }] : []),
  ];
}
