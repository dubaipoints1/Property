import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash } from "node:crypto";
import { parseAirArabia } from "../../scripts/scrape/_rakbank-air-arabia.ts";
import { getCardData } from "../../src/lib/cardsData.ts";
import { hasUsableSalaryMinimum } from "../../src/lib/cardEligibility.ts";
import cards from "../../src/data/cards.json";
import { sources } from "./fixtures/2026-12-air-arabia.json";

const slug = "rakbank-air-arabia-platinum";
test("Air Arabia: superscript is a reference, not the last digit of the standard fee", () => {
  const parsed = parseAirArabia(sources, slug);
  assert.ok(parsed);
  const row = cards[slug];
  assert.equal(row.annualFee.amount, parsed.fee);
  assert.equal(parsed.fee, 420);
  assert.equal(row.vatPolicy, "inclusive");
  assert.equal(row.standardFeeConditions, "renewal-only");
  assert.ok(row.annualFeeWaiver.includes(parsed.spend.toLocaleString("en-US")));
  assert.equal(parsed.spend, 20000);
  assert.equal(row.eligibility.publishedMinMonthlyIncome, parsed.salary);
  assert.equal(hasUsableSalaryMinimum(getCardData(slug)!), false);
  assert.equal(row.network, parsed.network);
  assert.equal(row.name, parsed.name);
  assert.equal(row.lastVerified, parsed.capturedDate);
  assert.deepEqual(row.sources, parsed.sources);
  assert.deepEqual(row._fieldEvidence, parsed.evidence);
  for (const key of ["joiningFee", "welcomeBonus"]) {
    assert.equal(row._provenance[key], "needs-review");
    assert.equal(row[key], undefined);
  }
});

test("Air Arabia: altered issuer, note, row order or provenance must not pass", () => {
  assert.equal(parseAirArabia(sources, "rakbank-world"), null);
  assert.equal(parseAirArabia([...sources].reverse(), slug), null);
  for (const s of sources) {
    const text = s.text + " ";
    for (const change of [{ firstLine: s.firstLine + 1 }, { url: "https://www.rakbank.ae/" },
      { text, fixtureTextSha256: createHash("sha256").update(text).digest("hex") }]) {
      assert.equal(parseAirArabia(sources.map(v => v === s ? { ...v, ...change } : v), slug), null);
    }
  }
});
