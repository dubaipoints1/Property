import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { sources } from "./fixtures/2026-12-arab-aafaq.json";
import { parseArabAafaq } from "../../scripts/scrape/_arab-aafaq.ts";
import cards from "../../src/data/cards.json";
import { getCardData } from "../../src/lib/cardsData.ts";
import { hasUsableSalaryMinimum } from "../../src/lib/cardEligibility.ts";
import { annualFeeLabel } from "../../src/lib/cardsDataFormat.ts";
import { publicCardIssuerTermUrl } from "../../src/lib/cardIssuerReferences.ts";

for (const slug of ["aafaq-platinum","aafaq-world-elite","aafaq-titanium","arab-bank-visa-classic","arab-bank-visa-platinum"] as const) {
  test(slug + ": independent fee replay and source isolation", () => {
    const result = parseArabAafaq(sources, slug);
    assert.ok(result);
    const raw = cards[slug];
    const card = getCardData(slug)!;
    assert.equal(result.fee, raw.annualFee.amount);
    assert.equal(result.network, card.network);
    assert.equal(result.name, raw.name);
    assert.deepEqual(result.sources, raw.sources);
    assert.deepEqual(result.evidence, raw._fieldEvidence);
    assert.equal(result.capturedDate, raw.lastVerified);
    assert.equal(result.conditions, card.standardFeeConditions);
    assert.deepEqual(result.waiver, card.annualFeeWaiver);
    assert.equal(card.vatPolicy, "inclusive");
    assert.equal(hasUsableSalaryMinimum(card), false);
    assert.equal(card.eligibility.minSalary, null);
    assert.equal(card.fxFee, null);
    assert.equal(card.joiningFee, undefined);
    assert.equal("welcomeBonus" in raw, false);
    assert.equal(card.welcomeBonus, "Welcome offer pending source review.");
    assert.equal(publicCardIssuerTermUrl(card), undefined);
    assert.equal(card._fieldEvidence, undefined);
    assert.equal(card.earnRates.everythingElse, null);
    if (slug === "aafaq-platinum" || slug === "arab-bank-visa-classic") assert.equal(result.fee, 0);
    else assert.ok(result.fee > 0);
    if (slug === "aafaq-world-elite") {
      assert.equal(annualFeeLabel(card).qual, "year 2+");
      assert.equal(typeof result.waiver, "object");
      const table = sources.find(s => s.id === "world-waiver")!.text;
      const gross = Number(table.match(/criteria\s+D\s+([\d,]+)$/)![1].replaceAll(",", ""));
      assert.equal(gross, result.fee);
    }
    if (slug === "arab-bank-visa-platinum") assert.match(String(result.waiver), /Elite and Premium/);
    if (slug === "aafaq-titanium") assert.match(String(result.waiver), /after activation.*months of issue.*renewal/);
  });
}
test("reject tier, document and position changes even with rehashed excerpts", () => {
  assert.equal(parseArabAafaq(sources, "arab-bank-visa-signature"), null);
  for (const source of sources) {
    const text = source.text + " ";
    for (const patch of [{firstLine:source.firstLine + 1}, {url:"https://example.org/"}, {text, fixtureTextSha256:createHash("sha256").update(text).digest("hex")}]) {
      assert.equal(parseArabAafaq(sources.map(s=>s===source ? {...s, ...patch} : s),"aafaq-titanium"),null);
    }
  }
});
