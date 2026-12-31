import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { getActiveCards, getCardData } from "../../src/lib/cardsData";
import { getCardArt } from "../../src/lib/cardArt";
import { cardComparisonRows, comparisonPublishedIncome, formatAED } from "../../src/lib/cardsDataFormat";
import { cardSalaryPending, hasUsableSalaryMinimum } from "../../src/lib/cardEligibility";
import { cardDifference } from "../../src/lib/cardDifference";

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
    const scoped = comparisonPublishedIncome(card);
    assert.ok(scoped, card.slug);
    const kind = card.eligibility.publishedIncomeBasis ?? "income";
    basis.add(kind);
    assert.equal(scoped.label, {
      income: "Published minimum income", salary: "Published minimum salary",
      "salaried-applicants": "Minimum salary (salaried applicants)",
    }[kind]);
    assert.equal(scoped.amount, formatAED(card.eligibility.publishedMinMonthlyIncome!));
    const row = cardComparisonRows(card, getCardData("citi-cashback")!).find(r => r.key === "minSalary")!;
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
  assert.ok(comparisonPublishedIncome(card), "the income floor has separate evidence from the rest of eligibility");
  assert.equal(comparisonPublishedIncome({ ...card, _fieldEvidence: {} }), null);
  for (const key of ["publishedMinMonthlyIncome", "publishedIncomeBasis", "invitationOnly"]) {
    assert.equal(comparisonPublishedIncome({ ...card, _provenance: { ...card._provenance, ["eligibility." + key]: "needs-review" } }), null);
  }
  for (const change of [{ invitationOnly: true }, { minSalary: 0 }, { publishedMinMonthlyIncome: NaN }]) {
    assert.equal(comparisonPublishedIncome({ ...card, eligibility: { ...card.eligibility, ...change } }), null);
  }
});
