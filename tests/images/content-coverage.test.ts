// Content ↔ image coverage — every rendered content entry should have a
// stock image or the dedicated, source-recorded issuer card face behind its
// resolved slug (conventional unless overridden
// by the programme image selection).
//
// StockImage degrades silently to a generated SVG Cover when a slug is
// missing (BankHubLayout and AirlineProgramLayout render no hero at
// all), so nothing else surfaces an imageless page: 7 of the 8 news
// stories filed in August 2026 shipped with placeholder covers and no
// check noticed (29 Aug 2026 site audit). This makes the gap loud.
//
// A deliberate exception goes in ALLOWED_MISSING with a reason — the
// point is that shipping imageless becomes a recorded decision, not an
// accident.

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { HOTEL_PROGRAMME_IDS, programmeImage } from "../../src/lib/programmes";
import { delegatedContent } from "../../scripts/newsroom/delegated-content.mjs";

const root = fileURLToPath(new URL("../..", import.meta.url));

const ALLOWED_MISSING: Record<string, string> = {
  ...delegatedContent().missing,
  "news-emirates-islamic-esavings-salary-cashback-january-2027": "Text-led. Savings file photo on listing only.",
  "news-emirates-nbd-travel-instalments-fee-rewards-january-2027": "Text-led. No statement or example fee screen.",
  "news-gha-discovery-mubadala-claim-year-hotel-status-2027": "Text-led. Room key on listing only; no implied hotel participation.",
  "news-adcb-emax-wallet-exclusions-january-2027": "Text-led. No merchant art or discount voucher.",
  "news-emirates-nbd-emirati-cashback-two-dates-2027": "Text-led. No invitation or prize pictured.",
  "guide-emirates-islamic-amazon-shop-with-points-uae": "Text-led. No customer account or checkout screenshot.",
  "guide-emirates-hold-my-fare-skywards-miles-uae": "Text-led. No simulated fare or availability.",
  "card-al-hilal-cashback-credit-card": "No cleared issuer artwork.",
  "bank-american-express": "Issuer name only. No cleared logo.",
  "card-american-express-gold-credit-card": "No approved Gold Credit Card artwork.",
  "card-american-express-platinum-credit-card": "No approved Platinum Credit Card artwork.",
  "card-liv-tamayaz-world": "Liv website terms §4.20: no commercial reuse clearance for the issuer image.",
  "bank-finance-house": "Text-only issuer hub pending separate issuer artwork review.",
  "card-finance-house-platinum": "Text-only fee profile pending separate issuer artwork review.",
  "bank-arab-bank": "Text-only fee profile pending separate issuer artwork review.",
  "bank-aafaq": "Text-only fee profile pending separate issuer artwork review.",
  "card-arab-bank-visa-classic": "Text-only fee profile pending separate issuer artwork review.",
  "card-aafaq-world-elite": "Text-only fee profile pending separate issuer artwork review.",
  "card-aafaq-platinum": "Text-only fee profile pending separate issuer artwork review.",
  "card-aafaq-titanium": "Text-only fee profile pending separate issuer artwork review.",
  "news-bicester-village-skywards-etihad-guest-january-2027": "Text-led comparison of issuer and outlet deadlines. No event or store photograph.",
  "news-salary-transfer-fab-emirates-nbd-january-2027": "Text-led. Savings file photo on listing only.",
  "news-emirates-islamic-amazon-prime-welcome-january-2027": "Text-led. No card art or simulated reward statement.",
  "news-hyatt-parking-award-globalist-grand-hyatt-dubai": "Text-led. No photograph of an eligible parking site.",
  "news-emirates-nbd-mastercard-golden-transaction-january-2027": "Text-led. No voucher or invitation pictured.",
  "news-nh-collection-ibn-battuta-relaunch-flexible-dubai": "Text-led. No photograph of the featured hotel.",
  "guide-british-airways-avios-subscription-or-one-off-purchase-uae": "Text-led. No simulated balance or reward seat.",
  "news-adcb-traveller-cashback-supermarkets-march-2027": "Text-led. Grocery photo on listing only, not card art.",
  "news-accor-mobile-flexible-rate-uae-hotels-may-2027": "Text-led. Listing shows a file photo, not rate inventory.",
  "news-indigo-dubai-kannur-lucknow-january-2027-schedule": "Text-led. No confirmed schedule or aircraft photo.",
  "guide-emirates-nbd-plus-points-replace-transfer-cancel": "Text-led. No simulated reward balance.",
  "guide-emirates-skywards-book-classic-reward-for-someone-else": "Text-led. No booking or ticket depicted.",
  "guide-conference-hotel-points-master-bill-ihg-marriott-uae": "Text-led. Illustrative billing scenario, no conference venue implied.",
  "news-emirates-nbd-plus-saver-new-money-january-2027": "Text-led. Savings illustration on listing only, not a bank document.",
  "news-hsbc-uae-wego-careem-flight-hotel": "Text-led. No simulated checkout or wallet credit.",
  "news-emirates-airlink-cape-town-skywards-extra-baggage": "Text-led. Emirates file photo on listings only, not the Airlink sector.",
  "guide-emirates-nbd-plus-points-school-fees-or-cashback": "Text-led. No simulated school payment or redemption.",
  "guide-standard-chartered-journey-airport-ride-duty-free": "Text-led. No simulated card transactions or receipts.",
  "guide-ihg-dubai-bonus-points-package-elite-status": "Text-led. Programme terms, not a rate or room guarantee.",
  "guide-flydubai-skywards-classic-reward-cash-miles-change": "Text-led. No simulated award ticket or fare quote.",
  "guide-emirates-economy-seat-fees-skywards-companions": "Text-led. No verified image of the fare and seat pair.",
  "news-emirates-kuala-lumpur-ek346-a380-may": "Text-led. A380 file photo on listings only, not an image of this flight.",
  "guide-emirates-nbd-close-dormant-salary-account": "Text-led. A closure procedure, no simulated account.",
  "news-hsbc-uae-eea-residents-january-offers": "Text-led. No generic branch photo presented as a bank notice.",
  "guide-marriott-bonvoy-five-nights-one-reservation": "Text-led. No simulated booking or certificate.",
  "news-adib-visa-debit-draw-conflicting-dates": "Text-led. Illustrative payment on listings only, no artwork implying a live offer.",
  "guide-emirates-nbd-balance-transfer-early-settlement": "Text-led. No simulated card statement or transfer quote.",
  "guide-hilton-honors-family-rooms-one-bill": "Text-led. A programme rule, not a featured hotel.",
  "guide-qatar-british-airways-avios-refund-account": "Text-led. No simulated linked account or refund receipt.",
  "guide-hsbc-uae-direct-debit-change-biller": "Text-led. No simulated mandate or customer statement.",
  "news-cbd-wallet-bonus-super-saver-infinite": "Text-led. Two competing cards, not one issuer face.",
  "news-citi-premier-vox-solo-pairs-careem": "Text-led. No mock ticket or checkout.",
  "news-turkish-miles-expiry-ticket-uae": "Text-led. No simulated miles balance.",
  "news-hilton-ihg-rollover-nights-year-end": "Text-led. Two loyalty rules, not a property.",
  "news-jumeirah-beach-hotel-bonus-upgrade": "Text-led. No claim to a particular room or view.",
  "guide-ba-household-avios-children-uae": "Text-led. No simulated child account.",
  "news-etihad-a321lr-delhi-bengaluru-schedule": "Text-led. No confirmed image of the revised layout.",
  "news-adib-smiles-spending-bonus": "Text-led. Application window, not a handset promotion.",
  "guide-palm-jumeirah-late-checkout": "Text-led. Two distinct resort policies; neither property guarantees the extension.",
  "news-emirates-casablanca-lounge-access": "Text-led. No cleared photograph of the new Casablanca lounge.",
  "news-emirates-islamic-cashback-thresholds": "Text-led. Statement periods and categories, not one particular card.",
  "guide-etihad-family-baggage": "Text-led. No stock image establishes a family ticket allowance.",
  "news-enbd-etihad-dining-miles": "Text-led. Comparative earn table for two cards, not one product.",
  "guide-etihad-family-card-vouchers": "Text-led. No simulated personal voucher or family account.",
  "news-gha-titanium-brand-stays": "Text-led. Brand qualification rules, not a room offer.",
  "news-western-sydney-mashreq-avios": "Text-led. No speculative aircraft or award inventory on an unlaunched route.",
  "guide-enoc-skywards-apple-pay": "Text-led. No simulated payment screen or claim about a specific station.",
  "news-festival-city-brunch-refunds": "Text-led. Cancellation terms, not a restaurant review.",
  "guide-emirates-nbd-statement-date": "Text-led. No customer statement or simulated bank interface.",
  "guide-fab-travel-flight-voucher": "Text-led. No guaranteed airport, route or airline to depict.",
  "guide-hilton-digital-key": "Text-led. No fabricated app screen or guest details.",
  "news-marina-festive-market-pass": "Text-led. No cleared market photo, admission details only.",
  "news-flydubai-dubai-weddings": "Text-led. No wedding likenesses or implied booking access.",
  "guide-fab-travel-cashback": "Text-led. No simulated booking or unverified price illustration.",
  "guide-sofitel-palm-accor-points": "Text-led. No speculative new branding or room claim.",
  "guide-accor-suite-upgrade-deadline": "Text-led. No guarantee of a particular hotel or suite.",
  "guide-adcb-airport-touchpoints": "Text-led. No inferred lounge entitlement from a photo.",
  "guide-skywards-rail-ticket": "Text-led. No imitation booking confirmation or passenger ticket.",
  "news-etihad-guest-milesbooster": "Text-led. No simulated member quote or award availability.",
  "news-anantara-palm-year-end-sale-resident-rate-december-2026": "Text-led. No cleared photo of the resort during the dated pool works.",
  "news-dib-emirati-covered-card-launch-offer-january-2027": "Text-led. Future product announcement; no unverified card face.",
  "news-etihad-abu-dhabi-malta-summer-2027": "Text-led. Schedule only, not proof the service has started.",
  "news-etihad-gothenburg-chauffeur-ticket-eligibility": "Text-led. Ticket restrictions; no car or airport transfer represented as included.",
  "guide-emirates-nbd-credit-card-paid-before-auto-debit": "Text-led. No customer bank statements or account screenshots.",
  "guide-gha-discovery-titanium-breakfast-second-room-dubai": "Text-led. Participating rates vary; no room or meal represented as included.",
  "guide-etihad-city-check-in-abu-dhabi-versus-airport": "Text-led. Operator terms and desk hours, not a picture of a different airport desk.",
  "news-qatar-avios-sharjah-privilege-deals-december-2026": "Text-led. Award terms only; no verified screenshot of bookable flights.",
  "news-dib-school-fees-instalments-conversion-january-2027": "Text-led. Payment-channel rules, not an endorsement of a specific card or a banking screen.",
  "news-legoland-hotel-dubai-stay-deadline-december-2026": "Text-led. Package conditions; no image implying park tickets are automatically included.",
  "news-rove-expo-city-winter-city-brunch-december-2026": "Text-led. Brunch and stay dates; no licensed package-specific imagery.",
  "news-yas-island-disney-concert-tickets-abu-dhabi-december-2026": "Text-led. Ticket-holder instructions; no licensed film stills or private QR codes.",
  "guide-royal-air-maroc-avios-availability-search": "Text-led. Search workflow, not a screenshot of live reward availability.",
  "news-etihad-december-promo-seats": "Text-led promotion terms; no cleared image identifying bookable promo inventory.",
  "news-gha-discovery-dollar-purchase": "Text-led invitation and redemption terms; no private member email or misleading generic hotel image.",
  "guide-hilton-confirmed-connecting-rooms": "Text-led booking flow; no cleared image of the actual connecting room or confirmation.",
  "guide-skywards-miles-dubai-duty-free": "Text-led account and outlet requirements; no cleared photograph of a participating till or member information.",
  "guide-enbd-visa-split-payment-protection": "Text-led payment eligibility across multiple card tiers; no single-card image presented as the rule.",
  "guide-samsung-uae-etihad-guestpay": "Text-led checkout guidance; no unverified checkout screen or product photographed as eligible.",
  "news-enbd-visa-winter-cashback": "Text-led card offer terms; no private invitation, card image or award depicted.",
  "news-city-walk-collectors-hub": "Text-led venue timetable distinction; no cleared car-show or market imagery.",
  "news-rakbank-jaywan-mastercard": "No image is used to represent an unissued credit card.",
  "news-canopy-dubai-the-greens": "No cleared current hotel photography or room inventory represented.",
  "news-zabeel-saray-pool-access": "No cleared pool photograph that could imply the planned facility is open.",
  "guide-emirates-inflight-wifi": "Text-led configuration and eligibility guide; no unverified cabin or onboard screen shown.",
  "news-arabian-days-tickets": "Text-led organiser ticketing and timelines; no unlicensed festival photograph or availability implied.",
  "news-etihad-hyatt-mile-transfer": "Text-led cross-programme change without a property, account or award inventory depiction.",
  "news-emirates-family-check-in": "Text-led Emirates notice; no unrelated terminal image implying location of the desks.",
  "news-adib-sharaf-dg-discount": "Text-led bank eligibility and checkout terms; no retailer screen, card or stock depicted.",
  "news-qatar-first-flight-avios": "Text-led enrolment terms, not a photographed flight or guaranteed qualification.",
  "news-millennium-second-room-offer": "Text-led same-family booking terms; no hotel room or availability depicted.",
  "guide-etihad-refund-replaced-card": "Text-led public refund procedures; no private statement, ticket or transaction depicted.",
  "news-dubai-basketball-ilirija-aed15-student-pass-december-2026":
    "Text-led published ticket categories and access rules; no cleared match image or verified seats.",
  "news-accor-qatar-airways-linking-bonus-qualifying-stay-december-2026":
    "Text-led two-programme campaign terms, without a cleared image claiming eligibility or stock.",
  "news-rove-at-the-park-dubai-one-park-ticket-stay-december-2026":
    "Text-led official package conditions; no room, park admission, or photographed stay represented.",
  "guide-adcb-touchpoints-flex-digital-jaywan-uae":
    "Text-led issuer guidance; no banking screen, digital card artwork or account details depicted.",
  "news-qatar-privilege-club-indigo-earn-avios-uae":
    "Text-led loyalty eligibility reporting; a pictured aircraft would not prove an eligible itinerary or fare.",
  "news-accor-ennismore-uae-first-stay-points-december-2026":
    "Text-led terms covering multiple properties; no single hotel photograph represents the whole offer or room availability.",
  "news-abu-dhabi-family-forum-al-bahia-square-december-2026":
    "Text-led organiser notice; no cleared event image or admission, session or booking guarantee.",
  "guide-etihad-cash-upgrade-bid-original-ticket-terms":
    "Text-led cash bid and fare-rule guide; no verified cabin, ticket, account or upgrade inventory depicted.",
  "news-adcb-hayyak-touchpoints-code-card-issuance-december-2026": "Exact issuer offer rules with no bank onboarding screen or depicted approval.",
  "news-qantas-december-status-rollover-emirates-flight-number": "Text-led partner eligibility and rollout; no photograph implies tier credit or an eligible flight.",
  "news-qatar-airways-canberra-via-melbourne-dubai-2026": "Published itinerary comparison with no claimed flown service or live inventory image.",
  "news-sharjah-desert-theatre-december-2026-venue-and-times": "Official place, hours and caveats; no event photograph or confirmed attendee admission.",
  "guide-uae-marriott-card-free-night-award-expiry-rebooking": "Award-expiry and booking checks, without implying an inspected property, room or reservation.",
  "news-ajman-almurabbaa-free-festival-separate-tarab-ticket-2026":
    "Deliberately text-led: distinct government and ticket listings establish access; no festival or artist photography was cleared.",
  "news-emirates-nbd-u-by-emaar-invited-gift-card-11-december-2026":
    "Deliberately text-led: the targeted bank terms establish access; no private invitation or cardholder material is depicted.",
  "news-dubai-parks-silver-pass-festive-blackout-dates-2026":
    "Deliberately text-led: the published pass terms are the evidence, without implying event admission or photographed conditions.",
  "news-hilton-emea-sale-dubai-card-guarantee-2027":
    "Deliberately text-led: two property examples and regional terms establish scope without implying a priced room or checked stock.",
  "guide-uae-hotel-card-incidental-hold-versus-charge":
    "Deliberately text-led: public hotel policies establish the distinctions without simulating a hotel bill or bank statement.",
  "news-gitex-dubai-summit-expo-venues-metro-2026":
    "Deliberately text-led: organiser venue and Metro instructions are the evidence; no single event photo represents both sites.",
  "news-difc-icd-brookfield-place-festive-market-2026":
    "Text-led event access reporting; no cleared event image or implied ticket or seat availability.",
  "news-dubai-shopping-festival-bay-free-concert-registration":
    "Text-led event access reporting; no cleared event image or implied ticket or seat availability.",
  "news-eurowings-dubai-premium-biz-seat-december-2026":
    "Text-led primary-source terms; no cleared subject-specific image or implied availability.",
  "news-rove-dubai-attraction-tickets-direct-rate-december-2026":
    "Text-led primary-source terms; no cleared subject-specific image or implied availability.",
  "guide-uae-car-hire-card-deposit-preauthorisation-check":
    "Text-led primary-source terms; no cleared subject-specific image or implied availability.",
  "news-al-hilal-sharaf-dg-december-card-direct-2026":
    "Text-led, first-party terms; no cleared subject-specific imagery or depicted availability.",
  "guide-etihad-shuttle-dubai-al-ain-before-booking":
    "Text-led, first-party terms; no cleared subject-specific imagery or depicted availability.",
  "news-dubai-eid-al-etihad-metro-and-public-parking-2026":
    "Text-led RTA timetable; no event attendance, live station state or parking availability is depicted.",
  "news-etihad-abu-dhabi-stopover-hotel-december-blackouts-2026":
    "Text-led stopover terms; no hotel image or route image claims an available room or changed flight.",
  "news-adib-talabat-eid-al-etihad-app-card-checkout-2026":
    "Text-led issuer checkout rules; no unlicensed card or app imagery or checked transaction.",
  "news-address-winter-uae-one-night-book-by-23-december":
    "Text-led operator offer conditions without a pictured room, first-hand stay or checked inventory.",
  "news-adib-temporary-covered-card-limit-increase-ends-20-december":
    "Text-led issuer notice; no credit approval, change in account state or issuer art depicted.",
  "guide-uae-flight-ticket-same-passenger-name-correction":
    "Text-led carrier procedures; no passenger, ticket record or private travel document depicted.",
  "news-hatta-art-creator-camp-december-family-sessions":
    "Text-led official family-event timetable and registration limits; no licensed scene or confirmed attendance.",
  "news-dib-noon-minutes-thursday-dib25-december-2026":
    "Text-led issuer checkout terms; no image implies eligibility or a tested discount.",
  "news-cathay-asia-miles-partner-awards-january-2027":
    "Text-led partner-award ticketing rules; no aircraft or inventory image implies verified award availability.",
  "news-gha-ja-the-resort-dubai-double-discovery-dollars-december":
    "Text-led issuer booking conditions; no resort image implies a reviewed room or stay.",
  "news-qatar-privilege-club-lower-qpoints-thresholds-18-december":
    "Text-led programme threshold and renewal rules; no route or inventory represented.",
  "guide-paying-abroad-local-currency-versus-aed-card-check":
    "Text-led retail payment comparison; no image implies a tested terminal, issuer transaction, or fee saving.",
  "deal-citi-intercontinental-rak-flexible-rate": "Text-led issuer offer. No property photograph or inventory was verified for the promotion.",
  "deal-citi-img-worlds-general-admission": "Text-led gate-price offer. No approved IMG park or admission photograph.",
  "deal-citi-kidzania-standard-tickets": "Text-led issuer terms for two venues. No licensed KidZania ticket image.",
  "deal-citi-dubai-ice-rink-admission": "Text-led counter offer. No cleared Dubai Ice Rink session photo.",
  "deal-dib-talabat-weekend-dib25": "Text-led issuer offer using the existing licensed talabat partner mark; no campaign photograph cleared.",
  "bank-sharjah-islamic-bank": "Text-led issuer fee references; no cleared bank or campaign artwork.",
  "card-sharjah-islamic-bank-smiles-titanium-mastercard": "Text-led source reference; no cleared issuer card artwork.",
  "card-sharjah-islamic-bank-smiles-world-mastercard": "Text-led source reference; no cleared issuer card artwork.",
  "news-mercato-eid-al-etihad-workshop-timetable-2026":
    "Text-led organiser timetable and activity distinctions, without licensed event imagery or assumed attendance.",
  "news-hilton-apartment-collection-dubai-business-bay-december-2026":
    "Text-led property listing and booking checks; no licensed property picture or room inspection.",
  "news-rakbank-flight-hotel-cashback-invitation-december-2026":
    "Text-led invitation terms; no issuer image or illustration implies offer eligibility.",
  "guide-dxb-emirates-flydubai-pushchair-check-in":
    "Text-led carrier baggage procedures; no photo implies cabin permission or gate return.",
  "guide-air-arabia-uae-basic-value-ultimate-baggage":
    "Text-led fare comparison; no aircraft or baggage photo establishes a fare entitlement.",
  "news-dubai-3-day-super-sale-eid-extension-november-2026":
    "Text-led organiser dates and store checks; no venue photograph implies participation or verified stock.",
  "news-fairmont-dubai-black-friday-full-prepayment-2026":
    "Text-led prepayment terms; no cleared property image or checked room inventory.",
  "news-etihad-guest-maldivian-award-flights-november-2026":
    "Text-led partner redemption announcement; no route-specific aircraft image or confirmed award inventory.",
  "news-al-ain-thuraya-festival-exhibition-museum-oasis-passes-2026":
    "Text-led organiser and ticket terms; no cleared event or venue image.",
  "news-adib-share-coffee-machine-digital-offer-november-2026":
    "Text-led amended issuer terms; no cleared reward or card image.",
  "news-hilton-lxr-mangroves-abu-dhabi-cash-or-points":
    "Text-led Hilton directory and booking explanation; no cleared property image or checked award inventory.",
  "guide-saadiyat-museums-pass-bundle-versus-single-ticket":
    "Text-led official ticket and venue information; no photograph suggests admission to a particular venue.",
  "guide-uae-tourist-vat-refund-before-bag-drop":
    "Text-led FTA and operator procedure; no private travel document or refund record is depicted.",
  "news-dib-emirates-islamic-agreement-cardholders-2026":
    "Issuer announcement and exchange filing are the evidence; no card or issuer-mark image represents customer terms.",
  "news-sharjah-eid-al-etihad-museums-fort-maritime-kalba-2026":
    "Published festival and venue dates are the evidence; no venue image has been cleared or visit claimed.",
  "news-emirates-eid-al-etihad-onboard-dubai-lounges-december-2026":
    "Airline menu announcement, not a flown review; no photograph implies lounge or return-flight entitlement.",
  "news-legoland-dubai-hotel-uae-national-day-theme-park-tickets-2026":
    "Exact hotel offer terms; no cleared property photography, booked inventory or package experience claimed.",
  "guide-uae-airline-credit-etihad-money-flydubai-voucher":
    "Official voucher instructions; no private account, cardholder or booking is depicted.",
  "news-accor-black-friday-overseas-hotels-no-uae-2026":
    "Regional offer terms; no picture implies a property is participating or a room is available.",
  // 14 Dec: the related-card selectors identify the files; the issuer's
  // /en/uae/neo/transparency/disclaimer/ does not clear reproduction.
  "card-mashreq-alislami-cashback": "Platinum Elite lists mai-neo-cashback-product-card-360x220.ashx. Al Islami Visa identified; reuse not cleared.",
  "card-cbd-al-islami-super-saver": "Text-led issuer fee profile. No cleared Islamic Super Saver image; never substitute the conventional card.",
  "card-mashreq-islamic-platinum-elite": "Cashback lists mai-neo-platinum-elite-product-card-360x220.ashx. Al Islami Visa identified; reuse not cleared.",
  "card-mashreq-emirati-solitaire": "Platinum Elite lists MAI_Solitaire_Visa_flat.ashx for Emirati Solitaire, not conventional Solitaire. Reuse not cleared.",
  "news-aeroplan-points-expiry-resumes-november-2026":
    "Text-led official Aeroplan inactivity policy and account checklist; no aircraft or account image evidences an individual expiry.",
  "news-ihg-voco-dubai-triple-base-points-december-2026":
    "Text-led brand-specific points terms; no hotel image evidences a qualifying rate or account eligibility.",
  "news-accor-caravan-hatta-four-times-reward-points":
    "Text-led programme terms and named participating property, without cleared property photography or a checked room rate.",
  "news-mashreq-24x7-cashback-card-check-your-spend":
    "Text-led issuer documents and merchant coding; no product image represents cashback eligibility.",
  "guide-uae-credit-card-renewal-recurring-payments":
    "Text-led card updater and merchant cancellation checklist; no account or cardholder details depicted.",
  "news-flydubai-bangkok-don-mueang-third-daily-november-2026":
    "Text-led announced timetable; no licensed route-specific photograph or flown review.",
  "news-etihad-guest-november-promo-seats-2026":
    "Text-led award comparison; no photograph represents live award inventory.",
  "news-atlantis-the-palm-black-friday-room-park-tickets-2026":
    "Text-led exact-property terms, without cleared property photography or a verified rate.",
  "news-avani-ibn-battuta-black-friday-room-upgrade-2026":
    "Text-led exact-property terms, without cleared property photography or an inspected room.",
  "news-samsung-uae-wio-card-checkout-november-2026":
    "Text-led merchant checkout terms; no card or device imagery implies offer eligibility.",
  "news-adib-mumzworld-november-checkout-code":
    "Text-led issuer checkout terms; no card image represents card eligibility.",
  "guide-ihg-confirmable-suite-upgrade-uae-paid-rate-check":
    "Text-led programme terms; no suite image implies confirmed room availability.",
  // slug: reason
  "guide-uae-credit-card-instalment-refund":
    "Text-led issuer and retailer refund instructions; no manufactured payment or statement image.",
  "guide-uae-supplementary-credit-card-spending-limit":
    "Text-led issuer controls and liability guide; no cardholder account image is needed.",
  "news-emirates-thanksgiving-dubai-us-check-flight-menu":
    "Text-led published menu eligibility; no image should imply what one specific flight serves.",
  "news-etihad-white-friday-2026-compare-final-fare":
    "Text-led fare comparison; an aircraft image would not substantiate an itinerary or fare.",
  "news-kempinski-downtown-dubai-black-friday-flexible-2026":
    "Text-led comparison of terms at two named hotels; no cleared image or on-property inspection is represented.",
  "news-sheikh-zayed-festival-eid-al-etihad-al-wathba-2026":
    "Text-led timetable and access advice; no licensed event photograph or attendance claim.",
  "guide-emirates-flydubai-codeshare-extra-baggage":
    "Text-led comparison checklist; a photograph cannot show the baggage allowance on a specific ticket.",
  "guide-uae-credit-card-closure-checklist":
    "Text-led first-party closure checklist; no stock card, account details or statement image is needed.",
  "news-motn-2026-al-ain-al-dhafra-opening-hours":
    "Text-led account of source terms or a published timetable; no event, hotel or airline imagery has been cleared for this report.",
  "news-millennium-celebrate-uae-three-night-staycation-2026":
    "Text-led account of source terms or a published timetable; no event, hotel or airline imagery has been cleared for this report.",
  "news-dubai-eid-al-etihad-2026-city-walk-bluewaters":
    "Text-led account of source terms or a published timetable; no event, hotel or airline imagery has been cleared for this report.",
  "news-fly-jinnah-al-ain-islamabad-lahore-december-2026":
    "Text-led account of source terms or a published timetable; no event, hotel or airline imagery has been cleared for this report.",
  "news-marriott-skywards-your-world-rewards-register-before-paid-stay-december-2026":
    "Text-led account of source terms or a published timetable; no event, hotel or airline imagery has been cleared for this report.",
  "news-abu-dhabi-maritime-heritage-festival-2026-times-tickets":
    "Text-led visiting hours and access; no event photograph cleared.",
  "news-flydubai-five-december-routes-check-return-flight":
    "Text-led airline timetable; no cleared route photograph or first-hand flight claim.",
  "news-six-senses-palm-dubai-december-wellness-package":
    "Text-led hotel package analysis; no cleared property photo or hosted stay claim.",
  "guide-uae-flight-travel-agent-changes-and-refunds":
    "Text-led ticket-servicing instructions; no route or airline photograph is evidence of the refund rules.",
  "guide-uae-card-welcome-bonus-posting-date":
    "Text-led issuer-terms checklist; no artwork or account data is needed.",
  "guide-uae-hotel-missing-stay-hilton-marriott-claim":
    "Text-led missing-stay instructions; no private statement or hotel image represents eligibility.",
  "news-frieze-abu-dhabi-2026-public-tickets-mamsha-sculpture":
    "Text-led timetable and access report; event photography was not cleared for republication.",
  "guide-hotel-best-price-guarantee-uae-accor-ihg":
    "Text-led rate-match checklist; a property image would not establish offer or claim eligibility.",
  "news-air-arabia-egypt-cairo-al-ain-december-flights":
    "Text-led timetable report; no licensed route-specific photo cleared, and no flown review is claimed.",
  "news-radisson-black-friday-prepaid-hotel-uae-2026":
    "Text-led campaign analysis; showing one property could imply participation or availability.",
  "guide-uae-credit-card-cash-advance-checklist":
    "Text-led statement and fee checklist; no source-licensed card or statement image is needed.",
  "bank-nbf": "Text-led issuer directory entry with a plain-text label rather than an issuer mark.",
  "bank-nbk": "Text-led issuer directory entry with a plain-text label rather than an issuer mark.",
  "bank-nbq": "Text-led issuer directory entry; no issuer logo or artwork was used.",
  "bank-ajman-bank": "Text-led issuer directory entry; no issuer logo or artwork was used.",
  "bank-cbi": "Text-led issuer directory entry; no issuer logo or artwork was used.",
  "bank-al-masraf": "Text-led issuer directory entry; no issuer logo or artwork was used.",
  "card-al-masraf-mastercard-platinum": "Text-led scoped issuer fee profile; no cleared card artwork.",
  "card-al-masraf-mastercard-world": "Text-led scoped issuer fee profile; no cleared card artwork.",
  "card-al-masraf-mastercard-platinum-covered": "Islamic Platinum fee reference only; no cleared exact-tier art. Do not reuse the conventional card.",
  "card-al-masraf-mastercard-world-covered": "Islamic World fee reference only; no cleared exact-tier art. Do not reuse the conventional card.",
  "card-dubai-first-cashback": "Text-led fee reference; the issuer banner verifies network identity but is not cleared standalone card artwork. No substitute image.",
  "card-dubai-first-low-rate": "Text-led standard Low-Rate fee reference; the issuer banner verifies network identity but is not cleared standalone card artwork. Do not substitute a variant.",
  "card-cbi-mastercard-titanium": "Text-led scoped issuer fee profile; no cleared card artwork.",
  "card-cbi-rewards-platinum-mastercard": "Text-led scoped issuer fee profile; no cleared card artwork.",
  "card-cbi-rewards-world-mastercard": "Text-led scoped issuer fee profile; no cleared card artwork.",
  "card-rakbank-air-arabia-platinum": "Issuer website reproduction requires clearance. No third-party or proxy image.",
  "card-ajman-bank-life-cashback-platinum": "Issuer campaign artwork does not identify each tier separately.",
  "card-ajman-bank-life-cashback-world": "Overlapping campaign faces do not establish which is World.",
  "card-ajman-bank-bright-titanium": "Text-led scoped issuer fee profile; no cleared card artwork.",
  "card-ajman-bank-bright-platinum": "Text-led scoped issuer fee profile; no cleared card artwork.",
  "card-ajman-bank-bright-world": "Text-led scoped issuer fee profile; no cleared card artwork.",
  "bank-united-arab-bank": "Text-led issuer directory entry: plain name identifier, not issuer artwork.",
  ...Object.fromEntries(["mastercard-titanium", "mastercard-platinum", "mastercard-world", "islamic-mastercard-titanium"].map(
    suffix => [`card-united-arab-bank-${suffix}`, "Text-led scoped issuer profile; no issuer card artwork is republished."],
  )),
  "card-nbk-visa-gold": "Issuer artwork on hold: NBK's current UAE catalogue does not match a Gold row to the older image.",
  "card-nbq-visa-gold": "Text-led, scoped issuer profile; no issuer card artwork is republished.",
  "card-nbq-visa-platinum": "Text-led, scoped issuer profile; no issuer card artwork is republished.",
  ...Object.fromEntries(["skywards-signature", "skywards-black", "barca-cashback", "rta", "amazon-world", "amazon-platinum", "flex-elite", "cashback-plus",
    "etihad-guest-saqer", "etihad-guest-ameera", "etihad-guest-platinum", "emarati"].map(
    slug => [`card-emirates-islamic-${slug}`, "Text-led exact-product issuer profile; no approved card art is republished."],
  )),
  "card-emirates-islamic-cashback": "Text-led: the exact issuer face exists, but no reuse permission is established under the issuer’s website and mark restrictions. No sibling art or illustration is shown.",
  // 14 Dec: single faces in FAB's Islamic Cards selector, not the hero
  // composites. FAB's /en-ae/disclaimer does not clear reproduction.
  "card-fab-cashback-islamic": "islamic-cashback-cc-dp.png is a standalone World Mastercard candidate. Reject the overlapping hero; reuse not cleared.",
  "card-fab-blue-islamic": "fab-blue-islamic-cc-dp.jpg is the Islamic Visa Signature candidate, not conventional Blue. Reuse not cleared.",
  ...Object.fromEntries(["visa-infinite", "super-saver", "smiles-signature"].map(
    product => [`card-cbd-${product}`, "Text-led exact conventional issuer profile; no issuer card artwork is republished."],
  )),
  "news-uae-card-change-log-citi-cash-back-application-route":
    "Deliberately text-led: the issuer terms and worked comparison are the evidence; no decorative article hero, with the existing fallback cover on the listing.",
  "news-uae-salary-switch-scorecard":
    "Deliberately text-led: three dated, issuer-sourced examples need no decorative hero; the news listing retains its existing fallback cover.",
  "news-cash-or-miles-uae-flight-break-even":
    "Deliberately text-led: the worked comparisons are the visual focus and no image should imply that the hypothetical flights were priced or booked.",
  "news-cash-or-miles-etihad-abu-dhabi-muscat":
    "Deliberately text-led: the dated, parsed pricing evidence is the focus; the listing uses an original route pictogram, not a photo implying first-hand travel.",
  "news-flydubai-december-europe-returns":
    "Deliberately text-led: this is a timetable report, not a flight review. No licensed photograph for these routes or original on-location imagery was verified for this item.",
  "news-skywards-my-family-pooling-pause":
    "Deliberately text-led: the official account-transition notice is the evidence; an aircraft photo would not illustrate the pooling or transfer rules.",
  "news-emirates-skywards-buy-miles-bonus-december-2026":
    "Deliberately text-led: the public campaign terms establish both bonus windows; no private email, checkout or unrelated photograph is published.",
  "news-riverland-pinoy-fest-date-ticket-check-2026":
    "Deliberately text-led: the venue's dated ticket listing is the evidence; no event photograph or generic park image is republished.",
  "news-emirates-durban-seasonal-return-flight-check":
    "Deliberately text-led: the announced January timetable is the evidence; no aircraft photograph implies that a flight or seat was verified.",
  "news-standard-chartered-targeted-cashback-november-2026":
    "Deliberately text-led: the invitation terms and payment exclusions are the evidence; a card image would not establish customer eligibility.",
  "news-emirates-premium-economy-europe-segment-check":
    "Deliberately text-led: the published cabin schedule and programme rules are the evidence; cabin art would not establish the equipment or cabin on a reader's flight.",
  "guide-abu-dhabi-boat-show-2026-plan-marina-visit":
    "Deliberately text-led: access and opening-time evidence comes from official event and ticket listings; no event photograph was cleared.",
  "news-etihad-calgary-daily-october-2027":
    "Deliberately text-led: the published timetable is the evidence; no licensed route-specific image was cleared.",
  "news-citi-uae-premier-rewards-airport-dining-january-2027":
    "Deliberately text-led: dated issuer allowances are the evidence; artwork would not establish entitlement.",
  "news-ihg-cyber-sale-middle-east-deposit-2026":
    "Deliberately text-led: a dated multi-property rate check is the evidence; no one hotel image represents the offer.",
  "news-global-village-taylor-swift-tribute-november-25-2026":
    "Deliberately text-led: dated operator schedule and entry rules are the evidence; no cleared event image or artist likeness.",
  "news-krisflyer-offline-service-fee-december-2026":
    "Deliberately text-led: the airline's fee table is the evidence; aircraft or route imagery would not verify the fee or waiver.",
  "news-hyatt-delta-bonus-tier-night-december-2026":
    "Text-led review candidate; a property photo would not establish offer eligibility.",
  "guide-dubai-city-check-in-emirates-flydubai":
    "Text-led review candidate; the carrier service table is the evidence.",
  "guide-expo-winter-city-choose-ticket-date":
    "Deliberately text-led; no imagery licensed to represent the event.",
  "guide-air-arabia-poland-choose-your-airport":
    "Deliberately text-led; the guide compares schedules, fare types and airport connections rather than claiming a first-hand flight.",
  "news-emirates-islamic-barca-cashback-card-free-for-life-up-to-4-percent":
    "Deliberately text-led: the issuer's offer page is the evidence. No clean issuer card art is published for this card yet, and a football or stadium photo would imply club imagery we do not hold.",
  "news-world-of-hyatt-2027-free-night-suite-award-check":
    "Deliberately text-led: Official programme terms are the evidence; an image would not verify individual room availability.",
  "guide-marriott-bonvoy-gift-stay-or-transfer-points-uae":
    "Deliberately text-led: Programme rules are the evidence; no claim about a particular property or a hosted stay.",
  "guide-emirates-nbd-first-card-statement-payment-check":
    "Deliberately text-led: Issuer support and payment terms; no fabricated statement or cardholder information.",
  "guide-etihad-guest-missing-miles-claim-route-uae":
    "Deliberately text-led: Official claim-route instructions are the evidence; no private membership or account image.",
  "news-dxb-concourse-b-business-lounge-opening":
    "Deliberately text-led: Named reporting and airline access guidance, not unverified photography of the new lounge.",
  "news-skywards-miles-mall-online-shopping-bonus-ends-6-december-2026":
    "Deliberately text-led: Portal conditions and reward timing are the evidence, not an aircraft image or an account screenshot.",
  "news-al-hilal-amazon-app-december-code-2026":
    "Deliberately text-led: The official promotion terms are the evidence; no private Amazon checkout or issuer imagery is used.",
  "news-four-seasons-dubai-residents-key-difc-or-beach-2026":
    "Deliberately text-led: Compares two properties; a single venue photo would misrepresent scope. No booking or stay was undertaken.",
  "guide-uae-card-refund-cashback-checklist":
    "Deliberately text-led: Issuer documents and calendar-month comparison are the evidence, without a fabricated card statement.",
  "news-rakbank-air-arabia-web-fare-discount-december-2026":
    "Deliberately text-led: The bank's dated campaign terms and direct browser steps are the evidence. No eligible fare or checkout was captured.",
  "news-adib-jumbo-december-covered-card-discount-2026":
    "Deliberately text-led: Eligibility, the spend test, and payment exclusions come from the issuer's documents, not an illustrative checkout or card image.",
  "news-etihad-abu-dhabi-gothenburg-year-round-december-2026":
    "Deliberately text-led: Dated carrier and airport statements establish the intended schedule. No licensed inaugural-flight or route-specific image exists in this release.",
  "news-oneandonly-royal-mirage-new-year-resident-gala-2026":
    "Deliberately text-led: The current hotel package terms are the evidence. No licensed image of this gala was cleared.",
  "guide-uae-hotel-points-booking-cancellation-cash-charge":
    "Deliberately text-led: Compares two programmes' written charge and refund rules; no fabricated booking or card statement.",
  "guide-skywards-missing-flight-miles-emirates-flydubai-uae":
    "Deliberately text-led: Official claim channels and the programme rules provide the evidence without private account imagery.",
  "news-ms-foodhall-dubai-festival-city-blue-rewards":
    "Deliberately text-led: The retailer opening notice and separate rewards rules are the evidence. No private checkout or receipt imagery is used.",
  "news-taj-dubai-december-breakfast-offer-2026":
    "Deliberately text-led: A single property photo would misrepresent the three-property check; no booking or bespoke hotel imagery was used.",
  "news-air-arabia-sharjah-frankfurt-duesseldorf-rail-december-2026":
    "Deliberately text-led: The published airline dates and two airport transport arrangements are the evidence, not an unverified route or train image.",
  "guide-uae-grocery-cashback-merchant-category-checkout":
    "Deliberately text-led: Issuer merchant-classification terms support the guide without simulated statements, checkouts or card art.",
  "news-emirates-christmas-festive-menu-check-your-flight-2026":
    "Deliberately text-led: the airline's selected-flight and lounge menus are the evidence without suggesting a particular meal or seat was inspected.",
  "guide-uae-hotel-paying-for-another-guest-card-check-in":
    "Deliberately text-led: three named policy examples are compared without implying a stay, private reservation or authorisation form.",
  // Phase E.26 deals (20 October 2026): photos are seeded by
  // .github/workflows/seed-images-e26.yml after push. Remove each line once
  // the manifest carries it (the stale-entry test below will insist).
};

const manifest = JSON.parse(
  readFileSync(`${root}/data/stock/manifest.json`, "utf8"),
);
const manifestEntries: Array<{ slug: string; file: string; source_id?: string; source: string }> = Array.isArray(manifest)
  ? manifest
  : (manifest.images ?? manifest.entries);
const slugs = new Set(manifestEntries.map((e) => e.slug));
// The 9 October issuer-card-art amendment uses a separate provenance
// manifest; do not demand a duplicate stock row for the same real card.
const cardArt: Record<string, { file: string; url: string; page: string | null; width: number; height: number }> = JSON.parse(
  readFileSync(`${root}/data/card-art/manifest.json`, "utf8"),
);
function hasIssuerArt(id: string): boolean {
  const art = cardArt[id];
  if (!art) return false;
  assert.equal(art.file, `images/cards/${id}.webp`, `${id}: card-art path must identify this card`);
  assert.ok(existsSync(`${root}/public/${art.file}`), `${id}: issuer art file is missing`);
  assert.ok(art.width > 0 && art.height > 0, `${id}: issuer art dimensions are missing`);
  assert.equal(new URL(art.url).protocol, "https:", `${id}: image source must be recorded`);
  if (art.page) assert.equal(new URL(art.page).protocol, "https:", `${id}: product source must be HTTPS`);
  return true;
}

const contentIds = (dir: string): string[] =>
  readdirSync(`${root}/src/content/${dir}`)
    .filter((f) => f.endsWith(".mdx") || f.endsWith(".md"))
    .map((f) => f.replace(/\.(mdx|md)$/, ""));

const surfaces: Array<[string, string[]]> = [
  ["guide-", contentIds("guides")],
  ["news-", contentIds("news")],
  ["deal-", contentIds("deals")],
  ["bank-", contentIds("banks")],
  ["programme-", contentIds("programs")],
  [
    "card-",
    Object.keys(JSON.parse(readFileSync(`${root}/src/data/cards.json`, "utf8"))),
  ],
];

test("every content entry has a stock image, real issuer card art or a recorded exception", () => {
  const missing: string[] = [];
  for (const [prefix, ids] of surfaces) {
    for (const id of ids) {
      const slug = prefix === "programme-" ? programmeImage(id).slug : `${prefix}${id}`;
      const issuerImage = prefix === "card-" && hasIssuerArt(id);
      if (!slugs.has(slug) && !issuerImage && !(slug in ALLOWED_MISSING)) missing.push(slug);
    }
  }
  assert.deepEqual(
    missing,
    [],
    `content entries without a manifest image — fetch one via refetch-image.yml or record a reason in ALLOWED_MISSING:\n  ${missing.join("\n  ")}`,
  );
});

test("hotel directory and hub images resolve to licensed files, not the retired Accor photo", () => {
  for (const id of HOTEL_PROGRAMME_IDS) {
    const image = programmeImage(id);
    const entry = manifestEntries.find((item) => item.slug === image.slug);
    assert.ok(entry, `${id} must resolve to a manifest image`);
    assert.ok(existsSync(`${root}/public/${entry.file}`), `${entry.file} is missing`);
    assert.notEqual(entry.source, "ai-generated", `${id} must use a photograph`);
    assert.notEqual(entry.source_id, "20543524", "the former Sofitel is now a Dorint property");
    if (id === "accor-all") assert.equal(image.caption, "Novotel Barcelona City");
  }
});

test("held card art stays out of the fetch queue, manifest and public files", () => {
  const sources: Record<string, { url: string | null; rejectedUrl?: string }> = JSON.parse(
    readFileSync(`${root}/data/card-art/sources.json`, "utf8"),
  );
  // Wio's rejected phone screenshot is recorded in the issuer ledger, not
  // ALLOWED_MISSING: a stock photograph is not evidence of a card face.
  const held = new Set(["wio-credit"]);
  for (const key of Object.keys(ALLOWED_MISSING)) {
    if (key.startsWith("card-")) held.add(key.slice("card-".length));
  }
  // A previously rejected file can coexist with a different, approved face.
  for (const [id, source] of Object.entries(sources)) {
    if (source.rejectedUrl) assert.notEqual(source.url, source.rejectedUrl, `${id}: rejected source re-queued`);
  }
  for (const id of held) {
    assert.equal(sources[id]?.url ?? null, null, `${id}: resolve the recorded hold before queueing issuer artwork`);
    assert.ok(!Object.hasOwn(cardArt, id), `${id}: held art in issuer manifest`);
    for (const subdir of ["", "thumb/"]) {
      const file = `public/images/cards/${subdir}${id}.webp`;
      assert.ok(!existsSync(`${root}/${file}`), `${id}: held file ${file}`);
    }
  }
});

test("ALLOWED_MISSING carries no stale entries", () => {
  const allContent = new Set(
    surfaces.flatMap(([prefix, ids]) => ids.map((id) => `${prefix}${id}`)),
  );
  for (const slug of Object.keys(ALLOWED_MISSING)) {
    assert.ok(
      allContent.has(slug),
      `ALLOWED_MISSING lists ${slug}, which no longer matches any content entry`,
    );
    assert.ok(
      !slugs.has(slug),
      `ALLOWED_MISSING lists ${slug}, but the manifest now carries it — remove the exception`,
    );
  }
});
