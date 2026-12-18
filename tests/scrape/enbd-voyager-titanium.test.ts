import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { parseEnbdVoyagerTitanium as parse } from "../../scripts/scrape/_enbd-voyager-titanium.ts";
import fixture from "./fixtures/2026-12-enbd-voyager-titanium.json";
import registry from "../../scripts/scrape/manual-primary.registry.json";
import cards from "../../src/data/cards.json";
import { getActiveCards, getCardData, getEditorConfirmedCards } from "../../src/lib/cardsData.ts";
import { annualFeeLabel, cardComparisonRows } from "../../src/lib/cardsDataFormat.ts";
import { cardFeeAmountLabel } from "../../src/lib/cardFeeFacts.ts";
import { firstYearAnnualFeeStatus, toRow } from "../../src/lib/feeIndex.ts";
import { cardSearchMetadata } from "../../src/lib/cardSearchMetadata.ts";
import { hasUsableSalaryMinimum } from "../../src/lib/cardEligibility.ts";
import { cardValueTerms, calculateCardValue } from "../../src/lib/cardValue.ts";
import { finderEvidence } from "../../src/lib/finderEvidence.ts";
import { calculatorRankingModel } from "../../src/lib/calculatorCardPayload.ts";

const elite = "emirates-nbd-voyager-world-elite", titanium = "emirates-nbd-mastercard-titanium";
const { sources } = fixture;
for (const slug of [elite, titanium] as const) {
  test(slug + ": exact current issuer input and field evidence replay", () => {
    const p = parse(sources, slug), c = cards[slug];
    assert.ok(p);
    assert.deepEqual(c._fieldEvidence, p.evidence);
    assert.deepEqual(c.sources, p.sources);
    assert.deepEqual(registry.cards.find(r => r.slug === slug)?.sourceFixtureIds, p.sourceFixtureIds);
    assert.equal(c.name, p.name);
    assert.equal(c.network, p.network);
    assert.equal(c.applyUrl, p.productUrl);
    assert.equal(c.kfsUrl, p.kfsUrl);
    assert.equal(c.lastVerified, p.capturedDate);
    assert.equal(c.refreshMode, "manual-primary");
    assert.equal(p.fxFee, 1.99);
    assert.equal(c.fxFee, p.fxFee);
    assert.equal(c.fxFeeScope, "issuer-fx-charges-only");
    assert.equal(c.fxFeeVatTreatment, "inclusive");
    assert.equal(c.eligibility.publishedMinMonthlyIncome, p.publishedIncome);
    assert.equal(p.publishedIncome, slug === elite ? 25000 : 5000);
    assert.equal(c.loyaltyProgram, p.loyaltyProgram);
    assert.deepEqual(c.scopedEarnRates, p.scopedEarnRates);
    assert.equal(c.earnRates.everythingElse, null);
    assert.deepEqual(p.scopedEarnRates.map(r => [r.value, r.denominator?.amount, r.bound]),
      slug === elite ? [[12, 1, "exact"], [6, 1, "exact"], [1, 1, "exact"]]
        : [[1, 100, "upper"], [0.4, undefined, "exact"], [0.2, undefined, "exact"]]);
    assert.deepEqual(p.fees, slug === elite ? { standardRenewal: 1575 } : { advertisedAnnualFee: 0 });
    assert.equal(c.annualFee.amount, p.fees.standardRenewal ?? p.fees.advertisedAnnualFee);
    for (const key of ["joiningFee", "annualFeeWaiver", "welcomeBonus"] as const) {
      assert.ok(!(key in c));
      assert.equal(c._provenance[key], "needs-review");
    }
  });

  test(slug + ": partial facts cannot qualify a card, imply free joining or become generic rewards", () => {
    const c = { ...getCardData(slug)!, slug };
    assert.ok(getActiveCards().some(row => row.slug === slug));
    assert.ok(!getEditorConfirmedCards().some(row => row.slug === slug));
    assert.equal(c.eligibility.minSalary, null);
    assert.equal(hasUsableSalaryMinimum(c), false);
    assert.equal(c.eligibility.residencyRequired, null);
    assert.equal(c.eligibility.salaryTransferRequired, null);
    assert.deepEqual(c.eligibility.employmentTypes, []);
    assert.equal(firstYearAnnualFeeStatus(c), "pending");
    assert.equal(toRow(c).annualFee, null);
    assert.equal(cardFeeAmountLabel(c, "joiningFee"), "Pending");
    assert.deepEqual(finderEvidence(c).rankRates, {});
    assert.equal(finderEvidence(c).comparableAnnualFee, null);
    assert.equal(calculatorRankingModel(c), null);
    const terms = cardValueTerms(c, slug);
    assert.equal(terms.firstFee, null);
    assert.equal(terms.laterFee, slug === elite ? 1575 : null);
    assert.equal(terms.rate, null);
    assert.equal(terms.assumesYearOneWaiver, false);
    const value = calculateCardValue(terms, 1000);
    assert.equal(value.first, null);
    assert.equal(value.later, null);
  });
}

test("Titanium advertised waiver is not a free annual fee; World Elite has a renewal only", () => {
  const t = getCardData(titanium)!, e = getCardData(elite)!;
  for (const field of ["annualFee", "annualFee.amount", "annualFeeWaiver.advertisedApplicability"])
    assert.equal(t._provenance[field], "needs-review");
  assert.equal(e.standardFeeConditions, "renewal-only");
  assert.deepEqual(annualFeeLabel(e), { amount: "AED\u00a01,575", qual: "year 2+; initial terms pending" });
  assert.deepEqual(annualFeeLabel(t), { amount: "Pending", qual: "waiver advertised" });
  assert.equal(cardFeeAmountLabel(t), "Pending");
  assert.match(cardSearchMetadata(t).description, /waiver advertised/);
  assert.doesNotMatch(cardSearchMetadata(t).description, /free|AED\s+0\b|no annual fee/i);
  const comparison = cardComparisonRows(t, e).find(r => r.key === "annualFee")!;
  assert.match(comparison.leftValue, /Pending/);
  assert.equal(comparison.winner, "none");
});

test("missing, duplicated, relocated or altered inputs do not replay, even when rehashed", () => {
  assert.equal(parse(sources, "emirates-nbd-voyager-world"), null);
  for (const slug of [elite, titanium]) {
    const { sourceFixtureIds } = parse(sources, slug)!;
    for (const id of sourceFixtureIds) {
      const original = sources.find(s => s.id === id)!;
      assert.equal(parse(sources.filter(s => s.id !== id), slug), null, id);
      assert.equal(parse([...sources, original], slug), null, id);
      const text = original.text + " (conditions changed)";
      for (const change of [
        { text, fixtureTextSha256: createHash("sha256").update(text).digest("hex") },
        { url: original.url + "/other" }, { firstLine: original.firstLine + 1 },
        { sourceBodySha256: "0".repeat(64) }, { capturedAt: "2020-01-01" },
      ]) {
        assert.equal(parse(sources.map(s => s.id === id ? { ...s, ...change } : s), slug), null, id);
      }
    }
  }
});
