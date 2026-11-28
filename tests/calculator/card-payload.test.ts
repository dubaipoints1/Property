import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { h } from "preact";
import { renderToString } from "preact-render-to-string";
import { brotliCompressSync } from "node:zlib";
import RewardsCalculator, { bestCardPerCategory, comparableCardCount, rankCards, type SpendProfile } from "../../src/components/islands/RewardsCalculator.tsx";
import { getActiveCards } from "../../src/lib/cardsData.ts";
import { calculatorCardPayload, SPEND_CATEGORIES, type CalculatorCard } from "../../src/lib/calculatorCardPayload.ts";
import { hasUsableGenericEarnRate } from "../../src/lib/cardEarnModel.ts";
import { cardHasUnresolvedTerms } from "../../src/lib/cardEligibility.ts";
import { SPEND_PRESETS } from "../../src/data/spendProfiles.ts";

const cards = getActiveCards();
const payload = calculatorCardPayload(cards);
const roundTrip = JSON.parse(JSON.stringify(payload)) as CalculatorCard[];
const zero = Object.fromEntries(SPEND_CATEGORIES.map(key => [key, 0])) as SpendProfile;
const opts = { now: new Date("2026-11-28T16:00:00Z") };

test("only the allowlisted names, evidence outcomes and modelled rates are shipped", () => {
  const before = JSON.stringify(cards);
  for (const [i, card] of cards.entries()) {
    const { model, ...identity } = roundTrip[i];
    assert.deepEqual(identity, { slug: card.slug, name: card.name, bank: card.bank });
    assert.equal(model !== null, hasUsableGenericEarnRate(card), card.slug);
    if (model) {
      assert.ok(Object.keys(model).every(k => ["earnUnit", "loyaltyProgram", "categories", "earnRates", "annualFeeAED", "lastVerified", "unresolvedTerms"].includes(k)), card.slug);
      assert.equal(model.unresolvedTerms, cardHasUnresolvedTerms(card), card.slug);
      assert.equal(model.lastVerified, card.lastVerified.toISOString(), card.slug);
      assert.equal(model.earnUnit, card.earnUnit, card.slug);
      assert.deepEqual(model.categories, card.categories, card.slug);
      assert.equal(model.earnRates.everythingElse, card.earnRates.everythingElse, card.slug);
      assert.ok(Object.keys(model.earnRates).every(k => k === "everythingElse" || k === "_caps" || SPEND_CATEGORIES.some(cat => cat === k)), card.slug);
      for (const key of SPEND_CATEGORIES) {
        assert.equal(model.earnRates[key], card.earnRates[key], card.slug + " " + key);
        assert.equal(model.earnRates._caps?.per_category?.[key]?.monthly_aed, card.earnRates._caps?.per_category?.[key]?.monthly_aed);
      }
    }
  }
  assert.equal(JSON.stringify(cards), before);
  const wire = JSON.stringify(payload);
  assert.doesNotMatch(wire, /"(?:_fieldEvidence|_scraped_freetext|_provenance|_dataIssues|eligibility|scopedEarnRates|publicIssuerReferences|sources|applyUrl|kfsUrl)":|https?:\/\//i);
  const original = JSON.stringify(cards.map(({ _fieldEvidence: _old, _scraped_freetext: _draft, ...card }) => card));
  assert.ok(Buffer.byteLength(wire) * 4 < Buffer.byteLength(original), "less than 25% of the previous archive-free JSON");
  assert.ok(brotliCompressSync(wire).length * 3 < brotliCompressSync(original).length, "less than a third of compressed JSON");
});

test("presets, edited profiles and wallet results match full data including net/gross, thresholds and ties", () => {
  const view = <T extends {card: {slug: string}}>(rows: readonly T[]) => rows.map(({ card, ...values }) => ({ slug: card.slug, ...values }));
  const profiles = [
    ...SPEND_PRESETS.map(p => p.spend), zero,
    ...SPEND_CATEGORIES.map(k => ({ ...zero, [k]: 100_000 })),
    ...[4999, 5000, 5001, 3672.5].map(dining => ({ ...zero, dining })),
    { dining: 1234.56, groceries: 8765.43, fuel: 1, travel: 20000, online: 0, utilities: 900, entertainment: 1001 },
  ];
  const wallets = [
    cards.map(c => c.slug), [],
    ["adib-cashback-visa", "emirates-nbd-skywards-infinite", "fab-etihad-guest-signature-islamic"],
    ["adcb-365-cashback", "liv-cashback-plus", "wio-credit"],
    ["citi-cashback", "emirates-islamic-cashback", "liv-cashback-plus"],
    ["emirates-nbd-noon-one", "mashreq-cashback"],
  ];
  for (const slugs of wallets) {
    const pool = new Set(slugs);
    const full = cards.filter(c => pool.has(c.slug));
    const slim = roundTrip.filter(c => pool.has(c.slug));
    assert.equal(comparableCardCount(slim), comparableCardCount(full));
    for (const spend of profiles) {
      for (const netOfFee of [false, true]) {
        const options = { ...opts, netOfFee };
        assert.deepEqual(view(rankCards(slim, spend, options)), view(rankCards(full, spend, options)));
      }
      assert.deepEqual(view(bestCardPerCategory(slim, spend)), view(bestCardPerCategory(full, spend)));
    }
  }
});

test("held earn/caps are never projected and held fee/VAT is null, not zero or a promotional quote", () => {
  const card = {
    ...cards[0]!, slug: "synthetic-calculator-wire", earnUnit: "% cashback", categories: [],
    scopedEarnRates: undefined, standardFeeConditions: undefined,
    vatPolicy: "exclusive" as const, annualFee: { amount: 1200, currency: "AED" as const }, _provenance: {},
    earnRates: { everythingElse: 1, groceries: 5, _caps: { monthly_max_aed: 100, min_monthly_spend_to_qualify_aed: 5000,
      per_category: { groceries: { monthly_aed: 75 }, education: { monthly_aed: 10 } } } },
  };
  const good = calculatorCardPayload([card])[0].model!;
  assert.equal(good.annualFeeAED, 1260);
  assert.deepEqual(good.earnRates._caps?.per_category, { groceries: { monthly_aed: 75 } });
  for (const field of ["earnRates", "earnRates.dining", "earnRates._caps.monthly_max_aed", "earnUnit"]) {
    assert.equal(calculatorCardPayload([{ ...card, _provenance: { [field]: "needs-review" } }])[0].model, null);
  }
  for (const field of ["annualFee.amount", "vatPolicy", "vatPolicy.treatment"]) {
    assert.equal(calculatorCardPayload([{ ...card, _provenance: { [field]: "needs-review" } }])[0].model?.annualFeeAED, null);
  }
  for (const standardFeeConditions of ["standard-only", "kfs-renewal-cohort"] as const) {
    assert.equal(calculatorCardPayload([{ ...card, standardFeeConditions }])[0].model?.annualFeeAED, null);
  }
});

test("actual no-JavaScript SSR stays identical and Astro hydrates with the projected data", () => {
  assert.equal(renderToString(h(RewardsCalculator, { cards: roundTrip })), renderToString(h(RewardsCalculator, { cards })));
  const page = readFileSync("src/pages/calculator.astro", "utf8");
  assert.match(page, /const calculatorCards = calculatorCardPayload\(cards\)/);
  assert.match(page, /<RewardsCalculator client:load cards=\{calculatorCards\} \/>/);
  assert.doesNotMatch(page, /<RewardsCalculator[^>]*cards=\{cards\}/);
});
