import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { parse } from "yaml";
import { getActiveCards } from "../../src/lib/cardsData.ts";
import { editorialJourneys } from "../../src/lib/editorialJourneys.ts";
import { groupGuides } from "../../src/lib/guideTopics.ts";
import { programmeHref } from "../../src/lib/programmes.ts";
import { selectProgrammeHub } from "../../src/lib/programmeHub.ts";
import { resolveReaderJourney, type ReaderCatalogue } from "../../src/lib/readerJourneys.ts";

function entries(section: string) {
  const folder = new URL(`../../src/content/${section}/`, import.meta.url);
  return readdirSync(folder).filter(file => /\.mdx?$/.test(file)).map(file => {
    const source = readFileSync(new URL(file, folder), "utf8");
    const [, frontmatter, body] = source.split(/^---\s*$/m);
    const data = parse(frontmatter);
    return {
      id: file.replace(/\.mdx?$/, ""), body,
      data: { ...data, publishedAt: new Date(data.publishedAt), updatedAt: new Date(data.updatedAt),
        staleAfter: data.staleAfter ? new Date(data.staleAfter) : undefined,
        relatedPrograms: (data.relatedPrograms ?? []).map((id: string) => ({ id })) },
    };
  });
}

const news = entries("news");
const guides = entries("guides");
const catalogue: ReaderCatalogue = {
  programmes: entries("programs").map(({ id, data }) => ({ id, name: data.name, href: programmeHref(id) })),
  banks: entries("banks").map(({ id, data }) => ({ id, name: data.name })),
  cards: getActiveCards().map(card => ({ id: card.slug, name: card.name, bank: card.bank })),
  guides: guides.map(({ id, data }) => ({
    id, title: data.title, updatedAt: data.updatedAt, cards: data.relatedCards ?? [],
    programmes: data.relatedPrograms.map(({ id }: { id: string }) => id),
  })),
};
const grouped = groupGuides(guides.filter(guide => guide.id !== "expat-starter"));

test("December guides retain their contextual route and all curated journeys reach existing targets", () => {
  for (const { id, data, body } of guides) {
    if (!(data.publishedAt >= new Date("2026-12-01") && data.publishedAt < new Date("2026-12-14"))) continue;
    if (body.includes("](/") || data.relatedPrograms.length || data.relatedBanks?.length || data.relatedCards?.length) continue;
    const { actions, relatedGuides } = resolveReaderJourney({ section: "guides", id }, catalogue);
    assert.ok(actions.length + relatedGuides.length > 0, id);
  }
  for (const section of ["news", "guides"] as const) {
    const entries = section === "news" ? news : guides;
    for (const [id, route] of Object.entries(editorialJourneys[section])) {
      assert.ok(entries.some(entry => entry.id === id), id);
      const { actions, relatedGuides } = resolveReaderJourney({ section, id }, catalogue);
      const paths = actions.map(action => action.href);
      assert.deepEqual(relatedGuides.map(guide => guide.id), route.guides ?? [], id);
      if (route.bank) assert.ok(paths.includes(`/banks/${route.bank}/`), id);
      for (const p of route.programmes ?? []) assert.ok(paths.includes(programmeHref(p)), id);
      if (route.action) assert.ok(paths.includes(route.action.href), id);
      assert.equal(new Set(paths).size, paths.length, id);
      assert.ok(!paths.includes(`/${section}/${id}/`), id);
    }
  }
});

test("news explainers are story-specific, regardless of shared bank, card or programme", () => {
  for (const { id, data } of news) {
    const { actions, relatedGuides } = resolveReaderJourney({
      section: "news", id, category: data.category, cards: data.relatedCards, banks: data.relatedBanks,
      programmes: data.relatedPrograms.map(({ id }: { id: string }) => id),
    }, catalogue);
    const route = editorialJourneys.news[id];
    assert.deepEqual(relatedGuides.map(g => g.id), route?.guides ?? [], id);
    assert.ok(!actions.some(a => a.href.startsWith("/guides/")), id);
    if (route || data.relatedPrograms.length || data.relatedCards?.length || data.relatedBanks?.length || data.category === "salary-transfer") {
      assert.ok(actions.length + relatedGuides.length > 0, id);
    } else {
      assert.deepEqual(actions, [], id);
    }
  }
});

test("no invented next step for unrelated announcements; explicit matches survive", () => {
  const journey = (id: string) => resolveReaderJourney({ section: "news", id }, catalogue);
  for (const id of [
    "flydubai-dubai-weddings", "dubaipoints-newsroom-launch", "etihad-gothenburg-chauffeur-ticket-eligibility",
    "arabian-days-tickets", "festival-city-brunch-refunds", "gha-discovery-dollar-purchase",
    "anantara-palm-year-end-sale-resident-rate-december-2026",
  ]) {
    assert.deepEqual(journey(id), { actions: [], relatedGuides: [] }, id);
  }
  assert.deepEqual(journey("flydubai-december-europe-returns").relatedGuides.map(g => g.id), ["emirates-flydubai-codeshare-extra-baggage"]);
  assert.deepEqual(journey("enbd-visa-winter-cashback").relatedGuides.map(g => g.id), ["paying-abroad-local-currency-versus-aed-card-check"]);
  assert.deepEqual(journey("adib-marriott-bonvoy-cards-launch-uae").relatedGuides.map(g => g.id), ["best-uae-cards-hotel-points-2026", "uae-card-welcome-bonus-posting-date"]);
});

test("December guides have specific homes", () => {
  const topic = (id: string) => grouped.find(group => group.guides.some(guide => guide.id === id))?.id;
  assert.equal(topic("saadiyat-museums-pass-bundle-versus-single-ticket"), "days-out");
  assert.equal(topic("dubai-shopping-festival-2026"), "days-out");
  assert.equal(topic("enbd-visa-split-payment-protection"), "credit-cards");
  assert.equal(topic("skywards-miles-dubai-duty-free"), "points-and-miles");
  assert.equal(topic("emirates-inflight-wifi"), "travel-and-days-out");
  assert.equal(topic("emirates-nbd-credit-card-paid-before-auto-debit"), "credit-cards");
  assert.equal(topic("gha-discovery-titanium-breakfast-second-room-dubai"), "points-and-miles");
  assert.equal(topic("etihad-city-check-in-abu-dhabi-versus-airport"), "travel-and-days-out");
  for (const { id, data } of guides) {
    if (data.publishedAt >= new Date("2026-12-01") && data.publishedAt < new Date("2026-12-14")) {
      assert.ok(topic(id) && topic(id) !== "more-guides", id);
    }
  }
});

const hub = (id: string, at = "2026-12-13T12:00:00Z") =>
  selectProgrammeHub(id, { news, guides, deals: [] }, new Date(at));

test("programme hubs surface the original dated coverage and relevant guides, not name matches", () => {
  const original = JSON.stringify({ news, guides });
  for (const [id, expected] of Object.entries({
    "etihad-guest": "etihad-december-promo-seats",
    "world-of-hyatt": "etihad-hyatt-mile-transfer",
    "accor-all": "accor-qatar-airways-linking-bonus-qualifying-stay-december-2026",
    "qatar-privilege-club": "qatar-first-flight-avios",
    "hilton-honors": "canopy-dubai-the-greens",
    "marriott-bonvoy": "marriott-skywards-your-world-rewards-register-before-paid-stay-december-2026",
    "ihg-one-rewards": "ihg-voco-dubai-triple-base-points-december-2026",
    skywards: "emirates-skywards-buy-miles-bonus-december-2026",
  })) assert.equal(hub(id).news[0]?.id, expected, id);
  assert.ok(hub("marriott-bonvoy").guides.some(g => g.id === "uae-marriott-card-free-night-award-expiry-rebooking"));
  assert.ok(!hub("air-arabia-airrewards").news.some(n => n.id === "rakbank-air-arabia-web-fare-discount-december-2026"));
  assert.ok(!hub("skywards").news.some(n => n.id === "skywards-miles-mall-online-shopping-bonus-ends-6-december-2026"));
  assert.equal(JSON.stringify({ news, guides }), original);
});

test("programme teasers can stop early but cannot override publication or stale dates", () => {
  const id = "etihad-december-promo-seats";
  const etihad = (at: string) => hub("etihad-guest", at).news.some(n => n.id === id);
  assert.equal(etihad("2026-12-12T23:59:59Z"), false);
  assert.equal(etihad("2026-12-31T23:59:59+04:00"), true);
  assert.equal(etihad("2027-01-01T00:00:00+04:00"), false);
  const sharjah = (at: string) => hub("qatar-privilege-club", at).news.some(n => n.id === "qatar-avios-sharjah-privilege-deals-december-2026");
  assert.equal(sharjah("2026-12-14T23:59:59+04:00"), true);
  assert.equal(sharjah("2026-12-15T00:00:00+04:00"), false);
  const accor = (at: string) => hub("accor-all", at).news.some(n => n.id.startsWith("accor-qatar-airways-linking-"));
  assert.equal(accor("2026-12-15T02:59:59+04:00"), true);
  assert.equal(accor("2026-12-15T03:00:00+04:00"), false);
  const expired = { id, data: { publishedAt: new Date("2026-12-13"), staleAfter: new Date("2026-12-14"), relatedPrograms: [] } };
  assert.equal(selectProgrammeHub("etihad-guest", { news: [expired], guides: [], deals: [] }, new Date("2026-12-15")).news.length, 0);
  assert.deepEqual(resolveReaderJourney({ section: "news", id }, catalogue).actions.map(a => a.href),
    ["/calculator/cash-or-miles/", "/airlines/etihad-guest/"]);
  assert.deepEqual(resolveReaderJourney({ section: "guides", id }, catalogue), { actions: [], relatedGuides: [] });
});
