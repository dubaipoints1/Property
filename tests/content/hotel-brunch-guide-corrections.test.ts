import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parse } from "yaml";
import { corrections } from "../../src/data/corrections.ts";

const hotel = "best-uae-cards-hotel-points-2026";
const brunch = "dubai-brunch-on-credit-card-discounts";
const starter = "expat-starter";
const world = "emirates-nbd-marriott-bonvoy-world";
const elite = world + "-elite";

function guide(slug: string) {
  const raw = readFileSync(`src/content/guides/${slug}.mdx`, "utf8");
  const [, metadata, body] = raw.split(/^---$/m);
  return { metadata: parse(metadata!), text: body!.replace(/\s+/g, " ") };
}

test("the hotel shortlist connects all four Bonvoy profiles and distinguishes income from payroll", () => {
  const { metadata, text } = guide(hotel);
  const slugs = [world, elite, "adib-marriott-bonvoy-visa-signature", "adib-marriott-bonvoy-visa-infinite"];
  assert.deepEqual(metadata.relatedCards, slugs);
  for (const slug of slugs) assert.ok(text.includes(`(/cards/${slug}/)`));
  assert.ok(text.includes("/cards/compare/?cards=" + slugs.join(",")));
  assert.match(text, /not confirmed a universal salary-transfer requirement/);
  assert.doesNotMatch(text, /transfer to ENBD required|\*\*Required\*\*|earn it by staying, not by spending/i);
  assert.match(text, /all\.accor\.com\/[^)]+hsbcuaeandqatar\.html/);
});

test("hotel and starter examples keep bonus conditions without the withdrawn awards or fixed cash values", () => {
  for (const slug of [hotel, starter]) {
    const { text } = guide(slug);
    assert.match(text, /first three billing statements/i);
    assert.doesNotMatch(text, /(?:2|two) free night awards|200,000 (?:bonvoy )?points|100,000 Marriott Bonvoy points|AED 5,000\*\* of points/i);
  }
  assert.match(guide(hotel).text, /anniversary award is separate/);
});

test("the brunch walkthrough distinguishes a discount from conditional rewards", () => {
  const { metadata, text } = guide(brunch);
  assert.ok(!metadata.relatedCards.includes("fab-world-elite"));
  assert.doesNotMatch(text, /zero annual fee|carries no annual fee|earns a flat 5|lowest-\s*friction choice|strongest single card/i);
  assert.match(text, /does not establish a current personalised annual fee/);
  assert.match(text, /fab-rewards-terms-and-conditions-en\.pdf#page=4/);
  assert.match(text, /hilton\.com\/en\/p\/dine-like-a-member\/terms\/\) rules out combining/);
});

test("all three dated guide notices have permanent linked records and retain first publication", () => {
  for (const [slug, original] of [[hotel, "2026-10-13"], [brunch, "2026-05-18"], [starter, "2026-05-06"]] as const) {
    const { metadata, text } = guide(slug);
    assert.equal(metadata.publishedAt, original);
    assert.match(text, /Correction — 13 December 2026/);
    const logged = corrections.filter(item => item.date.toISOString().startsWith("2026-12-13") &&
      item.pagesAffected?.some(page => page === `/guides/${slug}/`));
    assert.ok(logged.length, slug);
    if (slug === hotel) {
      for (const card of [world, elite]) assert.ok(logged.some(item => item.cardsAffected.includes(card)));
    }
  }
});
