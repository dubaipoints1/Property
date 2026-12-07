import { readdirSync } from "node:fs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { groupGuides, guideTopics } from "../../src/lib/guideTopics";

test("guide topics keep each published guide reachable with no duplicate assignments", () => {
  const featured = "expat-starter";
  const entries = readdirSync(new URL("../../src/content/guides/", import.meta.url))
    .filter((name) => /\.mdx?$/.test(name))
    .map((name) => ({ id: name.replace(/\.mdx?$/, "") }))
    .filter(({ id }) => id !== featured);
  const assigned = guideTopics.flatMap((topic) => [...topic.guideIds]);
  const guideIds = new Set(entries.map(({ id }) => id));
  assert.ok(entries.length > 0);
  assert.equal(new Set(assigned).size, assigned.length);
  assert.ok(assigned.every((id) => guideIds.has(id)), "remove stale guide IDs from their topic");

  const rendered = groupGuides(entries).flatMap(({ guides }) => guides.map(({ id }) => id));
  assert.deepEqual(rendered.sort(), [...guideIds].sort());
  assert.ok(!rendered.includes(featured));
});

test("topic places its editorial starter before the supplied order and keeps unknown guides", () => {
  const entries = [
    { id: "best-cashback-cards-uae-2026" },
    { id: "some-future-guide" },
    { id: "expat-starter-first-credit-card" },
    { id: "best-no-annual-fee-cards-uae-2026" },
  ];
  const groups = groupGuides(entries);
  assert.deepEqual(groups.map(({ id }) => id), ["credit-cards", "more-guides"]);
  assert.deepEqual(groups[0].guides, [entries[2], entries[0], entries[3]]);
  assert.deepEqual(groups[1].guides, [entries[1]]);
  assert.deepEqual(groupGuides([]), []);
});
