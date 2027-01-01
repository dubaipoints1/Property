import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { newsBriefs, newsPicks } from "../../src/data/newsEdition";
import { inEdition, inNewsDesks, retiredNews } from "../../src/data/retiredNews";
import { frontEdition } from "../../src/lib/homeFront";
import {
  canLead, currentReporting, newsListingNotice, orderNews, partitionNewsEdition,
} from "../../src/lib/homeNews";

const today = new Date("2026-12-20T10:00:00+04:00");
const day = 86_400_000;
const report = (id: string, age = 0, fields = {}) => ({
  id, data: { category: "news", publishedAt: new Date(+today - age * day), ...fields },
});
const ids = (items: { id: string }[]) => items.map(entry => entry.id);

test("the current desk card is an ordered set of real published paths", () => {
  const selected = [...newsPicks, ...newsBriefs];
  assert.equal(new Set(selected).size, selected.length);
  for (const id of selected) {
    assert.ok(["mdx", "md"].some(ext => existsSync(`src/content/news/${id}.${ext}`)), id);
  }
});

test("the lead and supporting rows reflect editorial relevance, not filenames, photos or a desk alone", () => {
  const background = [
    report("test-exhibition"),
    report("test-festive-market", 0, { beat: "airline" }),
    report("festival-city-brunch-refunds", 0, { beat: "hotel" }),
    report("marina-festive-market-pass", 1, { beat: "hotel" }),
    report("test-venue", 2),
    report("yas-island-disney-concert-tickets-abu-dhabi-december-2026", 2),
    report("a-new-event", 0, { beat: "hotel", title: "Miles, points and cards" }),
  ];
  const picks = [report(newsPicks[1], 1), report(newsPicks[0], 3)];
  const inputs = [...background, ...picks, ...picks];
  const edition = partitionNewsEdition(inputs, today);
  assert.deepEqual(ids(edition.current), newsPicks.slice(0, 2));
  assert.deepEqual(ids([...edition.earlier, ...edition.archive]), ids(orderNews(background)));
  assert.equal(edition.total, background.length + picks.length);
  assert.deepEqual(edition, partitionNewsEdition([...inputs].reverse(), today));
  const home = frontEdition(inputs, [], today, id => id === newsPicks[0] ? undefined : { slug: id });
  assert.equal(home.featured?.id, newsPicks[1]);
  assert.equal(home.secondary?.id, newsPicks[0]);
  assert.deepEqual(home.extra, []);
});

test("a brief cannot lead; recent banking and loyalty stories do not depend on a hand-picked slug", () => {
  const brief = report(newsBriefs[0]);
  const older = report(newsPicks[0], 8);
  const news = [brief, older, report("programme", 1, { category: "programme-change" }),
    report("bank", 2, { beat: "banking" }), report("earn", 3, { relatedPrograms: [{ id: "skywards" }] })];
  assert.deepEqual(ids(currentReporting(news, today)), ["programme", "bank", "earn", older.id, brief.id]);
  assert.equal(canLead(older, today), false);
  assert.equal(canLead(brief, today), false);
  assert.equal(frontEdition([brief, older], [], today, id => ({ slug: id })).featured, undefined);
});

test("future, review-due, undated promotions and old rechecks cannot fill vacant current slots", () => {
  const stale = report("terms", 3, { beat: "banking", staleAfter: today, updatedAt: today });
  const unscheduled = report("offer", 1, { beat: "banking", category: "deal-update" });
  const old = report("old", 15, { beat: "banking", updatedAt: today });
  const future = report("future", -1, { beat: "banking" });
  const edition = partitionNewsEdition([stale, unscheduled, old, future], today);
  assert.deepEqual(edition.current, []);
  assert.deepEqual(ids(edition.earlier), ["offer", "terms", "old"]);
  assert.equal(edition.total, 3);
  assert.throws(() => currentReporting([], new Date(NaN)), /Invalid edition date/);
});

test("a booking stop can shorten but never extend promotion, and only an explicit finding says ended", () => {
  const stop = new Date("2026-12-15T03:00:00+04:00");
  const reportWithStop = report("accor-qatar-airways-linking-bonus-qualifying-stay-december-2026", 8,
    { relatedPrograms: [{ id: "accor-all" }], staleAfter: today });
  assert.deepEqual(currentReporting([reportWithStop], new Date(+stop - 1)), [reportWithStop]);
  assert.deepEqual(currentReporting([reportWithStop], stop), []);
  const staleAfter = new Date("2026-12-13");
  assert.equal(newsListingNotice(report("unknown", 10, { staleAfter }), +today)?.label, "Check dates");
  assert.equal(newsListingNotice(report("arabian-days-tickets", 10, { staleAfter }), +today)?.label, "Ended");
});

test("date-only stops cover the final Dubai day, without extending explicit deadlines", () => {
  for (const [id, published, finalDay, stop] of [
    ["anantara-palm-year-end-sale-resident-rate-december-2026", "2026-12-17", "2026-12-21", "2026-12-22T00:00:00+04:00"],
    ["emirates-skywards-buy-miles-bonus-december-2026", "2026-12-09", "2026-12-22", "2026-12-23T00:00:00+04:00"],
  ]) {
    const post = report(id, 0, { publishedAt: new Date(published), staleAfter: new Date(finalDay),
      category: "deal-update", relatedPrograms: [{ id: "programme" }] });
    const midnight = new Date(stop);
    const finalMoment = new Date(+midnight - 1);
    assert.deepEqual(partitionNewsEdition([post], finalMoment).current, [post]);
    assert.equal(newsListingNotice(post, +finalMoment), undefined);
    assert.deepEqual(partitionNewsEdition([post], midnight).earlier, [post]);
    assert.equal(newsListingNotice(post, +midnight)?.label, "Check dates");
    assert.equal(frontEdition([post], [], midnight).featured, undefined);
  }
  const explicit = report("timed", 2, { beat: "banking", staleAfter: today });
  assert.deepEqual(currentReporting([explicit], new Date(+today - 1)), [explicit]);
  assert.deepEqual(currentReporting([explicit], today), []);
  const invalid = report("unknown", 2, { beat: "banking", staleAfter: new Date(NaN) });
  assert.deepEqual(currentReporting([invalid], today), []);
});

test("a quiet desk shows briefs or a chronological archive without manufacturing a lead", () => {
  const brief = report(newsBriefs[0]);
  const reports = Array.from({ length: 5 }, (_, i) => report("old-" + i, 15 + i, { beat: "banking" }));
  const briefsOnly = partitionNewsEdition([brief, ...reports], today);
  assert.equal(briefsOnly.featured, undefined);
  assert.deepEqual(briefsOnly.latest, []);
  assert.deepEqual(briefsOnly.more, [brief]);
  assert.deepEqual([...briefsOnly.earlier, ...briefsOnly.archive], reports);
  const archiveOnly = partitionNewsEdition([...reports].reverse(), today);
  assert.equal(archiveOnly.featured, undefined);
  assert.deepEqual(archiveOnly.latest, []);
  assert.deepEqual(archiveOnly.more, []);
  assert.deepEqual(archiveOnly.earlier, reports.slice(0, 3));
  assert.deepEqual(archiveOnly.archive, reports.slice(3));
});

test("a seasonal guide cannot displace a more recent illustrated guide", () => {
  const guides = ["dubai-shopping-festival-2026", "uae-airport-lounges-card-access-2026"].map((id, i) => ({
    id, data: { publishedAt: new Date(+today - 20 * day), updatedAt: new Date(+today - (10 - i) * day) },
  }));
  assert.equal(frontEdition([], guides, today, () => undefined, () => true).guideLead?.id, guides[1].id);
});

test("each retired one-off exists but cannot enter a desk or current recommendations", () => {
  assert.equal(retiredNews.size, 57);
  const review = new Date("2026-12-30T21:39:00+04:00");
  const earlier = new Date("2026-12-26T11:00:00+04:00");
  assert.equal([...retiredNews].filter(id => !inEdition({id}, earlier)).length, 46);
  for (const id of ["emirates-christmas-festive-menu-check-your-flight-2026", "taj-dubai-december-breakfast-offer-2026"]) {
    assert.equal(inEdition({id}, earlier), true);
    assert.equal(inEdition({id}, review), false);
  }
  const expired = [...retiredNews].map(id => {
    assert.ok(existsSync(`src/content/news/${id}.mdx`), id);
    return report(id, 0, {beat: "banking"});
  });
  const previous = expired.filter(p => !inEdition(p, review));
  assert.equal(previous.length, 48);
  assert.equal(partitionNewsEdition(previous, review).total, 0);
  assert.deepEqual(currentReporting(previous, review), []);
  const january = new Date("2027-01-01T17:08:43+04:00");
  assert.equal(expired.filter(p => inEdition(p, new Date(+january - 1))).length, 9);
  assert.equal(partitionNewsEdition(expired, january).total, 0);
  assert.deepEqual(currentReporting(expired, january), []);
  assert.ok(inNewsDesks({id: "qatar-first-flight-avios"}));
  assert.ok(inNewsDesks(report("citi-uae-premier-rewards-airport-dining-january-2027")));
});
