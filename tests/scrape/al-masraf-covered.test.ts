import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { parseAlMasrafCovered } from "../../scripts/scrape/_al-masraf-covered.ts";
import { getActiveCards, getCardData } from "../../src/lib/cardsData.ts";
import { hasUsableSalaryMinimum } from "../../src/lib/cardEligibility.ts";
import { FEE_SOURCE_HUBS } from "../../src/lib/cardFeeSourceHubs.ts";
import cards from "../../src/data/cards.json";
import registry from "../../scripts/scrape/manual-primary.registry.json";
import fixture from "./fixtures/2026-12-al-masraf-covered.json";

const slugs = ["al-masraf-mastercard-platinum-covered", "al-masraf-mastercard-world-covered"] as const;
const { sources } = fixture;
test("Al Masraf hub metadata separates the Islamic and conventional fee references", () => {
  const hub = FEE_SOURCE_HUBS["al-masraf"];
  assert.match(hub.title, /conventional and Islamic/);
  assert.match(hub.description, /conventional and Islamic Mastercard Platinum and World annual fees before VAT/);
  assert.match(hub.description, /New applications and waivers are unconfirmed/);
});

test("Al Masraf Islamic fee references replay from the two schedules and never enter the active catalogue", () => {
  const fees = new Set<number>();
  for (const slug of slugs) {
    const result = parseAlMasrafCovered(sources, slug);
    const card = cards[slug];
    const profile = getCardData(slug);
    assert.ok(result && profile);
    assert.equal(card.name, result.name);
    assert.equal(card.network, result.network);
    assert.equal(card.annualFee.amount, result.fee);
    assert.equal(card.vatPolicy, "exclusive");
    assert.equal(card.lastVerified, result.capturedDate);
    assert.deepEqual(card._fieldEvidence, result.evidence);
    assert.deepEqual(card.sources, result.sources);
    assert.equal(card.kfsUrl, result.sources[1]);
    assert.deepEqual(registry.cards.find(c => c.slug === slug)?.sourceFixtureIds, result.ids);
    assert.equal(card.applicationAvailability, "unconfirmed");
    assert.equal(profile.applyUrl, undefined);
    assert.equal(hasUsableSalaryMinimum(profile), false);
    assert.ok(!getActiveCards().some(c => c.slug === slug));
    fees.add(result.fee);
  }
  assert.equal(fees.size, 2);
});

test("Al Masraf Covered: tier, tariff, value, tax, document identity and coordinates are fail-closed", () => {
  for (const other of ["al-masraf-mastercard-world-elite-covered", "al-masraf-mastercard-world", "al-masraf-mastercard-standard-covered"]) {
    assert.equal(parseAlMasrafCovered(sources, other), null);
  }
  for (const source of sources) {
    const hash = (value: string) => createHash("sha256").update(value).digest("hex");
    assert.equal(hash(source.text), source.fixtureTextSha256);
    const text = "Other " + source.text;
    for (const mutation of [{ text, fixtureTextSha256: hash(text) }, { url: "https://www.almasraf.ae/" },
      { firstLine: source.firstLine + 1 }, { sourceBodySha256: "0".repeat(64) }]) {
      const edited = sources.map(s => s === source ? { ...s, ...mutation } : s);
      assert.equal(parseAlMasrafCovered(edited, slugs[0]), null, source.id);
    }
  }
  assert.equal(parseAlMasrafCovered(sources.slice(0, -1), slugs[1]), null);
  assert.equal(parseAlMasrafCovered([...sources, sources[0]], slugs[1]), null);
});
