import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { newsRechecks, newsRecheckFor } from "../../src/data/newsRechecks.ts";

const checked = Date.parse("2026-12-13T00:00:00+04:00");

test("review findings attach only to the exact dated edition, not to subsequent updates", () => {
  const entries = Object.entries(newsRechecks);
  assert.equal(entries.length, 53);
  for (const [slug, finding] of entries) {
    const raw = readFileSync(new URL("../../src/content/news/" + slug + ".mdx", import.meta.url), "utf8");
    const date = raw.match(/^staleAfter: ["']?(\d{4}-\d\d-\d\d)/m)?.[1];
    assert.equal(finding.deadline, date, slug);
    const story = { publishedAt: new Date("2026-01-01"), staleAfter: new Date(finding.deadline) };
    assert.equal(newsRecheckFor(slug, story, checked)?.note, finding.note, slug);
    assert.ok(finding.note.length > 0 && finding.note.length <= 155, slug);
    assert.equal(newsRecheckFor(slug, story, checked - 1), undefined);
    assert.equal(newsRecheckFor(slug, { ...story, updatedAt: story.staleAfter }, checked), undefined);
    assert.equal(newsRecheckFor(slug, { ...story, staleAfter: new Date("2026-09-01") }, checked), undefined);
    assert.equal(newsRecheckFor("new-" + slug, story, checked), undefined);
  }
});

test("date checks and unconfirmed wording are not treated as live or automatically expired", () => {
  const rows = Object.values(newsRechecks);
  assert.equal(rows.filter(r => r.kind === "ended").length, 31);
  assert.equal(rows.filter(r => r.kind === "unconfirmed").length, 2);
  assert.equal(newsRechecks["aeroplan-points-expiry-resumes-november-2026"].kind, "correction");
  assert.equal(newsRechecks["dubai-shopping-festival-bay-free-concert-registration"].kind, "dates");
});
