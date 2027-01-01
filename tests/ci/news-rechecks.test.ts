import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { newsRechecks, newsRecheckFor } from "../../src/data/newsRechecks.ts";

test("review findings attach only to the exact dated edition, not to subsequent updates", () => {
  const entries = Object.entries(newsRechecks);
  // Two 13 December records left with the withdrawn Guggenheim and Liwa stories.
  // Salzburg was rechecked against the revised 24 December edition.
  // LEGOLAND and Marriott now carry 26 December reviews, superseding two earlier notices.
  assert.equal(entries.filter(([, r]) => !r.checkedAt).length, 48);
  // Marriott's follow-up supersedes its 26 December notice.
  assert.equal(entries.filter(([, r]) => r.checkedAt?.startsWith("2026-12-26T")).length, 15);
  assert.equal(entries.filter(([, r]) => r.checkedAt?.startsWith("2026-12-30T")).length, 9);
  assert.equal(entries.filter(([, r]) => r.checkedAt?.startsWith("2026-12-14T")).length, 4);
  assert.equal(entries.filter(([, r]) => r.checkedAt?.startsWith("2026-12-21T")).length, 13);
  assert.equal(entries.filter(([,r]) => r.checkedAt?.startsWith("2027-01-01T")).length, 33);
  assert.equal(entries.length, 122);
  for (const [slug, finding] of entries) {
    const checked = Date.parse(finding.checkedAt ?? "2026-12-13T00:00:00+04:00");
    const raw = readFileSync(new URL("../../src/content/news/" + slug + ".mdx", import.meta.url), "utf8");
    const date = raw.match(/^staleAfter: ["']?(\d{4}-\d\d-\d\d)/m)?.[1];
    if (slug === "flydubai-december-europe-returns") {
      assert.equal(finding.deadline, "2026-12-24");
      assert.match(finding.note, /now agree/);
      assert.equal(date, "2026-12-24");
      assert.match(raw, /^publishedAt: 2026-11-11$/m);
      assert.match(raw, /^updatedAt: 2026-12-17$/m);
      assert.equal(newsRecheckFor(slug, {
        publishedAt: new Date("2026-11-11"), updatedAt: new Date("2026-12-17"),
        staleAfter: new Date("2026-12-10"),
      }, checked), undefined);
      assert.equal(newsRecheckFor(slug, {
        publishedAt: new Date("2026-11-11"), updatedAt: new Date("2026-12-17"),
        staleAfter: new Date(date),
      }, checked)?.note, finding.note);
    } else if (slug === "flydubai-five-december-routes-check-return-flight") {
      assert.equal(finding.deadline, "2026-12-17");
      assert.equal(date, "2027-01-08");
      assert.match(raw, /^publishedAt: 2026-11-21$/m);
      assert.equal(newsRecheckFor(slug, {
        publishedAt: new Date("2026-11-21"), staleAfter: new Date(date),
      }, Date.parse("2027-01-10")), undefined);
    } else {
      assert.equal(finding.deadline, date, slug);
    }
    const story = { publishedAt: new Date("2026-01-01"), staleAfter: new Date(finding.deadline) };
    assert.equal(newsRecheckFor(slug, story, checked)?.note, finding.note, slug);
    const reviewDay = Number(finding.checkedAt?.slice(8, 10) ?? "13");
    const month = finding.checkedAt?.startsWith("2027-01-") ? "January 2027" : "December 2026";
    assert.equal(newsRecheckFor(slug, story, checked)?.checked, reviewDay + " " + month, slug);
    assert.ok(finding.note.length > 0 && finding.note.length <= 155, slug);
    assert.equal(newsRecheckFor(slug, story, checked - 1), undefined);
    assert.equal(newsRecheckFor(slug, { ...story, updatedAt: story.staleAfter }, checked), undefined);
    assert.equal(newsRecheckFor(slug, { ...story, staleAfter: new Date("2026-09-01") }, checked), undefined);
    assert.equal(newsRecheckFor("new-" + slug, story, checked), undefined);
  }
});

test("date checks and unconfirmed wording are not treated as live or automatically expired", () => {
  const rows = Object.values(newsRechecks);
  const december21 = rows.filter(r => r.checkedAt?.startsWith("2026-12-21T"));
  assert.equal(rows.filter(r => r.kind === "ended" && (!r.checkedAt || r.checkedAt.startsWith("2026-12-14T"))).length, 34);
  assert.equal(december21.filter(r => r.kind === "ended").length, 5);
  const booking = newsRechecks["all-accor-double-points-uae-hotels-book-by-13-december"];
  assert.equal(booking.kind, "bookingClosed");
  assert.match(booking.note, /31 March 2027/);
  assert.equal(newsRecheckFor("all-accor-double-points-uae-hotels-book-by-13-december", {
    publishedAt: new Date("2026-12-01"), staleAfter: new Date("2026-12-13"),
  }, Date.parse("2026-12-14T01:00:00+04:00")), undefined, "CET booking still open");
  assert.equal(rows.filter(r => r.kind === "unconfirmed" && !r.checkedAt?.startsWith("2027-01-01T")).length, 2);
  assert.equal(rows.filter(r => r.kind === "unconfirmed" && r.checkedAt?.startsWith("2027-01-01T")).length, 7);
  assert.equal(newsRechecks["aeroplan-points-expiry-resumes-november-2026"].kind, "correction");
  assert.equal(newsRechecks["dubai-shopping-festival-bay-free-concert-registration"].kind, "dates");
});

test("21 December notices distinguish the booking, loyalty and flight windows", () => {
  const accor = newsRechecks["accor-qatar-airways-linking-bonus-qualifying-stay-december-2026"];
  assert.equal(accor.kind, "dates");
  assert.match(accor.note, /1 February 2027/);
  assert.equal(newsRechecks["ihg-cyber-sale-middle-east-deposit-2026"].kind, "bookingClosed");
  assert.equal(newsRechecks["qatar-privilege-club-lower-qpoints-thresholds-18-december"].kind, "dates");
  assert.equal(newsRechecks["adib-temporary-covered-card-limit-increase-ends-20-december"].kind, "dates");
  assert.match(newsRechecks["flydubai-five-december-routes-check-return-flight"].note, /25 December.*29 December/);
  assert.match(newsRechecks["air-arabia-sharjah-frankfurt-duesseldorf-rail-december-2026"].note, /both routes have launched/);
  assert.match(newsRechecks["etihad-abu-dhabi-gothenburg-year-round-december-2026"].note, /launched.*17 December/);
});

test("30 December: distinguish deadlines from unresolved entry and rollout terms", () => {
  const rows = Object.entries(newsRechecks).filter(([, r]) => r.checkedAt?.startsWith("2026-12-30T"));
  const ids = (kind: string) => rows.filter(([, r]) => r.kind === kind).map(([id]) => id).sort();
  assert.deepEqual(ids("ended"), ["emirates-christmas-festive-menu-check-your-flight-2026"]);
  const taj = "taj-dubai-december-breakfast-offer-2026";
  assert.equal(newsRechecks[taj].kind, "dates");
  assert.match(readFileSync("src/content/news/" + taj + ".mdx", "utf8"), /31 March 2027.*29 December 2026.*could not verify an extension/);
  assert.deepEqual(ids("unconfirmed"), ["adib-visa-debit-draw-conflicting-dates", "marriott-bonvoy-upgrade-list-app-beta-not-yet-uae"]);
  assert.deepEqual(ids("bookingClosed"), ["accor-ennismore-uae-first-stay-points-december-2026"]);
  assert.match(newsRechecks[ids("bookingClosed")[0]].note, /27 December 2026.*28 February 2027/);
  assert.match(newsRechecks["uae-salary-switch-scorecard"].note, /first qualifying salary.*31 December/);
  const marina = readFileSync("src/content/news/marina-festive-market-pass.mdx", "utf8");
  assert.doesNotMatch(marina, /intercontinental\.com\/en\/hotel\/marina-festive-market/);
  assert.match(marina, /no longer available/);
});

test("26 December: a closed package does not confirm eligibility or a UAE rollout", () => {
  const reviews = Object.values(newsRechecks).filter(r => r.checkedAt?.startsWith("2026-12-26T"));
  assert.equal(reviews.filter(r => r.kind === "ended").length, 5);
  const lego = newsRechecks["legoland-dubai-hotel-uae-national-day-theme-park-tickets-2026"];
  assert.equal(lego.kind, "ended");
  assert.match(lego.note, /eligibility remains unconfirmed/);
  assert.equal(newsRechecks["marriott-bonvoy-upgrade-list-app-beta-not-yet-uae"].kind, "unconfirmed");
  assert.match(newsRechecks["adib-smiles-spending-bonus"].note, /application from 25 to 31 December.*January is a spending window/);
  assert.match(newsRechecks["western-sydney-mashreq-avios"].note, /15 December 2027.*award seats/);
});

test("new hotel terms do not revive older packages or unsupported claims", () => {
  const article = (slug: string) => readFileSync(new URL("../../src/content/news/" + slug + ".mdx", import.meta.url), "utf8");
  for (const [slug, later] of [
    ["address-winter-uae-one-night-book-by-23-december", /31 March 2027.*until 1 April 2027/],
    ["rove-at-the-park-dubai-one-park-ticket-stay-december-2026", /before 23 January 2027/],
  ] as const) {
    assert.equal(newsRechecks[slug].kind, "dates");
    assert.match(article(slug), /Archive update, 26 December 2026/);
    assert.match(article(slug), later);
    assert.match(article(slug), /^staleAfter: 2026-12-23$/m);
  }
  assert.equal(newsRechecks["gha-discovery-dollar-purchase"].kind, "correction");
  assert.doesNotMatch(article("gha-discovery-dollar-purchase"), /Wholesale rates are out/);
  const palm = article("anantara-palm-year-end-sale-resident-rate-december-2026");
  assert.doesNotMatch(palm, /end-of-year-special/);
  assert.match(palm, /On 21 December, Anantara’s December sale page/);
});
