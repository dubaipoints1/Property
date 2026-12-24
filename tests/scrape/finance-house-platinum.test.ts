import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { parseFinanceHousePlatinum } from "../../scripts/scrape/_finance-house-platinum.ts";
import { sources } from "./fixtures/2026-12-finance-house-platinum.json";
import cards from "../../src/data/cards.json";
import { getCardData } from "../../src/lib/cardsData.ts";
import { hasUsableSalaryMinimum } from "../../src/lib/cardEligibility.ts";
import { publicCardIssuerTermUrl } from "../../src/lib/cardIssuerReferences.ts";

const slug = "finance-house-platinum";
test("Finance House: reproduce the Platinum annual fee only; never turn tax-exclusive free into a paid amount", () => {
  const parsed = parseFinanceHousePlatinum(sources, slug);
  assert.ok(parsed);
  const raw = cards[slug];
  const card = getCardData(slug)!;
  assert.equal(card.name, parsed.name);
  assert.equal(card.network, parsed.network);
  assert.equal(parsed.fee, 0);
  assert.equal(card.annualFee.amount, parsed.fee);
  assert.equal(card.vatPolicy, parsed.vatPolicy);
  assert.equal(raw.lastVerified, parsed.capturedDate);
  assert.deepEqual(raw.sources, parsed.sources);
  assert.deepEqual(raw._fieldEvidence, parsed.evidence);
  assert.equal(hasUsableSalaryMinimum(card), false);
  assert.equal(card.eligibility.minSalary, null);
  assert.equal(card.fxFee, null);
  assert.equal(card.joiningFee, undefined);
  assert.equal("welcomeBonus" in raw, false);
  assert.equal(publicCardIssuerTermUrl(card), undefined);
  assert.equal(card._fieldEvidence, undefined);
  assert.equal(getCardData("finance-house-cartnet"), undefined);
});
test("Finance House: reject CartNet, reordered captures and rehashed fee or source changes", () => {
  assert.equal(parseFinanceHousePlatinum(sources, "finance-house-cartnet"), null);
  assert.equal(parseFinanceHousePlatinum([...sources].reverse(), slug), null);
  for (const source of sources) {
    const text = source.text.includes("Free") ? source.text.replace("Free", "First year free") : source.text + " ";
    for (const patch of [{ firstLine: source.firstLine + 1 }, { url: "https://www.financehouse.ae/" },
      { text, fixtureTextSha256: createHash("sha256").update(text).digest("hex") }]) {
      assert.equal(parseFinanceHousePlatinum(sources.map(s => s === source ? { ...s, ...patch } : s), slug), null);
    }
  }
});
