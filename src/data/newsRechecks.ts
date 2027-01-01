import { isNewsSourceReviewDue } from "../lib/newsSourceReview.mjs";

// Dated, individual editorial judgements. Do not infer expiry from a review date.
// Evidence: .council/research/2026-12/2026-12-{13,14,21,26,30}-news-rechecks.md
export const reviewLabels = {
  ended: "Ended",
  bookingClosed: "Booking closed",
  record: "Background",
  dates: "Date check",
  schedule: "Timetable check",
  correction: "Correction",
  unconfirmed: "Terms not confirmed",
} as const;

type Review = { deadline: string; kind: keyof typeof reviewLabels; note: string; checkedAt?: string };
const initialCheck = "2026-12-13T00:00:00+04:00";
const december14 = "2026-12-14T22:28:00+04:00";
const december21 = "2026-12-21T22:29:48+04:00";
const december26 = "2026-12-26T14:35:00+04:00";
const december30 = "2026-12-30T21:39:00+04:00";
const checkDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dubai",
});
// .council/research/2027-01/jan-expiry-{banking,travel}.md
const january1 = "2027-01-01T17:08:43+04:00";
export const newsRechecks: Readonly<Record<string, Review>> = {
  "gha-titanium-brand-stays": {
    deadline: "2026-12-30", kind: "dates", checkedAt: january1,
    note: "The paid extension closed on 30 December. Annual status qualification is separate. Check which year your stay checked out in.",
  },
  "turkish-miles-expiry-ticket-uae": {
    deadline: "2026-12-30", kind: "unconfirmed", checkedAt: january1,
    note: "The 2023 example has passed. We could not verify the current expiry rules. Check your individual miles statement before moving any points.",
  },
  "adcb-hayyak-touchpoints-code-card-issuance-december-2026": {
    deadline: "2026-12-31", kind: "dates", checkedAt: january1,
    note: "The December card issue deadline has passed. If you qualified, check your purchase window separately.",
  },
  "adib-jumbo-december-covered-card-discount-2026": {
    deadline: "2026-12-31", kind: "ended", checkedAt: january1,
    note: "The December Jumbo discount has ended in store and online. ADIB now marks the offer as expired.",
  },
  "adib-share-coffee-machine-digital-offer-november-2026": {
    deadline: "2026-12-31", kind: "dates", checkedAt: january1,
    note: "The approval window has closed. The January issue deadline is for existing applicants. Check the separate purchase and collection dates.",
  },
  "al-hilal-amazon-app-december-code-2026": {
    deadline: "2026-12-31", kind: "ended", checkedAt: january1,
    note: "The December Amazon code has expired. Do not reuse it for a January order.",
  },
  "al-hilal-etihad-guest-card-page-still-live-after-deactivation": {
    deadline: "2026-12-31", kind: "unconfirmed", checkedAt: january1,
    note: "The old card page is not evidence of new applications. Check your replacement card and programme with the bank.",
  },
  "cbd-wallet-bonus-super-saver-infinite": {
    deadline: "2026-12-31", kind: "unconfirmed", checkedAt: january1,
    note: "We could not recheck the current campaign document. Do not assume the earlier application or spending dates still apply.",
  },
  "citi-premier-vox-solo-pairs-careem": {
    deadline: "2026-12-31", kind: "dates", checkedAt: january1,
    note: "From 1 January, Citi says Premier’s VOX offer is buy one, get one free. The single-ticket discount below describes December.",
  },
  "dib-emirati-covered-card-launch-offer-january-2027": {
    deadline: "2026-12-31", kind: "unconfirmed", checkedAt: january1,
    note: "DIB announced a January launch. That does not confirm applications are open or that the limited reward is still available.",
  },
  "dib-noon-minutes-thursday-dib25-december-2026": {
    deadline: "2026-12-31", kind: "ended", checkedAt: january1,
    note: "The Thursday discount covered eligible December orders. Do not assume the same code works in January.",
  },
  "emirates-family-check-in": {
    deadline: "2026-12-31", kind: "record", checkedAt: january1,
    note: "The check-in guidance was issued for December travel. Check current arrangements before heading to the airport.",
  },
  "emirates-islamic-emarati-covered-card-aed-1000-welcome-cashback-31-october": {
    deadline: "2026-12-31", kind: "unconfirmed", checkedAt: january1,
    note: "The January campaign banner conflicts with the December sourcing deadline in the terms. Do not rely on cashback for a new application.",
  },
  "emirates-islamic-switch-welcome-extended-30-september": {
    deadline: "2026-12-31", kind: "dates", checkedAt: january1,
    note: "The welcome offer ended in December. The January change concerns ongoing cashback, not extra time to apply.",
  },
  "emirates-nbd-new-account-air-arabia-return-ticket-31-december": {
    deadline: "2026-12-31", kind: "dates", checkedAt: january1,
    note: "The account opening window closed in December. Earlier applicants still need to check their funding and payroll deadlines.",
  },
  "emirates-nbd-plus-saver-new-money-january-2027": {
    deadline: "2026-12-31", kind: "dates", checkedAt: january1,
    note: "The December balance is the comparison point, not the end of the offer. Check both the qualifying period and the later retention test.",
  },
  "etihad-a321lr-delhi-bengaluru-schedule": {
    deadline: "2026-12-31", kind: "schedule", checkedAt: january1,
    note: "The report concerns selected spring flights. Check the aircraft and seat map for both directions. Etihad can change aircraft.",
  },
  "four-seasons-dubai-residents-key-difc-or-beach-2026": {
    deadline: "2026-12-31", kind: "dates", checkedAt: january1,
    note: "Check your hotel’s resident rate and proof-of-residence terms. The two properties do not share a verified year-end cut-off.",
  },
  "gha-ja-the-resort-dubai-double-discovery-dollars-december": {
    deadline: "2026-12-31", kind: "bookingClosed", checkedAt: january1,
    note: "Booking closed in December. Eligible guests can still complete their stays by the April checkout deadline.",
  },
  "hilton-honors-more-points-to-play-uae-hotels-31-december": {
    deadline: "2026-12-31", kind: "ended", checkedAt: january1,
    note: "Qualifying stays had to finish in December. A January room sale does not extend this points promotion.",
  },
  "hilton-ihg-rollover-nights-year-end": {
    deadline: "2026-12-31", kind: "dates", checkedAt: january1,
    note: "Check your January account activity. Hilton does not roll surplus nights from 2026 into 2027. IHG has a separate rule.",
  },
  "hsbc-uae-eea-residents-january-offers": {
    deadline: "2026-12-31", kind: "dates", checkedAt: january1,
    note: "The January change concerns customers resident in the European Economic Area. It is not a general end to HSBC UAE services.",
  },
  "hyatt-delta-bonus-tier-night-december-2026": {
    deadline: "2026-12-31", kind: "ended", checkedAt: january1,
    note: "The December Hyatt and Delta stay credit has ended. Later programme benefits have separate terms.",
  },
  "ihg-garner-hotels-uae-dubai-al-jaddaf-ras-al-khaimah": {
    deadline: "2026-12-31", kind: "record", checkedAt: january1,
    note: "The two projects have different listings. Check the exact property and your dates before assuming either hotel is taking bookings.",
  },
  "ihg-one-rewards-triple-points-app-second-stay-31-december": {
    deadline: "2026-12-31", kind: "ended", checkedAt: january1,
    note: "This app promotion ended in December. Nights outside the earning window do not qualify.",
  },
  "ihg-voco-dubai-triple-base-points-december-2026": {
    deadline: "2026-12-31", kind: "ended", checkedAt: january1,
    note: "IHG marks this voco promotion as ended. The original registration link is not a new offer.",
  },
  "mashreq-aura-credit-cards-launch-alshaya": {
    deadline: "2026-12-31", kind: "unconfirmed", checkedAt: january1,
    note: "This is a launch report. We could not reconfirm the current product terms. Check exclusions and fees before using the card overseas.",
  },
  "oneandonly-royal-mirage-new-year-resident-gala-2026": {
    deadline: "2026-12-31", kind: "ended", checkedAt: january1,
    note: "The New Year’s Eve gala required a December stay. A later checkout did not extend eligibility.",
  },
  "qatar-first-flight-avios": {
    deadline: "2026-12-31", kind: "dates", checkedAt: january1,
    note: "Enrolment closed in December. Members who joined in time should still check their qualifying flight deadline in June.",
  },
  "rakbank-air-arabia-web-fare-discount-december-2026": {
    deadline: "2026-12-31", kind: "bookingClosed", checkedAt: january1,
    note: "Booking closed in December. Tickets booked in time can have a later travel date. Check the May travel cut-off.",
  },
  "rove-dubai-attraction-tickets-direct-rate-december-2026": {
    deadline: "2026-12-31", kind: "ended", checkedAt: january1,
    note: "This attraction package was for stays ending in December. Do not assume a new direct booking includes the tickets.",
  },
  "standard-chartered-targeted-cashback-november-2026": {
    deadline: "2026-12-31", kind: "unconfirmed", checkedAt: january1,
    note: "The spending period ended. The bank shows a different start date. Check your invitation and account status before counting on a February credit.",
  },
  "world-of-hyatt-new-hotels-double-points-25000-cap": {
    deadline: "2026-12-31", kind: "dates", checkedAt: january1,
    note: "Check the named rate and your hotel’s own check-in dates. Opening offers do not share one year-end deadline.",
  },
  "marriott-bonvoy-upgrade-list-app-beta-not-yet-uae": {
    deadline: "2026-11-30", kind: "unconfirmed", checkedAt: december30,
    note: "Marriott’s terms make room upgrades subject to availability on arrival. We found no confirmation of an app upgrade list at UAE hotels.",
  },
  "emirates-christmas-festive-menu-check-your-flight-2026": {
    deadline: "2026-12-26", kind: "ended", checkedAt: december30,
    note: "The advertised Christmas menus ended on 26 December 2026. Check the menu for your flight and date.",
  },
  "adib-visa-debit-draw-conflicting-dates": {
    deadline: "2026-12-27", kind: "unconfirmed", checkedAt: december30,
    note: "Abu Dhabi Islamic Bank lists the promotion through 31 January 2027. We could not verify whether a purchase during that period earns a draw entry.",
  },
  "flydubai-dubai-weddings": {
    deadline: "2026-12-27", kind: "record", checkedAt: december30,
    note: "The agreement covers Dubai Weddings participants. The announcement gives no fare amount, booking channel or start date.",
  },
  "accor-ennismore-uae-first-stay-points-december-2026": {
    deadline: "2026-12-28", kind: "bookingClosed", checkedAt: december30,
    note: "Accor’s 27 December 2026 booking and registration deadlines have passed. If you met both, complete your eligible stay by 28 February 2027.",
  },
  "skywards-my-family-pooling-pause": {
    deadline: "2026-12-28", kind: "dates", checkedAt: december30,
    note: "Emirates still lists a January 2027 pause without an exact day. Closing the account before January forfeits the remaining pooled miles.",
  },
  "uae-salary-switch-payout-calendar": {
    deadline: "2026-12-28", kind: "record", checkedAt: december30,
    note: "Emirates Islamic processes rewards after qualification. First Abu Dhabi Bank checks each month. Dubai Islamic Bank times its fee refund separately.",
  },
  "uae-salary-switch-scorecard": {
    deadline: "2026-12-28", kind: "dates", checkedAt: december30,
    note: "First Abu Dhabi Bank requires the first qualifying salary to reach an eligible account by 31 December 2026. Opening an account by then is not enough.",
  },
  "taj-dubai-december-breakfast-offer-2026": {
    deadline: "2026-12-29", kind: "dates", checkedAt: december30,
    note: "The original terms end on 29 December 2026. Taj’s banners show later dates, but we could not verify an extension.",
  },
  "legoland-dubai-hotel-uae-national-day-theme-park-tickets-2026": {
    deadline: "2026-12-02", kind: "ended", checkedAt: december26,
    note: "The National Day booking and stay windows ended on 2 December. We withdrew the guest restriction because eligibility remains unconfirmed.",
  },
  "emirates-casablanca-lounge-access": {
    deadline: "2026-12-22", kind: "record", checkedAt: december26,
    note: "Emirates opened its lounge in Casablanca’s Terminal 2. Skywards Silver alone does not include complimentary lounge access there.",
  },
  "emirates-islamic-barca-cashback-card-free-for-life-up-to-4-percent": {
    deadline: "2026-12-22", kind: "dates", checkedAt: december26,
    note: "The Barça ticket draw’s spending period ended on 22 December. The card’s cashback and annual fee terms are separate from the draw.",
  },
  "emirates-skywards-buy-miles-bonus-december-2026": {
    deadline: "2026-12-22", kind: "ended", checkedAt: december26,
    note: "The invitation to buy or gift Skywards Miles with a bonus ended on 22 December. The first phase closed on 10 December.",
  },
  "address-winter-uae-one-night-book-by-23-december": {
    deadline: "2026-12-23", kind: "dates", checkedAt: december26,
    note: "The December dates below applied to the original Address offer. The hotel group has since listed later booking and stay dates.",
  },
  "anantara-palm-year-end-sale-resident-rate-december-2026": {
    deadline: "2026-12-23", kind: "bookingClosed", checkedAt: december26,
    note: "Both advertised booking deadlines have passed. The resort plans to reopen the pool and deck on 1 April 2027. The lagoons and beach remain open.",
  },
  "gha-discovery-dollar-purchase": {
    deadline: "2026-12-23", kind: "correction", checkedAt: december26,
    note: "GHA excludes online travel agent and tour operator rates. We withdrew our broader statement about all wholesale rates. The purchase offer has ended.",
  },
  "rove-at-the-park-dubai-one-park-ticket-stay-december-2026": {
    deadline: "2026-12-23", kind: "dates", checkedAt: december26,
    note: "Rove has since listed a later stay window for direct bookings. The December prices below are not a quote for a new booking.",
  },
  "six-senses-palm-dubai-december-wellness-package": {
    deadline: "2026-12-23", kind: "ended", checkedAt: december26,
    note: "The advertised booking deadline was 23 December and the stay period ended on 24 December. Those dates applied to the opening package only.",
  },
  "abu-dhabi-family-forum-al-bahia-square-december-2026": {
    deadline: "2026-12-24", kind: "ended", checkedAt: december26,
    note: "The announced dates for Al Bahia Square were 12 to 23 December. The programme does not confirm dates for another edition.",
  },
  "emirates-nbd-salary-transfer-cashback-up-to-aed-6000-24-december": {
    deadline: "2026-12-24", kind: "dates", checkedAt: december26,
    note: "Applications closed on 24 December. Later salary, card and cashback deadlines can still matter for customers who joined in time.",
  },
  "festival-city-brunch-refunds": {
    deadline: "2026-12-24", kind: "ended", checkedAt: december26,
    note: "The 25 December brunches at Anise and Zaytoun have passed. Their published conditions did not promise a partial refund for absent guests.",
  },
  "western-sydney-mashreq-avios": {
    deadline: "2026-12-24", kind: "schedule", checkedAt: december26,
    note: "Qatar Airways plans its first Western Sydney flight for 15 December 2027. Check award seats before making an irreversible transfer from Mashreq.",
  },
  "adib-smiles-spending-bonus": {
    deadline: "2026-12-25", kind: "dates", checkedAt: december26,
    note: "The January spending bonus requires an application from 25 to 31 December 2026. January is a spending window, not an extension for applications.",
  },
  "accor-qatar-airways-linking-bonus-qualifying-stay-december-2026": {
    deadline: "2026-12-15", kind: "dates", checkedAt: december21,
    note: "The linking deadline has passed. Members who linked in time still need to complete a qualifying Accor stay by 1 February 2027.",
  },
  "adib-temporary-covered-card-limit-increase-ends-20-december": {
    deadline: "2026-12-20", kind: "dates", checkedAt: december21,
    note: "The change took effect on 20 December. The notice covers new requests, not the outcome of applications already submitted.",
  },
  "air-arabia-sharjah-frankfurt-duesseldorf-rail-december-2026": {
    deadline: "2026-12-16", kind: "schedule", checkedAt: december21,
    note: "Air Arabia confirms both routes have launched. Allow time to reach the right station before booking a train from Frankfurt or Düsseldorf.",
  },
  "city-walk-collectors-hub": {
    deadline: "2026-12-20", kind: "ended", checkedAt: december21,
    note: "Collectors Hub and the Coca-Cola Arena Winter Market both ended on 20 December. The wider City Walk programme has separate dates.",
  },
  "etihad-abu-dhabi-gothenburg-year-round-december-2026": {
    deadline: "2026-12-17", kind: "schedule", checkedAt: december21,
    note: "Etihad launched the Abu Dhabi–Gothenburg route on 17 December. The year-round service is not daily, so compare both legs before booking.",
  },
  "flydubai-five-december-routes-check-return-flight": {
    deadline: "2026-12-17", kind: "schedule", checkedAt: december21,
    note: "The first three dates in flydubai’s announcement have passed. The airline listed 25 December for Shymkent and 29 December for Samarkand.",
  },
  "frieze-abu-dhabi-2026-public-tickets-mamsha-sculpture": {
    deadline: "2026-12-16", kind: "ended", checkedAt: december21,
    note: "The Mamsha Beach sculpture exhibition was scheduled to end on 16 December. The separate ticketed fair at Manarat Al Saadiyat ended in November.",
  },
  "ihg-cyber-sale-middle-east-deposit-2026": {
    deadline: "2026-12-15", kind: "bookingClosed", checkedAt: december21,
    note: "IHG says the Cyber Sale has ended. Already booked? Your confirmation sets out the deposit and cancellation terms for your stay.",
  },
  "marriott-skywards-your-world-rewards-register-before-paid-stay-december-2026": {
    deadline: "2026-12-15", kind: "ended", checkedAt: december21,
    note: "This targeted bonus covered stays through 15 December. Marriott’s link now leads to the general partnership page, not bonus registration.",
  },
  "qatar-airways-canberra-via-melbourne-dubai-2026": {
    deadline: "2026-12-16", kind: "schedule", checkedAt: december21,
    note: "Qatar Airways listed 9 December for its return via Melbourne. A Melbourne ticket alone does not cover the onward flight to Canberra.",
  },
  "qatar-privilege-club-lower-qpoints-thresholds-18-december": {
    deadline: "2026-12-18", kind: "dates", checkedAt: december21,
    note: "Qatar Airways lists standard Qpoints thresholds from 19 December. For renewals, the tier expiry date determines which table applies.",
  },
  "sharjah-desert-theatre-december-2026-venue-and-times": {
    deadline: "2026-12-17", kind: "ended", checkedAt: december21,
    note: "Visit Sharjah listed 16 December as the festival’s final day. The venue and times below applied to that edition only.",
  },
  "world-of-hyatt-3000-bonus-points-every-three-nights-15-december": {
    deadline: "2026-12-15", kind: "ended", checkedAt: december21,
    note: "Hyatt’s autumn bonus ended on 15 December. Only eligible nights after registration counted, so earlier stays cannot qualify retrospectively.",
  },
  "all-accor-double-points-uae-hotels-book-by-13-december": {
    deadline: "2026-12-13", kind: "bookingClosed", checkedAt: december14,
    note: "Registration and booking closed on 13 December (Central European time). Eligible stays booked under the offer can still qualify through 31 March 2027.",
  },
  "arabian-days-tickets": {
    deadline: "2026-12-13", kind: "ended", checkedAt: december14,
    note: "Arabian Days ended on 13 December. The ticket instructions below were for the 2026 festival only.",
  },
  "dubai-basketball-ilirija-aed15-student-pass-december-2026": {
    deadline: "2026-12-13", kind: "ended", checkedAt: december14,
    note: "The 13 December fixture has passed. Check the ticket options for your next match before relying on this student pass.",
  },
  "riverland-pinoy-fest-date-ticket-check-2026": {
    deadline: "2026-12-13", kind: "ended", checkedAt: december14,
    note: "Pinoy Fest at Riverland ended on 13 December. The festival dates and ticket advice below do not apply to a new visit.",
  },
  "air-arabia-sharjah-amman-city-airport-four-weekly-15-november": {
    deadline: "2026-11-30", kind: "schedule",
    note: "Air Arabia announced flights to Amman City (ADJ), not Queen Alia (AMM). Check the airport code and departure time on your ticket before arranging a pickup.",
  },
  "uae-card-change-log-citi-cash-back-application-route": {
    deadline: "2026-12-04", kind: "record",
    note: "This is a November comparison, not a current quote. Check the offer on your application page separately from the spending test for waiving the renewal fee.",
  },
  "abu-dhabi-maritime-heritage-festival-2026-times-tickets": {
    deadline: "2026-11-29", kind: "ended",
    note: "The Corniche festival ended on 29 November. Its shuttle and ticket arrangements were for that edition only.",
  },
  "accor-black-friday-overseas-hotels-no-uae-2026": {
    deadline: "2026-12-01", kind: "ended",
    note: "Our original report put the booking deadline at 1 December. UAE hotels were not included. A later stay date does not reopen the sale.",
  },
  "adib-talabat-eid-al-etihad-app-card-checkout-2026": {
    deadline: "2026-12-06", kind: "ended",
    note: "Abu Dhabi Islamic Bank marks this talabat offer as expired. Do not increase your basket to try to trigger the old code.",
  },
  "aeroplan-points-expiry-resumes-november-2026": {
    deadline: "2026-11-29", kind: "correction",
    note: "We previously said 30 November. Air Canada dates its inactivity policy to 29 November. Check your own account before moving points.",
  },
  "air-arabia-egypt-cairo-al-ain-december-flights": {
    deadline: "2026-12-02", kind: "schedule",
    note: "For a departure just after midnight, check which evening you need to leave for the airport. The launch timetable does not guarantee seats.",
  },
  "ajman-almurabbaa-free-festival-separate-tarab-ticket-2026": {
    deadline: "2026-12-11", kind: "dates",
    note: "The concert was on 11 December. The organiser listed free festival entry through 14 December, separately from the concert ticket.",
  },
  "al-ain-thuraya-festival-exhibition-museum-oasis-passes-2026": {
    deadline: "2026-12-06", kind: "ended",
    note: "The festival ended on 6 December. Its combined pass does not establish what a museum or oasis ticket includes on another date.",
  },
  "al-hilal-15000-salary-campaign-quietly-ended": {
    deadline: "2026-11-30", kind: "ended",
    note: "The bank’s campaign terms ended on 4 August. The page remaining online does not make a new salary transfer eligible.",
  },
  "al-hilal-sharaf-dg-december-card-direct-2026": {
    deadline: "2026-12-12", kind: "dates",
    note: "Al Hilal lists a window from 5 December to 31 January. Check card and product restrictions before paying, especially if you used an earlier offer.",
  },
  "all-accor-hotel-sale-uae-15-percent-prepaid-book-by-1-december": {
    deadline: "2026-12-11", kind: "ended",
    note: "Accor closed Stay For More bookings on 11 December. The later stay deadline applies to reservations already made.",
  },
  "atlantis-the-palm-black-friday-room-park-tickets-2026": {
    deadline: "2026-11-29", kind: "correction",
    note: "We originally reported a 29 November deadline. The resort now lists 4 December as the last booking day. Both dates have passed.",
  },
  "avani-ibn-battuta-black-friday-room-upgrade-2026": {
    deadline: "2026-12-01", kind: "ended",
    note: "Our original report put the upgrade deadline at 1 December. The hotel’s separate Stay Longer rate does not establish a free upgrade.",
  },
  "cash-or-miles-emirates-three-quotes": {
    deadline: "2026-12-05", kind: "record",
    note: "The fares in this example are hypothetical. Compare cash, Cash+Miles and a Classic Reward for the same flight, including the charges due in cash.",
  },
  "dib-emirates-islamic-agreement-cardholders-2026": {
    deadline: "2026-12-04", kind: "record",
    note: "The banks announced an agreement, not a change to your card. Use your issuer’s payment instructions unless it tells you otherwise.",
  },
  "difc-icd-brookfield-place-festive-market-2026": {
    deadline: "2026-12-12", kind: "ended",
    note: "The market ended on 12 December. The outdoor screening and age restrictions were specific to that programme.",
  },
  "dubai-3-day-super-sale-eid-extension-november-2026": {
    deadline: "2026-12-03", kind: "ended",
    note: "Visit Dubai lists 3 December as the end of the extension. Check the shop’s current price, not the November campaign discount.",
  },
  "dubai-eid-al-etihad-2026-city-walk-bluewaters": {
    deadline: "2026-12-03", kind: "ended",
    note: "These were Eid events, not a recurring waterfront timetable. Check the event calendar for your actual date.",
  },
  "dubai-eid-al-etihad-metro-and-public-parking-2026": {
    deadline: "2026-12-04", kind: "ended",
    note: "The parking waiver ended on 4 December. Extended Metro hours covered operating days through 5 December.",
  },
  "dubai-shopping-festival-bay-free-concert-registration": {
    deadline: "2026-12-12", kind: "dates",
    note: "The Sharmoofers date has passed. Visit Dubai listed Mohamed Chaker separately for 19 December. A listing does not guarantee a place.",
  },
  "emirates-eid-al-etihad-onboard-dubai-lounges-december-2026": {
    deadline: "2026-12-03", kind: "ended",
    note: "The Eid menus covered specific flights and lounge dates in early December. Check the menu for your own flight.",
  },
  "emirates-nbd-u-by-emaar-invited-gift-card-11-december-2026": {
    deadline: "2026-12-11", kind: "ended",
    note: "The offer’s application window closed on 11 December. If you applied in time, the card’s issue date starts the separate purchase window.",
  },
  "emirates-skywards-double-miles-hotels-car-rental-accor-bonus-30-november": {
    deadline: "2026-11-30", kind: "ended",
    note: "Holiday bookings closed on 26 November and hotel and car bookings on 30 November. January is a completion deadline, not extra time to book.",
  },
  "emirates-thanksgiving-dubai-us-check-flight-menu": {
    deadline: "2026-11-30", kind: "ended",
    note: "The Thanksgiving menu ended on 30 November. The US route alone does not entitle you to that menu on another date.",
  },
  "etihad-abu-dhabi-red-sea-twice-weekly-from-25-october": {
    deadline: "2026-11-30", kind: "schedule",
    note: "The launch announcement described a change in frequency. Check both flight dates before committing to a hotel or a transfer.",
  },
  "etihad-guest-maldivian-award-flights-november-2026": {
    deadline: "2026-12-12", kind: "record",
    note: "Etihad confirmed partner redemptions beyond Malé. Check availability for each leg and whether the flights are on one ticket before transferring miles.",
  },
  "etihad-guest-november-promo-seats-2026": {
    deadline: "2026-11-27", kind: "ended",
    note: "November’s Promo Seats booking window closed on 27 November. A new sale on the same page does not extend the original travel dates.",
  },
  "etihad-white-friday-2026-compare-final-fare": {
    deadline: "2026-11-29", kind: "ended",
    note: "The White Friday sale ended on 29 November. Price a new trip using the final fare, including bags and seats.",
  },
  "eurowings-dubai-premium-biz-seat-december-2026": {
    deadline: "2026-12-12", kind: "record",
    note: "A BIZclass fare alone does not secure a Premium BIZ seat. Check the seat map and charge for the specific Dubai flight.",
  },
  "fairmont-dubai-black-friday-full-prepayment-2026": {
    deadline: "2026-12-01", kind: "ended",
    note: "Fairmont closed this prepaid rate to new bookings on 1 December. If you booked it, check the cancellation and deposit terms in your confirmation.",
  },
  "fly-jinnah-al-ain-islamabad-lahore-december-2026": {
    deadline: "2026-12-04", kind: "schedule",
    note: "These are the announced launch times. Check the arrival date on the Lahore leg before booking a transfer.",
  },
  "flydubai-december-europe-returns": {
    deadline: "2026-12-24", kind: "schedule", checkedAt: "2026-12-26T11:59:00+04:00",
    note: "Both Salzburg route pages now agree with flydubai’s announced weekly frequency. Check the timetable for both legs before paying for a hotel.",
  },
  "flydubai-dubai-budapest-daily-from-25-october": {
    deadline: "2026-11-30", kind: "schedule",
    note: "Use the route page for the service pattern. The launch fare and any baggage arrangements do not establish the price or allowance for a new ticket.",
  },
  "gitex-dubai-summit-expo-venues-metro-2026": {
    deadline: "2026-12-11", kind: "ended",
    note: "The 2026 event has finished. Check the venue on your new pass before using this year’s station or shuttle advice.",
  },
  "global-village-taylor-swift-tribute-november-25-2026": {
    deadline: "2026-11-25", kind: "ended",
    note: "Both advertised performances were on 25 November. A park admission ticket does not guarantee another performance.",
  },
  "hatta-art-creator-camp-december-family-sessions": {
    deadline: "2026-12-03", kind: "ended",
    note: "The advertised sessions ended on 3 December. The event listing is not confirmation of another children’s camp.",
  },
  "hilton-lxr-mangroves-abu-dhabi-cash-or-points": {
    deadline: "2026-12-12", kind: "record",
    note: "A Hilton listing does not guarantee a reward night. Check cash and points availability for the same room and dates.",
  },
  "kempinski-downtown-dubai-black-friday-flexible-2026": {
    deadline: "2026-12-02", kind: "ended",
    note: "The booking window ended on 2 December. A later stay date does not mean the flexible sale rate is still available.",
  },
  "mercato-eid-al-etihad-workshop-timetable-2026": {
    deadline: "2026-12-03", kind: "ended",
    note: "The workshop timetable covered 1 to 3 December only. Check the mall’s current programme for a new visit.",
  },
  "millennium-celebrate-uae-three-night-staycation-2026": {
    deadline: "2026-12-06", kind: "ended",
    note: "The stay window ended on 6 December. The campaign page does not establish a free night on a new reservation.",
  },
  "motn-2026-al-ain-al-dhafra-opening-hours": {
    deadline: "2026-12-02", kind: "ended",
    note: "The Al Ain and Al Dhafra programmes ended on 2 December. The Corniche programme has separate dates and admission arrangements.",
  },
  "ms-foodhall-dubai-festival-city-blue-rewards": {
    deadline: "2026-12-11", kind: "record",
    note: "Brand cashback and mall receipt points are different benefits. Check the specific Foodhall checkout before counting on either.",
  },
  "radisson-black-friday-prepaid-hotel-uae-2026": {
    deadline: "2026-12-02", kind: "ended",
    note: "Radisson closed bookings on 2 December. The later stay period does not reopen the prepaid promotion.",
  },
  "rakbank-flight-hotel-cashback-invitation-december-2026": {
    deadline: "2026-12-12", kind: "ended",
    note: "The invitation and booking window closed on 12 December. Do not send a new enrolment text. Keep your original invitation and receipts if you took part.",
  },
  "samsung-uae-wio-card-checkout-november-2026": {
    deadline: "2026-11-30", kind: "ended",
    note: "The Wio card campaign ended on 30 November. Check the current checkout price without assuming that the discount still applies.",
  },
  "sharjah-eid-al-etihad-museums-fort-maritime-kalba-2026": {
    deadline: "2026-12-03", kind: "ended",
    note: "The museum programme has ended. The Al Khan and Kalba venues listed free admission on 2 and 3 December, separately from their event times.",
  },
  "sheikh-zayed-festival-eid-al-etihad-al-wathba-2026": {
    deadline: "2026-12-05", kind: "ended",
    note: "The extended Eid programme ended on 5 December. That was not the end date of the wider festival.",
  },
  "skywards-miles-mall-online-shopping-bonus-ends-6-december-2026": {
    deadline: "2026-12-06", kind: "ended",
    note: "The shopping bonus ended on 6 December. A different Visa offer on the same page does not renew it.",
  },
};

export function newsRecheckFor(
  slug: string,
  data: { publishedAt: Date; updatedAt?: Date; staleAfter?: Date },
  now = Date.now(),
) {
  const review = newsRechecks[slug];
  if (!review || !isNewsSourceReviewDue(data, now)
      || data.staleAfter?.toISOString().slice(0, 10) !== review.deadline) return undefined;
  const checkedAt = Date.parse(review.checkedAt ?? initialCheck);
  if (!Number.isFinite(checkedAt) || now < checkedAt) return undefined;
  return { ...review, label: reviewLabels[review.kind], checked: checkDate.format(checkedAt) };
}
