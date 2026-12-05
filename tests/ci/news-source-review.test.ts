import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isNewsSourceReviewDue } from "../../src/lib/newsSourceReview.mjs";

const publishedAt = new Date("2026-11-18");
const staleAfter = new Date("2026-12-03");
const beforeCutoff = Date.parse("2026-12-03T19:59:59.999Z"); // Dubai 23:59:59
const afterCutoff = beforeCutoff + 1;

test("reader warning is anchored to the Dubai deadline, not a date in copy", () => {
  const story = { publishedAt, staleAfter };
  assert.equal(isNewsSourceReviewDue(story, beforeCutoff), false);
  assert.equal(isNewsSourceReviewDue(story, afterCutoff), true);
  assert.equal(isNewsSourceReviewDue({ publishedAt }, afterCutoff), false);
});

test("a real recheck supersedes the dated warning, a previous update does not", () => {
  assert.equal(isNewsSourceReviewDue({ publishedAt, staleAfter, updatedAt: new Date("2026-12-02") }, afterCutoff), true);
  assert.equal(isNewsSourceReviewDue({ publishedAt, staleAfter, updatedAt: new Date("2026-12-03") }, afterCutoff), false);
  assert.equal(isNewsSourceReviewDue({ publishedAt, staleAfter: new Date("invalid") }, afterCutoff), false);
});

test("editing IHG sale terms cannot reactivate the old Deals inventory placement", () => {
  const source = readFileSync(new URL("../../src/pages/deals/index.astro", import.meta.url), "utf8");
  assert.match(source, /originalIhgSnapshotDeadline = new Date\("2026-12-03T00:00:00Z"\)/);
  assert.match(source, /isDealLiveAt\(\{ expiresOn: originalIhgSnapshotDeadline \}, todayMs\)/);
  assert.doesNotMatch(source, /expiresOn: ihgReport\.data\.staleAfter/);
});
