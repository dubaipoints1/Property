import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { getActiveCards, getCardData } from "../../src/lib/cardsData";
import { getCardArt } from "../../src/lib/cardArt";
import { cardComparisonRows, comparisonPublishedIncome, formatAED } from "../../src/lib/cardsDataFormat";
import { cardSalaryPending, hasUsableSalaryMinimum } from "../../src/lib/cardEligibility";
import { cardDifference } from "../../src/lib/cardDifference";
import checks from "../../src/data/card-income-checks.json";

const reviewed = new Date("2026-12-31T19:00:00Z");

test("the comparison opens with two unranked, live examples with real artwork, not synthetic benefits", () => {
  const page = readFileSync("src/pages/cards/compare.astro", "utf8");
  const defaults = JSON.parse(page.match(/const defaultSlugs = (\[.*\]);/)![1]) as string[];
  assert.deepEqual(defaults, ["emirates-nbd-voyager-world-elite", "fab-travel"]);
  for (const slug of defaults) {
    assert.ok(getActiveCards().some(card => card.slug === slug));
    assert.ok(getCardArt(slug)?.file);
  }
  assert.match(page, /publishedIncome=\{comparisonPublishedIncome\(card\)\}/);
  assert.match(page, /\/cards\/compare\/\?cards=\$\{defaultSlugs\.join\(","\)\}/);
  assert.doesNotMatch(readFileSync("src/components/cards/FinderCard.astro", "utf8"), /publishedIncome=/);
});

test("independent income evidence retains the issuer basis, but is never a salary match or winner", () => {
  const active = getActiveCards().filter(card => card.eligibility.publishedMinMonthlyIncome !== undefined);
  const basis = new Set<string>();
  for (const card of active) {
    const scoped = comparisonPublishedIncome(card, reviewed);
    const row = cardComparisonRows(card, getCardData("citi-cashback")!, reviewed).find(r => r.key === "minSalary")!;
    if (card.slug === "mashreq-solitaire") {
      assert.equal(scoped, null);
      assert.ok(!row.leftValue.includes(formatAED(card.eligibility.publishedMinMonthlyIncome!)));
      assert.equal(row.winner, "none");
      continue;
    }
    assert.ok(scoped, card.slug);
    const kind = card.eligibility.publishedIncomeBasis ?? "income";
    basis.add(kind);
    assert.equal(scoped.label, {
      income: "Published minimum income", salary: "Published minimum salary",
      "salaried-applicants": "Minimum salary (salaried applicants)",
    }[kind]);
    assert.equal(scoped.amount, formatAED(card.eligibility.publishedMinMonthlyIncome!));
    assert.ok(row.leftValue.includes(scoped.amount) && row.leftValue.includes(scoped.label));
    assert.match(row.leftValue, /Other conditions unconfirmed/);
    assert.equal(row.winner, "none");
    assert.equal(cardSalaryPending(card), true);
    assert.equal(hasUsableSalaryMinimum(card), false);
    assert.equal(cardDifference(card).eligibility.known, false);
  }
  assert.deepEqual(basis, new Set(["income", "salary", "salaried-applicants"]));
});

test("no independent figure without pins, explicit confirmation or a valid qualification basis", () => {
  const card = getCardData("adib-smiles-visa-classic")!;
  assert.equal(card._provenance.eligibility, "needs-review");
  assert.ok(comparisonPublishedIncome(card, reviewed), "the income floor has separate evidence from the rest of eligibility");
  assert.equal(comparisonPublishedIncome({ ...card, _fieldEvidence: {} }, reviewed), null);
  for (const key of ["publishedMinMonthlyIncome", "publishedIncomeBasis", "invitationOnly"]) {
    assert.equal(comparisonPublishedIncome({ ...card, _provenance: { ...card._provenance, ["eligibility." + key]: "needs-review" } }, reviewed), null);
  }
  for (const change of [{ invitationOnly: true }, { minSalary: 0 }, { publishedMinMonthlyIncome: NaN }]) {
    assert.equal(comparisonPublishedIncome({ ...card, eligibility: { ...card.eligibility, ...change } }, reviewed), null);
  }
});

test("31 December income evidence is field-specific and expires after 30 Dubai days", () => {
  const key = "eligibility.publishedMinMonthlyIncome";
  assert.equal(new Set(checks.map(r => r.product)).size, 35);
  assert.deepEqual(checks.filter(r => r.held).map(r => r.slug), ["mashreq-solitaire"]);
  for (const check of checks) {
    const card = getCardData(check.slug)!;
    const pin = card._fieldEvidence![key][0];
    assert.equal(pin.rawTextSha256, check.pin);
    assert.equal(pin.productScope, check.product);
    if (check.held) continue;
    assert.equal(check.amount, card.eligibility.publishedMinMonthlyIncome);
    assert.equal(check.basis, card.eligibility.publishedIncomeBasis ?? "income");
    assert.ok(comparisonPublishedIncome(card, reviewed), check.slug);
    for (const change of [{ rawTextSha256: "0".repeat(64) }, { sourceUrl: "https://example.org/" }]) {
      assert.equal(comparisonPublishedIncome({ ...card, _fieldEvidence: { [key]: [{ ...pin, ...change }] } }, reviewed), null);
    }
    assert.equal(comparisonPublishedIncome({ ...card, eligibility: { ...card.eligibility, publishedMinMonthlyIncome: check.amount! + 1 } }, reviewed), null);
    const cutoff = Date.parse(check.verifiedOn! + "T00:00:00+04:00") + 31 * 86400000;
    assert.ok(comparisonPublishedIncome(card, new Date(cutoff - 1)));
    assert.equal(comparisonPublishedIncome(card, new Date(cutoff)), null);
    assert.equal(comparisonPublishedIncome(card, new Date("2026-12-01")), null);
  }
  const fresh = getCardData("emirates-nbd-voyager-world-elite")!;
  assert.ok(comparisonPublishedIncome(fresh, reviewed));
  assert.equal(comparisonPublishedIncome(fresh, new Date("2027-01-18T00:00:00+04:00")), null);
});
