import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { parseAjmanLife } from "../../scripts/scrape/_ajman-life.ts";
import { CardDataSchema, getCardData } from "../../src/lib/cardsData.ts";
import { publicCardIssuerTermUrl } from "../../src/lib/cardIssuerReferences.ts";
import { hasUsableSalaryMinimum } from "../../src/lib/cardEligibility.ts";
import { cardValueTerms } from "../../src/lib/cardValue.ts";
import { annualFeeLabel } from "../../src/lib/cardsDataFormat.ts";
import { feeIndexAnnualFeeLabel, toRow } from "../../src/lib/feeIndex.ts";
import cards from "../../src/data/cards.json";
import { sources } from "./fixtures/2026-12-ajman-life.json";

const platinum = "ajman-bank-life-cashback-platinum";
const world = "ajman-bank-life-cashback-world";

test("Ajman Bank: name fee documents but keep deep links and excerpts private on every tier", () => {
  const tiers = Object.keys(cards).filter(key => key.startsWith("ajman-bank-"));
  assert.equal(tiers.length, 5);
  for (const slug of tiers) {
    const card = getCardData(slug);
    assert.ok(card);
    assert.equal(card.publicIssuerReferences?.mode, "text-only");
    assert.match(card.publicIssuerReferences.documents[0].title, /Key Facts Statement/);
    assert.match(card.publicIssuerReferences.documents[1].title, /Tariff/);
    assert.equal(publicCardIssuerTermUrl(card), undefined);
    assert.doesNotMatch(JSON.stringify(card), /ajmanbank\.ae|sourceUrl|rawText/i);
    assert.ok(cards[slug as keyof typeof cards].sources.some(url => url.includes("ajmanbank.ae/site/")));
  }
});

for (const slug of [platinum, world] as const) {
  test(slug + ": reproduce primary annual charge, VAT, tier and issuance-only waiver", () => {
    const parsed = parseAjmanLife(sources, slug);
    assert.ok(parsed);
    const row = cards[slug];
    const card = CardDataSchema.parse(row);
    assert.equal(row.name, parsed.name);
    assert.equal(row.network, parsed.network);
    assert.equal(row.sharia, parsed.sharia);
    assert.equal(row.annualFee.amount, parsed.fee);
    assert.equal(row.vatPolicy, parsed.vatPolicy);
    assert.equal(row.vatPolicy, "inclusive");
    const rate = Number(sources.find(s => s.id === "tax")!.text.match(/([\d.]+)% VAT/)![1]);
    const net = Number(sources.find(s => s.id === "kfs-world")!.text.match(/AED\s+([\d,]+)/)![1].replaceAll(",", ""));
    assert.equal(row.annualFee.amount, slug === world ? Math.round(net * (100 + rate)) / 100 : 0);
    assert.equal(card.annualFeeWaiver, parsed.waiver);
    assert.equal(row.lastVerified, parsed.capturedDate);
    assert.deepEqual(row.sources, parsed.sources);
    assert.deepEqual(row._fieldEvidence, parsed.evidence);
    assert.equal(row.eligibility.minSalary, null);
    assert.equal(hasUsableSalaryMinimum(card), false);
    assert.equal(row.fxFee, null);
    assert.equal(row.earnRates.everythingElse, null);
    assert.equal(card.welcomeBonus, undefined);
    assert.equal(card.joiningFee, undefined);
    assert.equal(row._provenance.welcomeBonus, "needs-review");
    if (slug === platinum) {
      const terms = cardValueTerms(card, slug);
      assert.equal(terms.firstFee, null);
      assert.equal(terms.laterFee, 0);
      assert.equal(parsed.fee, 0);
      assert.equal(parsed.waiver, undefined);
    } else {
      assert.ok(parsed.fee > 0);
      assert.match(annualFeeLabel(card).amount, /incl\. VAT/);
      assert.doesNotMatch(annualFeeLabel(card, { separateVatLabel: true }).amount, /VAT/);
      assert.match(feeIndexAnnualFeeLabel(toRow({ ...card, slug })), /incl\. VAT .*initial waiver only; renewal waiver unconfirmed/);
      assert.equal(card.standardFeeConditions, "waiver-terms");
      assert.match(parsed.waiver!, /days of card issuance\. Do not assume it repeats at renewal\./);
    }
  });
}

test("LIFE: reject changes to product, columns, fee, dates, network or source identity", () => {
  assert.equal(parseAjmanLife(sources, "ajman-bank-bright-world"), null);
  assert.equal(parseAjmanLife([...sources].reverse(), platinum), null);
  for (const s of sources) {
    const text = s.text + " ";
    const fixtureTextSha256 = createHash("sha256").update(text).digest("hex");
    for (const patch of [{ firstLine: s.firstLine + 1 }, { url: "https://www.ajmanbank.ae/" },
      { text, fixtureTextSha256 }, { capturedAt: "2026-01-01T00:00:00.000Z" }]) {
      for (const slug of [platinum, world]) {
        assert.equal(parseAjmanLife(sources.map(v => v === s ? { ...v, ...patch } : v), slug), null);
      }
    }
  }
});
