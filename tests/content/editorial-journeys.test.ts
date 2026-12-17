import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { parse } from "yaml";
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
  cards: [],
  guides: guides.map(({ id, data }) => ({
    id, title: data.title, updatedAt: data.updatedAt, cards: [], programmes: [],
  })),
};
const grouped = groupGuides(guides.filter(guide => guide.id !== "expat-starter"));

test("the December audit cohort has a contextual route without unrelated fallbacks", () => {
  for (const section of ["news", "guides"] as const) {
    const entries = section === "news" ? news : guides;
    for (const { id, data, body } of entries) {
      if (!(data.publishedAt >= new Date("2026-12-01") && data.publishedAt < new Date("2026-12-14"))) continue;
      if (body.includes("](/") || data.relatedPrograms.length || data.relatedBanks?.length || data.relatedCards?.length) continue;
      const { actions, relatedGuides } = resolveReaderJourney({ section, id }, catalogue);
      assert.ok(actions.length + relatedGuides.length > 0, id);
    }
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

test("events lead to a real days-out topic and December guides have specific homes", () => {
  const topic = (id: string) => grouped.find(group => group.guides.some(guide => guide.id === id))?.id;
  const event = resolveReaderJourney({ section: "news", id: "arabian-days-tickets" }, catalogue);
  assert.equal(event.actions[0].href, `/guides/#${topic("saadiyat-museums-pass-bundle-versus-single-ticket")}`);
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
  assert.equal(etihad("2026-12-24T23:59:59+04:00"), true);
  assert.equal(etihad("2026-12-25T00:00:00+04:00"), false);
  const accor = (at: string) => hub("accor-all", at).news.some(n => n.id.startsWith("accor-qatar-airways-linking-"));
  assert.equal(accor("2026-12-15T02:59:59+04:00"), true);
  assert.equal(accor("2026-12-15T03:00:00+04:00"), false);
  const expired = { id, data: { publishedAt: new Date("2026-12-13"), staleAfter: new Date("2026-12-14"), relatedPrograms: [] } };
  assert.equal(selectProgrammeHub("etihad-guest", { news: [expired], guides: [], deals: [] }, new Date("2026-12-15")).news.length, 0);
  assert.deepEqual(resolveReaderJourney({ section: "news", id }, catalogue).actions.map(a => a.href),
    ["/calculator/cash-or-miles/", "/airlines/etihad-guest/"]);
  assert.deepEqual(resolveReaderJourney({ section: "guides", id }, catalogue), { actions: [], relatedGuides: [] });
});
