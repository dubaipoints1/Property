/**
 * The public corrections log.
 *
 * WHY THIS FILE EXISTS. `/corrections/` was hardcoded HTML: two entries
 * written by hand inside the page, with no machine-readable dates and no
 * count. Adding a third meant editing markup, and nothing on the page or
 * anywhere else could say how many corrections we have published or when the
 * last one was — so the log could not be cited as evidence of the thing it
 * exists to prove.
 *
 * That matters because a public corrections log is one of the four things
 * the 2026-06-12 ruling names as our trust posture: "verifiable figures,
 * per-field provenance, named verification dates, and a public corrections
 * log — claims about process the site can actually demonstrate." A claim you
 * cannot count is not demonstrated. Moved to data on 10 September 2026,
 * alongside the F-051 work that made the trust pages scannable.
 *
 * The entries below are migrated verbatim from the page's prose. Nothing was
 * reworded in the move.
 *
 * A correction is permanent. Entries are never edited to soften them and
 * never removed once the page is fixed.
 */

export interface Correction {
  /** The day the correction was published. Machine-readable on purpose. */
  date: Date;
  /** Short title — what was wrong, and how many pages it touched. */
  title: string;
  /** Card slugs affected, for the count and for cross-linking. */
  cardsAffected: string[];
  /** Canonical non-card routes affected by the correction. */
  pagesAffected?: readonly `/${string}/`[];
  /** What we originally published. HTML, because the entries carry links. */
  original: string;
  /** What is true, and what we changed. HTML. */
  corrected: string;
}

export const corrections: readonly Correction[] = [
  {
    date: new Date("2026-12-26"),
    title: "Emirates Islamic salary cashback reversal period",
    cardsAffected: [],
    pagesAffected: ["/news/emirates-islamic-banded-salary-cashback-30-september/"],
    original: 'our <a href="/news/emirates-islamic-banded-salary-cashback-30-september/">September salary cashback report</a> said three consecutive months without a salary credit could trigger reversal.',
    corrected: "the bank could reverse the salary cashback if more than three consecutive calendar months passed without an eligible salary credit during the year following the cashback month.",
  },
  {
    date: new Date("2026-12-26"),
    title: "Emirates Skywards Mile-a-Minute flight eligibility",
    cardsAffected: [],
    pagesAffected: ["/news/emirates-skywards-mile-a-minute-dubai-book-by-5-november/"],
    original: 'our <a href="/news/emirates-skywards-mile-a-minute-dubai-book-by-5-november/">Mile-a-Minute report</a> said the promotion excluded all codeshare flights.',
    corrected: "eligible return fares included EK or FZ flights operated by either Emirates or flydubai. The exclusion applied to other codeshares and interline journeys. The promotion has ended.",
  },
  {
    date: new Date("2026-12-26"),
    title: "GHA DISCOVERY: booking channels",
    cardsAffected: [],
    pagesAffected: ["/news/gha-discovery-dollar-purchase/"],
    original: 'our <a href="/news/gha-discovery-dollar-purchase/">DISCOVERY Dollars report</a> said that all wholesale rates were excluded.',
    corrected: "the programme rules exclude online travel agent and tour operator rates. We withdrew the broader claim about wholesale rates.",
  },
  {
    date: new Date("2026-12-13"),
    title: "Aeroplan inactivity date",
    cardsAffected: [],
    pagesAffected: ["/news/aeroplan-points-expiry-resumes-november-2026/"],
    original: 'in our <a href="/news/aeroplan-points-expiry-resumes-november-2026/">Aeroplan points report</a>, we gave 30 November as the general restart date for inactivity rules.',
    corrected: "Air Canada dates its inactivity policy to 29 November 2026. This was not a common expiry date for all balances.",
  },
  {
    date: new Date("2026-12-13"),
    title: "Al Hilal Bank salary campaign",
    cardsAffected: [],
    pagesAffected: ["/news/al-hilal-15000-salary-campaign-quietly-ended/"],
    original: 'in our <a href="/news/al-hilal-15000-salary-campaign-quietly-ended/">Al Hilal salary campaign report</a>, we claimed a specific search ranking and a definite result for anyone moving a salary after the deadline.',
    corrected: "we removed both claims. The published campaign ended on 4 August, and its headline combined several conditions.",
  },
  {
    date: new Date("2026-12-13"),
    title: "Atlantis, The Palm booking deadline",
    cardsAffected: [],
    pagesAffected: ["/news/atlantis-the-palm-black-friday-room-park-tickets-2026/"],
    original: 'in our <a href="/news/atlantis-the-palm-black-friday-room-park-tickets-2026/">Atlantis, The Palm report</a>, we quoted 29 November as the last day to book the Black Friday rate.',
    corrected: "the resort now lists 4 December 2026. The later stay deadline does not extend the booking window.",
  },
  {
    date: new Date("2026-12-13"),
    title: "flydubai’s Salzburg schedule",
    cardsAffected: [],
    pagesAffected: ["/news/flydubai-december-europe-returns/"],
    original: 'in our <a href="/news/flydubai-december-europe-returns/">flydubai route report</a>, we used the launch announcement for the weekly Salzburg frequency, without distinguishing it from the route page.',
    corrected: "the route listing showed a different frequency at review. We separated the two sources and directed readers to the timetable for their dates.",
  },
  {
    date: new Date("2026-12-13"),
    title: "LEGOLAND guest eligibility",
    cardsAffected: [],
    pagesAffected: ["/news/legoland-dubai-hotel-uae-national-day-theme-park-tickets-2026/"],
    original: 'in our <a href="/news/legoland-dubai-hotel-uae-national-day-theme-park-tickets-2026/">LEGOLAND Dubai report</a>, we stated who could book the National Day package.',
    corrected: "we withdrew the guest restriction because the available records disagree and we could not confirm it from the original terms. The package has ended.",
  },
  {
    date: new Date("2026-12-13"),
    title: "Salary transfer: unsupported return example",
    cardsAffected: [],
    pagesAffected: ["/guides/salary-transfer-mechanics-2026/"],
    original: 'our <a href="/guides/salary-transfer-mechanics-2026/">salary-transfer guide</a> assumed a probability of keeping the bonus and quoted a return with no stated denominator.',
    corrected: 'we withdrew the unsupported illustration, identified the November examples as historical and linked to later campaigns. Compare the reward with actual switching costs instead.',
  },
  {
    date: new Date("2026-12-13"),
    title: "Abu Dhabi Islamic Bank: LuLu Thursday discount",
    cardsAffected: [],
    pagesAffected: ["/deals/adib-lulu-thursdays-20pct/"],
    original: 'our <a href="/deals/adib-lulu-thursdays-20pct/">Abu Dhabi Islamic Bank: LuLu Thursday discount</a> listing quoted a limit per card and projected savings from October.',
    corrected: 'the <a href="https://www.adib.ae/-/media/project/adib/adibsite/docs/offer/2026/aug/lulu-thursdays-offer-tcs.pdf">bank’s terms</a> limit the discount to one qualifying purchase per customer each Thursday. We removed the projection and identified the excluded wallets.',
  },
  {
    date: new Date("2026-12-13"),
    title: "Dubai Islamic Bank: Choix dining exclusions",
    cardsAffected: [],
    pagesAffected: ["/deals/dib-choix-intercontinental-20pct/"],
    original: 'our <a href="/deals/dib-choix-intercontinental-20pct/">Dubai Islamic Bank: Choix dining exclusions</a> listing included cakes to take away in the headline without explaining the dine-in restriction.',
    corrected: 'the <a href="https://www.dib.ae/offers/offer-detail/choix--intercontinental-dubai-festival-city">bank’s terms</a> refer to both takeaway cakes and dining in. We removed the takeaway claim from the headline and highlighted the Christmas and New Year’s Eve exclusions.',
  },
  {
    date: new Date("2026-12-13"),
    title: "Emirates Islamic: noon voucher timing",
    cardsAffected: [],
    pagesAffected: ["/deals/emirates-islamic-noon-gift-card-welcome-31-december/"],
    original: 'our <a href="/deals/emirates-islamic-noon-gift-card-welcome-31-december/">Emirates Islamic: noon voucher timing</a> listing estimated a delivery date for the noon gift card despite conflicting deadlines.',
    corrected: 'the <a href="https://www.emiratesislamic.ae/en/offers/credit-card-noon-gift-card-offer">bank’s terms</a> give inconsistent delivery dates. We withdrew the estimate and distinguished the application deadline from the card issue date.',
  },
  {
    date: new Date("2026-12-13"),
    title: "First Abu Dhabi Bank: unpaid salary cashback",
    cardsAffected: [],
    pagesAffected: ["/deals/fab-salary-cashback-2026/","/guides/salary-transfer-mechanics-2026/"],
    original: 'our <a href="/deals/fab-salary-cashback-2026/">First Abu Dhabi Bank: unpaid salary cashback</a> listing and <a href="/guides/salary-transfer-mechanics-2026/">salary-transfer guide</a> gave a blanket assurance about lock-in and recovery of earlier payments.',
    corrected: 'the <a href="https://www.bankfab.com/-/media/fab-uds/personal/promotions/2026/20-percent-cashback-on-salary-transfers/terms-and-conditions-en.pdf">bank’s terms</a> distinguish monthly eligibility from payment. Closing the account before fulfilment forfeits unpaid cashback. We narrowed the statement in both places.',
  },
  {
    date: new Date("2026-12-13"),
    title: "HSBC: Careem Plus delivery exclusions",
    cardsAffected: [],
    pagesAffected: ["/deals/hsbc-careem-plus-12-months-free/"],
    original: 'our <a href="/deals/hsbc-careem-plus-12-months-free/">HSBC: Careem Plus delivery exclusions</a> listing described delivery as unlimited without identifying an excluded type of restaurant.',
    corrected: 'the <a href="https://www.hsbc.ae/credit-cards/special-offers/careem-get-a-complimentary-12-month-careem-plus-subscription-with-hsbc-simply-add-and-use-your-hsbc-credit-card-on-the-careem-app-15-11-2024/">bank’s terms</a> exclude restaurants using their own delivery staff. We made this restriction explicit.',
  },
  {
    date: new Date("2026-12-13"),
    title: "Mashreq: Cinépolis venue and payment restrictions",
    cardsAffected: [],
    pagesAffected: ["/deals/mashreq-cinepolis-50pct-tickets/"],
    original: 'our <a href="/deals/mashreq-cinepolis-50pct-tickets/">Mashreq: Cinépolis venue and payment restrictions</a> listing described the discount as guaranteed and named only two cards.',
    corrected: 'the <a href="https://www.mashreq.com/-/jssmedia/pdfs/campaigns/Mashreq-Cinepolis-Cinemas-eng.ashx">bank’s terms</a> restrict the offer to Deluxe-Plus seats at Oasis Mall in Sharjah, subject to availability. We clarified eligible cards and the digital-wallet exclusion.',
  },
  {
    date: new Date("2026-12-13"),
    title: "Emirates NBD Marriott Bonvoy World welcome awards",
    cardsAffected: ["emirates-nbd-marriott-bonvoy-world"],
    pagesAffected: ["/guides/best-uae-cards-hotel-points-2026/"],
    original:
      'the <a href="/cards/emirates-nbd-marriott-bonvoy-world/">World profile</a> and <a href="/guides/best-uae-cards-hotel-points-2026/">hotel-points guide</a> overstated the number of Free Night Awards offered up front.',
    corrected:
      'we withdrew the earlier count and the guide’s cash estimate. The <a href="https://www.emiratesnbd.com/en/cards/credit-cards/marriott-bonvoy-world-mastercard">bank’s World page</a> distinguishes the welcome offer from the anniversary award. Confirm the award and enrolment conditions for your application.',
  },
  {
    date: new Date("2026-12-13"),
    title: "Emirates NBD Marriott Bonvoy World Elite bonus and salary transfer",
    cardsAffected: ["emirates-nbd-marriott-bonvoy-world-elite"],
    pagesAffected: ["/guides/best-uae-cards-hotel-points-2026/", "/guides/expat-starter/"],
    original:
      'the <a href="/cards/emirates-nbd-marriott-bonvoy-world-elite/">World Elite profile</a>, <a href="/guides/expat-starter/">Expat Starter</a> and <a href="/guides/best-uae-cards-hotel-points-2026/">hotel-points guide</a> overstated both parts of the welcome bonus. The hotel guide also treated salary transfer as compulsory.',
    corrected:
      'we withdrew the overstated figures and the guide’s fee-offset estimate. The <a href="https://www.emiratesnbd.com/en/cards/credit-cards/marriott-bonvoy-world-elite-mastercard-credit-card">bank’s World Elite page</a> separates activation and joining-fee payment from the retail spending test. Its minimum salary does not establish a universal transfer requirement. Confirm your own enrolment and salary conditions. The guide also now covers both ADIB profiles and distinguishes Accor transfers and dining from stays.',
  },
  {
    date: new Date("2026-12-13"),
    title: "FAB World Elite costs and Dubai brunch discounts",
    cardsAffected: [],
    pagesAffected: ["/guides/dubai-brunch-on-credit-card-discounts/"],
    original:
      'the <a href="/guides/dubai-brunch-on-credit-card-discounts/">Dubai brunch guide</a> recommended FAB World Elite as fee-free with flat earnings and suggested that dining benefits could be combined as a matter of course.',
    corrected:
      'we withdrew the recommendation. A historical fee schedule does not establish a current personal offer. <a href="https://www.bankfab.com/-/media/fab-uds/personal/terms-and-conditions-consolidated/fab-reward-programmes/fab-rewards-terms-and-conditions-en.pdf#page=4">FAB’s rewards terms</a> include lower rates for some categories. <a href="https://www.hilton.com/en/p/dine-like-a-member/terms/">Hilton’s UAE dining offer</a> excludes combinations with credit-card discounts and vouchers.',
  },
  {
    date: new Date("2026-12-13"),
    title: "Rent in 12 fees and credit reporting",
    cardsAffected: [],
    pagesAffected: ["/guides/pay-rent-credit-card-uae-2026/"],
    original:
      'the <a href="/guides/pay-rent-credit-card-uae-2026/">rent guide</a> quoted an older fee range and said using Rent in 12 did not affect a tenant’s credit score.',
    corrected:
      'Property Finder’s current tenant help says late or missed instalments can affect the credit record. The guide now directs readers to the exact in-app quote and explains that early-exit costs depend on the contract and when the landlord was paid.',
  },
  {
    date: new Date("2026-12-13"),
    title: "Visa Airport Companion and Sharjah lounge access",
    cardsAffected: [],
    pagesAffected: ["/guides/uae-airport-lounges-card-access-2026/"],
    original:
      'the <a href="/guides/uae-airport-lounges-card-access-2026/">lounge guide</a> said none of the listed cards used DragonPass and described only Sharjah Airport’s paid listings.',
    corrected:
      'Visa Airport Companion operates in partnership with DragonPass, and DragonPass publicly lists The Lounge at Sharjah. Neither fact guarantees admission for a specific card. The guide now explains how to check an individual membership and separates that from the airport’s paid route.',
  },
  {
    date: new Date("2026-12-06"),
    title: "Yas Island Emirates NBD ticket-offer deadline",
    cardsAffected: [],
    pagesAffected: ["/deals/enbd-yas-island-parks-30pct/"],
    original:
      'we listed <a href="/deals/enbd-yas-island-parks-30pct/">21 December 2026 as the last date</a> without distinguishing the bank deadline from the operators’ deadline.',
    corrected:
      'the bank lists 21 December, but all four operators list 20 December. We use the earlier date for this listing and show both sources. This does not extend a ticket’s redemption window or guarantee availability.',
  },
  {
    date: new Date("2026-12-06"),
    title: "Emirates A350 route scope and Premium Economy layout",
    cardsAffected: [],
    pagesAffected: [
      "/news/emirates-a350-premium-economy-hanoi-ho-chi-minh-city-durban/",
      "/news/emirates-a350-premium-economy-privacy-screen-seat/",
    ],
    original:
      'our <a href="/news/emirates-a350-premium-economy-hanoi-ho-chi-minh-city-durban/">Vietnam and Durban report</a> said every Dubai–Vietnam route and both reports gave a 2-4-2 layout for Durban. The <a href="/news/emirates-a350-premium-economy-privacy-screen-seat/">privacy-screen article</a> also treated aircraft type as sufficient to identify the seat.',
    corrected:
      'the Vietnam announcement covers the named Hanoi and Ho Chi Minh City departures, not Da Nang. Emirates quotes 2-3-2 for Durban. Neither the layout nor the aircraft label confirms the divider, reward inventory or pricing.',
  },
  {
    date: new Date("2026-12-06"),
    title: "Credit-card guide fee, eligibility and rewards assumptions",
    cardsAffected: ["emirates-nbd-skywards-infinite", "emirates-nbd-marriott-bonvoy-world-elite", "hsbc-live-plus"],
    original:
      'our <a href="/guides/expat-starter/">Expat Starter guide</a> presented a spend-based Skywards Infinite renewal waiver and a universal Marriott World Elite salary-transfer requirement. The Marriott example omitted the joining-fee condition and converted billing statements to days. The <a href="/cards/hsbc-live-plus/">HSBC Live+</a> Perks summary implied the disputed aggregate cap was known.',
    corrected:
      'the guide now separates standard joining and renewal fees, does not infer a transfer requirement or waiver, and uses the bank’s published Marriott bonus conditions and billing-statement clock. The HSBC cap is left unresolved. The <a href="/guides/expat-starter-car-costs/">fuel examples</a> state which other spend they assume before applying bonus rates. No whole-card verification date was reset.',
  },
  {
    date: new Date("2026-12-06"),
    title: "Hilton Diamond Reserve qualification and benefits",
    cardsAffected: [],
    pagesAffected: ["/hotels/hilton-honors/"],
    original:
      'our <a href="/hotels/hilton-honors/">Hilton hub</a> implied the nights route was the only practical way to qualify and described the upgrade and lounge benefits without important restrictions.',
    corrected:
      'Hilton offers a stays or nights route, each with an eligible-spend requirement. The status-earned upgrade reward depends on availability and participating properties; lounge and club access are subject to the programme’s guest and property exclusions.',
  },
  {
    date: new Date("2026-11-26"),
    title: "Emirates NBD Marriott Bonvoy World fee and salary-transfer wording",
    cardsAffected: ["emirates-nbd-marriott-bonvoy-world"],
    original:
      'we showed the <a href="/cards/emirates-nbd-marriott-bonvoy-world/">Marriott Bonvoy World</a> as “Free (year 2+)” in card listings, and our <a href="/guides/best-uae-cards-hotel-points-2026/">hotel-points guide</a> gave a zero first-year cost and said a salary transfer was not required.',
    corrected:
      'the bank advertises a fee waiver. Its published standard renewal is <strong>AED 315 including VAT</strong>, but this does not establish the fee, joining charge or salary-transfer terms that apply to a particular applicant. We corrected the review, guide and fee displays and excluded the unconfirmed costs from estimates. This is a correction to our presentation, not a newly announced bank change or a whole-card re-verification. See the <a href="/cards/emirates-nbd-marriott-bonvoy-world/#fee-summary">fee summary and bank sources</a>.',
  },
  {
    date: new Date("2026-11-07"),
    title: "Residual comparison claims about salary floors and unrestricted returns",
    cardsAffected: ["liv-cashback", "wio-credit", "adcb-365-cashback", "mashreq-cashback", "hsbc-live-plus"],
    original:
      'our curated Liv/Wio comparison still said both had no salary floor, despite the earlier salary corrections. Other comparison verdicts treated Liv as ungated, widened ADCB subscription rewards or implied unrestricted Mashreq returns.',
    corrected:
      'the comparison decks and verdicts now retain the account-plan, spend-tier, credit-limit and merchant-channel conditions. They no longer claim that either Liv or Wio has no salary floor, and they do not declare a return winner where the conditions are not modelled. The affected HSBC comparison also states that unresolved eligibility prevents a qualification recommendation. These are corrections to our copy, not newly announced issuer changes; the previously corrected card figures remain unchanged.',
  },
  {
    date: new Date("2026-11-07"),
    title: "Reward restrictions, alternative eligibility and unconfirmed fee bases",
    cardsAffected: [
      "mashreq-cashback", "hsbc-live-plus", "sc-platinum-x",
      "adcb-365-cashback", "adcb-betaqti", "adcb-lulu-platinum",
      "adcb-essential-cashback", "adcb-shukran", "adcb-talabat",
    ],
    original:
      'we described <a href="/cards/mashreq-cashback/">Mashreq Cashback</a> as uncapped and supplied unrestricted return examples. Some ADCB reviews presented salary as the only qualifying route, and our ADCB subscription wording was broader than the eligible merchants. HSBC Live+ salary and interest claims and a Standard Chartered interest basis also lacked consistent source support; some FX labels did not distinguish issuer-only processing from total conversion cost.',
    corrected:
      'Mashreq limits eligible statement-cycle spending to the assigned credit limit; its unmodelled return examples are withdrawn, and conflicting general-spend wording is pending reconciliation. The captured ADCB product pages offer salary <em>or</em> an eligible-credit-limit route: the old numeric records are retained for audit but the qualification claims are Pending. The <a href="https://www.adcb.com/en/multimedia/pdfs/2026/june/home-digital-subscription-guide-en.pdf">ADCB eligibility guide</a> narrows subscriptions, reduced merchant categories and payment channels. HSBC Live+ conflicting salary/interest fields remain Pending; its issuer-processing fee is labelled with its VAT and separate possible scheme-charge basis. The <a href="/cards/sc-platinum-x/">Standard Chartered review</a> uses the source-published monthly retail rate without inferring an annual equivalent. Reviews, relevant guide examples and shared displays carry the limitations. These are corrections to our presentation, not newly announced bank changes or whole-card re-verification; unreviewed fields and original verification dates were not silently reset.',
  },
  {
    date: new Date("2026-11-05"),
    title: "Liv Cashback eligibility and Cashback+ fee VAT treatment",
    cardsAffected: ["liv-cashback", "liv-cashback-plus"],
    original:
      'we said Liv did not publish a minimum salary for its <a href="/cards/liv-cashback/">Cashback</a> and <a href="/cards/liv-cashback-plus/">Cashback+</a> cards. Some card listings and the Finder treated both as having no minimum. We also stored Cashback+ joining and annual fees as AED 700 while labelling them as including VAT.',
    corrected:
      'the <a href="https://www.liv.me/-/media/liv/website/pdf/2024/kfs/apr/liv-credit-card-key-facts-statement-kfs-english.pdf">January 2026 Liv Key Facts Statement</a>, checked on 5 November 2026, gives a minimum monthly salary of <strong>AED 5,000 for Cashback</strong> and <strong>AED 15,000 for Cashback+</strong>, and Cashback+ joining and annual fees of <strong>AED 735 including VAT each</strong>. The <a href="https://www.liv.me/en/liv-credit-card">product page</a> quotes the fees before VAT. We corrected our data, reviews, bank page and affected guides, not a newly announced bank rule or fee change. Salary requirements are separate from cashback spend thresholds and do not guarantee approval. The joining-fee waiver requires a Liv Savings/Current Account with an ongoing Liv Max subscription before applying.',
  },
  {
    date: new Date("2026-11-04"),
    title: "VAT treatment on Citi and ADIB cashback card fees",
    cardsAffected: ["citi-cashback", "adib-cashback-visa"],
    original:
      'our <a href="/cards/citi-cashback/">Citi Cash Back</a> and <a href="/cards/adib-cashback-visa/">ADIB Cashback Visa</a> fee displays added a “+ 5% VAT” label to amounts that already included VAT.',
    corrected:
      'the amounts are <strong>AED 315 including VAT</strong> for Citi when the annual fee applies, and <strong>AED 103.95 including VAT</strong> for ADIB. We corrected the labels, not the stored amounts, after checking the <a href="https://www.citibank.ae/credit-cards/cashback/citi-cashback-credit-card">Citi product page</a> and the <a href="https://www.adib.ae/en/personal/cards/cashback-visa-card/adib-cashback-visa-covered-card">ADIB product page</a> and its linked fee schedule on 4 November 2026. Citi’s first-year and ongoing spend waivers are separate conditions.',
  },
  {
    date: new Date("2026-11-03"),
    title: "Wio Credit minimum salary",
    cardsAffected: ["wio-credit"],
    original:
      'our <a href="/cards/wio-credit/">Wio Credit</a> review, the Wio bank page and our card-eligibility guide said Wio publishes <strong>no minimum salary</strong> for its credit card, and the review showed the salary bar as "Pending".',
    corrected:
      'Wio\'s Personal Credit key facts statement (effective August 2026, re-read 3 November 2026) requires a <strong>monthly salary of AED 7,000 or above</strong>, ages 21 to 65, UAE residency and employment, and at least 3 months in the job. The review, card data, bank page and guide were corrected on 3 November 2026.',
  },
  {
    date: new Date("2026-10-22"),
    title: "ADCB talabat earn structure and ENBD Duo base rate",
    cardsAffected: ["adcb-talabat", "emirates-nbd-duo"],
    original:
      'our <a href="/cards/adcb-talabat/">ADCB talabat</a> review said the card paid a flat <strong>1.25%</strong> back, and its card data recorded the earn as "1 talabat Pro per AED 1" on a Visa. Our <a href="/cards/emirates-nbd-duo/">ENBD Duo</a> review said spend below the AED 5,000 monthly threshold earned <strong>0.5%</strong> in the bonus categories.',
    corrected:
      'ADCB\'s product page (read 22 October 2026) gives <strong>35% back as talabat credit</strong> on the first 10 talabat orders each month (up to AED 35 an order, AED 350 a month, with AED 2,500 of monthly retail spend), 1.25% on other spend and 0.35% in ten listed categories; the card is a <strong>Mastercard</strong>, and talabat pro is a free delivery membership, not a points currency. Emirates NBD\'s page gives the Duo <strong>1.5%</strong> in the bonus categories below the threshold, and 0.5% on all other spend; our card data was right and the review had the two rates swapped. Both reviews, the talabat card data and our no-annual-fee guide were corrected on 22 October 2026.',
  },
  {
    date: new Date("2026-10-19"),
    title: "ENBD LuLu 247 Titanium, Skywards lounge networks and Liv welcome bonus",
    cardsAffected: [
      "emirates-nbd-lulu-247-titanium",
      "emirates-nbd-skywards-signature",
      "emirates-nbd-skywards-infinite",
      "liv-cashback",
      "liv-cashback-plus",
    ],
    original:
      'we listed lounge access on the <a href="/cards/emirates-nbd-lulu-247-titanium/">LuLu 247 Titanium</a> with an AED 8,000 minimum salary and out-of-date earn rates; we gave the <a href="/cards/emirates-nbd-skywards-signature/">Skywards Signature</a> six DragonPass lounge visits a year and the <a href="/cards/emirates-nbd-skywards-infinite/">Skywards Infinite</a> DragonPass access; and we showed a 10,000 Skywards Miles welcome bonus on the <a href="/cards/liv-cashback/">Liv Cashback</a> cards.',
    corrected:
      'Emirates NBD\'s product pages (read 19 October 2026): the LuLu 247 Titanium\'s lounge access was discontinued from 1 May 2025, its minimum salary is AED 5,000 and it earns 3.5% at LuLu, 2% on fuel, 1% on utilities and 0.35% elsewhere; both Skywards cards use <strong>Visa Airport Companion</strong>, unlimited on the Signature. The Liv "10,000 Miles" figure was the monthly cap on converting to Skywards, not a welcome bonus, so the bonus is now shown as none. The reviews, card data and comparisons were corrected on 19–20 October 2026.',
  },
  {
    date: new Date("2026-10-01"),
    title: "FAB Elite and FAB World Elite earn rates",
    cardsAffected: ["fab-elite", "fab-world-elite"],
    original:
      'we said the <a href="/cards/fab-elite/">FAB Elite</a> earned <strong>1 FAB Reward per AED 1</strong> on everyday spend, and valued FAB Rewards at <strong>AED 0.02</strong> each, which put its luxury-spend return at 40% (AED 4,000 a month at the cap). We said the <a href="/cards/fab-world-elite/">FAB World Elite</a> earned <strong>10 FAB Rewards per AED 1</strong> on international spend and 1 on everything else. Neither base rate, nor the 10× international rate, had a primary source.',
    corrected:
      'FAB\'s Rewards terms and conditions (April 2025, version 4) give both cards <strong>5 FAB Rewards per AED 1</strong> on domestic and international spend, and 0.5 in excluded categories such as supermarkets, fuel and utilities. The World Elite has no international bonus. The same terms equate 334,000 FAB Rewards to AED 1,000 (the FAB Cashback card\'s monthly cap), so we now use an indicative <strong>AED 0.003</strong> each, and the FAB Elite\'s luxury return at the cap is about 6% (AED 600 a month). Both reviews, their card data and our premium-cards guide were corrected on 1 October 2026.',
  },
  {
    date: new Date("2026-06-11"),
    title: "ENBD Darna partner network",
    cardsAffected: [
      "emirates-nbd-darna-select-visa",
      "emirates-nbd-darna-visa-signature",
      "emirates-nbd-darna-visa-infinite",
    ],
    original:
      'our reviews of the <a href="/cards/emirates-nbd-darna-select-visa/">Darna Select</a>, <a href="/cards/emirates-nbd-darna-visa-signature/">Darna Signature</a> and <a href="/cards/emirates-nbd-darna-visa-infinite/">Darna Infinite</a> described the cards\' 10%/7.5%/6.25% partner earn as applying at <strong>Emaar</strong> destinations — Dubai Mall, Address hotels, Reel Cinemas — and recommended them to Dubai-based Emaar spenders.',
    corrected:
      'Darna is <strong>Aldar\'s</strong> loyalty programme. The partner earn applies at Aldar destinations — Yas Mall, Yas Island theme parks, Aldar hotels, spas and golf courses in Abu Dhabi — per the Emirates NBD product pages, verified 11 June 2026. All three reviews were rewritten the same day; the cards are now framed for Aldar-community residents and Yas Island regulars, which is who they actually serve. The Darna Infinite\'s fee break-even was also corrected from "roughly AED 15,000 a month" of partner spend to roughly AED 1,300 a month — the original figure misread an annual threshold as monthly.',
  },
  {
    date: new Date("2026-05-29"),
    title: "ADCB foreign-currency fee",
    cardsAffected: [
      "adcb-365-cashback",
      "adcb-essential-cashback",
      "adcb-lulu-platinum",
      "adcb-lulu-titanium-gold",
      "adcb-shukran",
      "adcb-talabat",
      "adcb-touchpoints-infinite",
      "adcb-touchpoints-platinum",
      "adcb-touchpoints-titanium-gold",
      "adcb-betaqti",
    ],
    original:
      'we listed the foreign-currency transaction fee on ten ADCB cards as <strong>0.525%</strong>, and the <a href="/cards/adcb-essential-cashback/">ADCB Essential Cashback review</a> promoted that figure as a reason to get the card.',
    corrected:
      'the published fee is <strong>2.99%</strong>, per the ADCB Schedule of Fees Ver.46 (February 2026). The 0.525% figure was ADCB\'s charge for cash deposits and withdrawals in foreign currency — a different line in the same fee schedule — picked up in error by our data pipeline. All ten card pages were corrected the same day, and the Essential Cashback review\'s argument was rebuilt around the true cost of overseas spend. The <a href="/cards/adcb-traveller/">ADCB Traveller</a>, which genuinely carries 0% FX, was unaffected.',
  },
];

/** Newest first. The order the log reads in. */
export const correctionsByDate = (): Correction[] =>
  [...corrections].sort((a, b) => b.date.getTime() - a.date.getTime());

/** The most recent correction's date, or null before there are any. */
export const lastCorrectionDate = (): Date | null =>
  correctionsByDate()[0]?.date ?? null;

/** Distinct card pages touched across the whole log. */
export const cardsCorrected = (): number =>
  new Set(corrections.flatMap((c) => c.cardsAffected)).size;
