import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLivWorld } from "../../scripts/scrape/_liv-world";
import { getCardData, getEditorConfirmedCards } from "../../src/lib/cardsData";
import { finderEvidence } from "../../src/lib/finderEvidence";
import catalogue from "../../src/data/cards.json";
import { sources } from "./fixtures/2026-12-liv-world.json";

const slug = "liv-tamayaz-world";
test("Liv World: reproduce both pre-VAT fees and keep salary disputed", () => {
  const parsed = parseLivWorld(sources, slug);
  assert.ok(parsed);
  const card = getCardData(slug)!;
  assert.deepEqual(catalogue[slug]._fieldEvidence, parsed.evidence);
  assert.equal(card.name, parsed.name);
  assert.equal(card.network, parsed.network);
  assert.equal(card.loyaltyProgram, parsed.loyaltyProgram);
  assert.equal(card.vatPolicy, "exclusive");
  assert.deepEqual(catalogue[slug].sources, parsed.sources);
  assert.deepEqual(card.sources, []);
  assert.equal(card.annualFee.amount, parsed.annualFee);
  assert.equal(card.joiningFee?.amount, parsed.joiningFee);
  assert.equal(card.lastVerified.toISOString().slice(0, 10), parsed.date);
  assert.equal(card.eligibility.minSalary, null);
  assert.equal(card.eligibility.publishedMinMonthlyIncome, undefined);
  assert.equal(finderEvidence(card).salaryPending, true);
  assert.deepEqual(finderEvidence(card).rankRates, {});
  assert.ok(!getEditorConfirmedCards().some(c => c.slug === slug));
});
test("Liv World: reject a neighbouring tier, changed tariff, missing evidence or changed KFS", () => {
  assert.equal(parseLivWorld(sources, "liv-tamayaz-platinum"), null);
  for (const source of sources) {
    assert.equal(parseLivWorld(sources.filter(s => s !== source), slug), null);
    assert.equal(parseLivWorld(sources.map(s => s === source ? {...s, text:s.text + " changed"} : s), slug), null);
  }
});
