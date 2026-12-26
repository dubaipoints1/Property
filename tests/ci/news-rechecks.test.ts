import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { newsRechecks, newsRecheckFor } from "../../src/data/newsRechecks.ts";

test("review findings attach only to the exact dated edition, not to subsequent updates", () => {
  const entries = Object.entries(newsRechecks);
  // Two 13 December records left with the withdrawn Guggenheim and Liwa stories.
  // Salzburg was rechecked against the revised 24 December edition.
  assert.equal(entries.filter(([, r]) => !r.checkedAt).length, 50);
  assert.equal(entries.filter(([, r]) => r.checkedAt?.startsWith("2026-12-26T")).length, 1);
  assert.equal(entries.filter(([, r]) => r.checkedAt?.startsWith("2026-12-14T")).length, 4);
  assert.equal(entries.filter(([, r]) => r.checkedAt?.startsWith("2026-12-21T")).length, 13);
  assert.equal(entries.length, 68);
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
    } else {
      assert.equal(finding.deadline, date, slug);
    }
    const story = { publishedAt: new Date("2026-01-01"), staleAfter: new Date(finding.deadline) };
    assert.equal(newsRecheckFor(slug, story, checked)?.note, finding.note, slug);
    const reviewDay = finding.checkedAt?.slice(8, 10) ?? "13";
    assert.equal(newsRecheckFor(slug, story, checked)?.checked, reviewDay + " December 2026", slug);
    assert.ok(finding.note.length > 0 && finding.note.length <= 155, slug);
    assert.equal(newsRecheckFor(slug, story, checked - 1), undefined);
    assert.equal(newsRecheckFor(slug, { ...story, updatedAt: story.staleAfter }, checked), undefined);
    assert.equal(newsRecheckFor(slug, { ...story, staleAfter: new Date("2026-09-01") }, checked), undefined);
    assert.equal(newsRecheckFor("new-" + slug, story, checked), undefined);
  }
});

test("date checks and unconfirmed wording are not treated as live or automatically expired", () => {
  const rows = Object.values(newsRechecks);
  const latest = rows.filter(r => r.checkedAt?.startsWith("2026-12-21T"));
  assert.equal(rows.filter(r => r.kind === "ended" && !latest.includes(r)).length, 34);
  assert.equal(latest.filter(r => r.kind === "ended").length, 5);
  const booking = newsRechecks["all-accor-double-points-uae-hotels-book-by-13-december"];
  assert.equal(booking.kind, "bookingClosed");
  assert.match(booking.note, /31 March 2027/);
  assert.equal(newsRecheckFor("all-accor-double-points-uae-hotels-book-by-13-december", {
    publishedAt: new Date("2026-12-01"), staleAfter: new Date("2026-12-13"),
  }, Date.parse("2026-12-14T01:00:00+04:00")), undefined, "CET booking still open");
  assert.equal(rows.filter(r => r.kind === "unconfirmed").length, 2);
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
