// Pure feed definitions and parsing for the news desks' RSS tier.
//
// Split out of monitor.mjs so it can be tested: that file runs its
// fetches at module load, so importing it in a test would hit the
// network. Same reason readCardUrls lives in scripts/monitor/_routing.mjs
// — one source of truth, or the test is testing a copy.

// ── Tier 1: RSS (free) ────────────────────────────────────────────────
//
// Two kinds of feed live here and the difference is load-bearing.
//
//   tier: "aggregator"  Unread discovery here. The 27 September 2026
//                       amendment permits attributed secondary news facts
//                       only AFTER reading and editorial review.
//   tier: "primary"     The issuer's OWN newsroom. This is a primary
//                       source under the sourcing ladder, so a desk may
//                       cite it directly. It is also free, which is the
//                       whole point: the same release read through a
//                       Firecrawl press-room monitor costs ~60 credits a
//                       month and arrives as a diff rather than a dated,
//                       titled item.
//
// Until 22 September 2026 every feed here was an aggregator, which is why
// the desks could see a story and not be able to write it: the 17
// September flydubai lead came from Live From A Lounge, and the airline's
// own newsroom was not being read at all.
//
// Feeds confirmed by `discover.yml` (surface: feeds) on 22 September 2026.
// Add nothing here that the probe has not returned items for.
//
//   filter    apply the UAE-relevance regex to titles. ON for global
//             chains, whose feeds are mostly properties we never cover;
//             OFF for a carrier whose every release is UAE news by
//             construction.
//   latinOnly keep the English edition of a bilingual feed. flydubai's
//             Prezly feed carries each release twice, Arabic and English,
//             minutes apart — without this every flydubai story reaches
//             the digest twice. Checked against all ten items in the feed
//             on 22 September 2026; each was paired. An Arabic release
//             with no English twin would be dropped, which is the
//             accepted cost of not double-reporting every story.
export const RSS_FEEDS = [
  // Issuer newsrooms — primary, citable, free.
  { id: "flydubai", name: "flydubai Newsroom", url: "https://news.flydubai.com/feed",
    tier: "primary", filter: false, latinOnly: true },
  { id: "hilton-stories", name: "Hilton Stories", url: "https://stories.hilton.com/feed",
    tier: "primary", filter: true },
  { id: "hyatt-newsroom", name: "Hyatt Newsroom", url: "https://newsroom.hyatt.com/news-releases?pagetemplate=rss",
    tier: "primary", filter: true },

  // Competitor coverage — discovery only.
  { id: "hfp", name: "Head for Points", url: "https://www.headforpoints.com/feed/", tier: "aggregator", filter: true },
  { id: "omaat", name: "One Mile at a Time", url: "https://onemileatatime.com/feed/", tier: "aggregator", filter: true },
  { id: "lfal", name: "Live From A Lounge", url: "https://livefromalounge.com/feed/", tier: "aggregator", filter: true },
  { id: "tpg", name: "The Points Guy", url: "https://thepointsguy.com/feed/", tier: "aggregator", filter: true },
  // Reviewed November roster, including the OAG and Hospitality Net replacements.
  { id: "air-arabia-newsroom", name: "Air Arabia Newsroom", url: "https://press.airarabia.com/feed/en",
    tier: "primary", filter: false, baselineOnJoin: true },
  { id: "dubai-airports-newsroom", name: "Dubai Airports Newsroom", url: "https://media.dubaiairports.ae/feed/en",
    tier: "primary", filter: false, baselineOnJoin: true },
  { id: "lufthansa-group", name: "Lufthansa Group", url: "https://newsroom.lufthansagroup.com/feed/en",
    tier: "primary", filter: true, baselineOnJoin: true },
  { id: "cathay-pacific", name: "Cathay Pacific (bilingual)", url: "https://news.cathaypacific.com/feed",
    tier: "primary", filter: true, baselineOnJoin: true },
  { id: "klm", name: "KLM", url: "https://nieuws.klm.com/feed/en",
    tier: "primary", filter: true, baselineOnJoin: true },
  { id: "united-airlines", name: "United Airlines (UAE routes and partners only)", url: "https://united.mediaroom.com/news-releases?pagetemplate=rss",
    tier: "primary", filter: true, baselineOnJoin: true },
  { id: "schiphol-airport", name: "Schiphol Airport (UAE connections only)", url: "https://nieuws.schiphol.nl/tagfeed/en/tags/news",
    tier: "primary", filter: true, baselineOnJoin: true },
  { id: "aeroroutes", name: "AeroRoutes", url: "https://www.aeroroutes.com/eng?format=rss",
    tier: "aggregator", filter: true, baselineOnJoin: true },
  { id: "oag-aviation-analysis", name: "OAG Aviation Market Analysis", url: "https://www.oag.com/blog/rss.xml",
    tier: "aggregator", filter: true, baselineOnJoin: true },
  { id: "al-khaleej-tourism-and-aviation", name: "Al Khaleej Tourism and Aviation (Arabic)", url: "https://www.alkhaleej.ae/rssFeed/158/7",
    tier: "aggregator", filter: true, baselineOnJoin: true },
  { id: "future-travel-experience", name: "Future Travel Experience", url: "https://www.futuretravelexperience.com/feed/",
    tier: "aggregator", filter: true, baselineOnJoin: true },
  { id: "ihg-emeaa-newsroom", name: "IHG EMEAA Newsroom (legacy article links)", url: "https://www.ihgplc.com/en/rss/rss-news/emeaa?async=1&content-type=text%2Fxml&rss=emeaa",
    tier: "primary", filter: true, baselineOnJoin: true },
  { id: "dusit-hotels-and-resorts", name: "Dusit Hotels and Resorts", url: "https://www.dusit.com/feed/",
    tier: "primary", filter: true, baselineOnJoin: true },
  { id: "wyndham-hotels-and-resorts", name: "Wyndham Hotels and Resorts", url: "https://corporate.wyndhamhotels.com/feed/press-release/",
    tier: "primary", filter: true, baselineOnJoin: true },
  { id: "loyaltylobby", name: "LoyaltyLobby", url: "https://loyaltylobby.com/feed/",
    tier: "aggregator", filter: true, baselineOnJoin: true },
  { id: "frequent-flyer-bonuses", name: "Frequent Flyer Bonuses", url: "https://blog.frequentflyerbonuses.com/feed",
    tier: "aggregator", filter: true, baselineOnJoin: true },
  { id: "awardwallet", name: "AwardWallet", url: "https://awardwallet.com/blog/feed/",
    tier: "aggregator", filter: true, baselineOnJoin: true },
  { id: "mainly-miles", name: "Mainly Miles (Asia and Gulf connections)", url: "https://mainlymiles.com/feed/",
    tier: "aggregator", filter: true, baselineOnJoin: true },
  { id: "frequent-miler", name: "Frequent Miler (US)", url: "https://frequentmiler.com/feed/",
    tier: "aggregator", filter: true, baselineOnJoin: true },
  { id: "turning-left-for-less", name: "Turning Left for Less (UK)", url: "https://www.turningleftforless.com/feed/",
    tier: "aggregator", filter: true, baselineOnJoin: true },
  { id: "hospitality-net-middle-east-africa", name: "Hospitality Net - Middle East & Africa", url: "https://www.hospitalitynet.org/rss/news/mea.xml",
    tier: "aggregator", filter: true, baselineOnJoin: true },
  { id: "hospitality-net-hotel-openings", name: "Hospitality Net - Hotel Openings", url: "https://www.hospitalitynet.org/rss/announcements/openings.xml",
    tier: "aggregator", filter: true, baselineOnJoin: true },
  { id: "abu-dhabi-media-office-tourism", name: "Abu Dhabi Media Office - Tourism", url: "https://www.mediaoffice.abudhabi/en/tourism/rss/",
    tier: "primary", filter: true, baselineOnJoin: true },
  { id: "abu-dhabi-media-office-transport", name: "Abu Dhabi Media Office - Transport", url: "https://www.mediaoffice.abudhabi/en/transport/rss/",
    tier: "primary", filter: true, baselineOnJoin: true },
  { id: "abu-dhabi-media-office-arts-and-culture", name: "Abu Dhabi Media Office - Arts and Culture", url: "https://www.mediaoffice.abudhabi/en/arts-culture/rss/",
    tier: "primary", filter: true, baselineOnJoin: true },
  { id: "miral-yas-island-and-abu-dhabi-attractions", name: "Miral - Yas Island and Abu Dhabi attractions", url: "https://miral.ae/feed/",
    tier: "primary", filter: true, baselineOnJoin: true },
  { id: "dnata-travel-group-newsroom", name: "dnata Travel Group Newsroom (low frequency)", url: "https://dnatatravel.presspage.com/feed/en",
    tier: "primary", filter: true, baselineOnJoin: true },
  { id: "what-s-on-uae", name: "What's On UAE", url: "https://whatson.ae/feed/",
    tier: "aggregator", filter: true, baselineOnJoin: true },
  { id: "time-out-dubai", name: "Time Out Dubai", url: "https://www.timeoutdubai.com/feed",
    tier: "aggregator", filter: true, baselineOnJoin: true },
  { id: "emirates-24-7-business", name: "Emirates 24|7 - Business", url: "https://www.emirates247.com/rss/mobile/v2/business.rss",
    tier: "aggregator", filter: true, baselineOnJoin: true },
  { id: "fintech-news-middle-east", name: "Fintech News Middle East", url: "https://fintechnews.ae/feed/",
    tier: "aggregator", filter: true, baselineOnJoin: true },
  { id: "finance-middle-east-banking-and-insurance", name: "Finance Middle East - Banking and Insurance", url: "https://www.financemiddleeast.com/banking-and-insurance/feed/",
    tier: "aggregator", filter: true, baselineOnJoin: true },
  { id: "economy-middle-east-banking-and-finance", name: "Economy Middle East - Banking and Finance", url: "https://economymiddleeast.com/newscategories/banking-finance/feed/",
    tier: "aggregator", filter: true, baselineOnJoin: true },
  { id: "entrepreneur-middle-east", name: "Entrepreneur Middle East (payments leads only)", url: "https://mena.entrepreneur.com/feed",
    tier: "aggregator", filter: true, baselineOnJoin: true },
  { id: "ch-aviation", name: "ch-aviation (headline discovery; article access varies)", url: "https://www.ch-aviation.com/news/feed",
    tier: "aggregator", filter: true, baselineOnJoin: true },
  { id: "aerotime", name: "AeroTime", url: "https://www.aerotime.aero/feed",
    tier: "aggregator", filter: true, baselineOnJoin: true },
  { id: "simple-flying", name: "Simple Flying", url: "https://simpleflying.com/feed/",
    tier: "aggregator", filter: true, baselineOnJoin: true },
];

// Short publisher windows need more frequent polls, not deeper article fetches.
const fastIds = new Set(["aeroroutes", "loyaltylobby", "what-s-on-uae",
  "time-out-dubai", "fintech-news-middle-east", "simple-flying"]);
export const FAST_FEEDS = RSS_FEEDS.filter(feed => fastIds.has(feed.id));

// RSS and Atom share one structure-aware bounded scanner. Comments and
// markup-looking CDATA are never reparsed as actual feed elements.
import { scanMetadata } from "./_xml.mjs";
export { scanMetadata } from "./_xml.mjs";
export const parseFeed = (xml) => scanMetadata(xml).items;

// At least three ASCII letters. A transliterated Prezly slug still reads
// as Latin, so this tests the TITLE, which is the human-language field.
export const hasLatin = (s) => (s.match(/[A-Za-z]/g) || []).length >= 3;

// UAE-relevance filter for RSS titles (press pages pass everything —
// they are already first-party and low-volume).
export const RELEVANT = /\b(uae|dubai|abu dhabi|sharjah|dxb|auh|dwc|shj|emirates|skywards|etihad|flydubai|air arabia|qatar airways|avios|privilege club|alfursan|saudia|gcc|bonvoy|rotana|jumeirah|address hotels|staycation)\b/i;

// Programme name alone would flood the queue with global property openings
// and corporate results. Require an actionable loyalty-change/promo signal.
const HOTEL_PROGRAMME = /\b(hilton hono[u]?rs|world of hyatt|ihg(?: one rewards)?|accor(?: all)?|all accor|all - accor|all – accor)\b/i;
const PROGRAMME_ACTION = /\b(bonus|promotion|promo|buy points|purchase points|points sale|status match|status challenge|fast track|elite nights?|award (?:nights?|stays?|pricing|charts?|categor(?:y|ies))|redeem|redemption|devaluation|points expir(?:y|ation)|register|registration)\b|\b(?:double|triple)\b.{0,40}\b(?:points|miles|elite nights?)\b|\b(?:transfer|conversion|convert)\b.{0,40}\b(?:points|miles|avios|skywards)\b|\b(?:points|miles|avios|skywards)\b.{0,40}\b(?:transfer|conversion|convert)\b/i;
const SENSITIVE = /\b(?:syria(?:n)?|damascus|aleppo|latakia|accident|crash|emergenc(?:y|ies)|diversion|diverted|hijack\w*|terror\w*|violence|assault|safety incident|security incident|(?:staff|crew) misconduct)\b|سوري[اة]|دمشق|حلب|اللاذقية|حادث|تحطم|طوارئ|اختطاف|اعتداء|إرهاب/i;
const needsScope = /\b(?:disruptions?|suspend(?:s|ed|ing)?|suspension|closure|cancel(?:s|led|lation)?)\b/i;
const locality = /\b(?:UAE|United Arab Emirates|Dubai|Abu Dhabi|Sharjah|Ajman|Ras Al Khaimah|RAK|Fujairah|Umm Al Quwain|Al Ain|DXB|AUH|SHJ|DWC|Yas Island)\b|الإمارات|دبي|أبو ظبي|أبوظبي|الشارقة|عجمان|رأس الخيمة|الفجيرة|أم القيوين/i;

export function relevanceFor(feed, title, link = "") {
  let path = "";
  try { path = decodeURIComponent(new URL(link).pathname); } catch { /* malformed escapes: title still checked */ }
  if (SENSITIVE.test(title) || SENSITIVE.test(path) || needsScope.test(title) || /تعليق الرحلات|إلغاء الرحلات|إغلاق المطار/.test(title)) return { keep: false, reason: "Passed over: excluded location, incident/safety/security or disruption story; 1 October 2026 exclusion. Human review still required for all leads." };
  if (feed.latinOnly && !hasLatin(title)) return { keep: false, reason: "Non-Latin edition omitted by this feed's existing language rule." };
  if (feed.filter === false) return { keep: true, reason: "UAE transport newsroom; title relevance only, not editorial verification." };
  // The fallback searches the whole newspaper. A UAE location alone lets
  // defence-industry headlines through even though this is the tourism desk.
  if (feed.id === "al-khaleej-tourism-and-aviation" &&
      /الصناعات\s+الدفاعية|الصناعة\s+الدفاعية/.test(title.normalize("NFKD").replace(/[\u0640\u064B-\u065F]/gu, ""))) {
    return { keep: false, reason: "Passed over: defence industry, outside the travel and loyalty desk." };
  }
  if (RELEVANT.test(title) || locality.test(title)) return { keep: true, reason: "Matched existing UAE/regional/programme title terms; eligibility not established." };
  if (HOTEL_PROGRAMME.test(title) && PROGRAMME_ACTION.test(title)) return {
    keep: true, reason: "Global hotel-programme action candidate; UAE-resident/property eligibility and full terms are UNCONFIRMED.",
  };
  return { keep: false, reason: "No supported title-level relevance signal." };
}

// Currency governs the eventual desk; title routing is merely a suggestion.
export function suggestedDesk(title) {
  if (/\b(skywards|etihad guest|avios|privilege club|alfursan|emirates|etihad|flydubai|air arabia|qatar airways|saudia)\b/i.test(title)) return "airline-news-editor";
  if (/\b(hotel|hilton|hyatt|ihg|accor|bonvoy|marriott|rotana|jumeirah|staycation)\b/i.test(title)) return "hotel-news-editor";
  return "managing-editor";
}


// A "soft 404": HTTP 200 with an error page for a body. airarabia.com and
// saudia.com both answer a dead path this way, and discover-feeds.mjs
// reported both as reachable on 22 September 2026 because it trusted the
// status code. Those two candidates were then verified by hand on the
// 23rd and found to be 404 pages, which would have become monitor URLs
// diffing an error page forever.
//
// Two signals, either sufficient: the server redirected to a not-found
// route, or the document titles itself as one.
export function isSoft404(finalUrl, html) {
  if (/\/(404|not-?found)(\/|$|\?)/i.test(finalUrl ?? "")) return true;
  const title = (html?.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] ?? "";
  return /^\s*(404\b|page not found|not found)\b/i.test(title.trim());
}
