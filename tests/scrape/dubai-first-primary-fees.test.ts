import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import fixture from "./fixtures/2026-12-05-dubai-first-primary-fees.json";
import catalogue from "../../src/data/cards.json";
import registry from "../../scripts/scrape/manual-primary.registry.json";
import { parseDubaiFirstPrimaryFee } from "../../scripts/scrape/_dubai-first-primary-fee.ts";
import { getActiveCards, getCardData } from "../../src/lib/cardsData.ts";
import { hasUsableSalaryMinimum } from "../../src/lib/cardEligibility.ts";
import { finderEvidence } from "../../src/lib/finderEvidence.ts";
import { cardValueTerms } from "../../src/lib/cardValue.ts";

const input = fixture.sources as Parameters<typeof parseDubaiFirstPrimaryFee>[0];
const cases = [["dubai-first-cashback", 399], ["dubai-first-low-rate", 0]] as const;

test("Dubai First fee-only FAB profiles replay both exact primary rows and are not purchase quotes", () => {
  for (const [slug, annualFee] of cases) {
    const parsed = parseDubaiFirstPrimaryFee(input, slug), card = getCardData(slug);
    assert.ok(parsed && card);
    assert.deepEqual([parsed.annualFee, parsed.vatPolicy, parsed.network], [annualFee, "exclusive", "Mastercard"]);
    assert.equal(card.bank, "fab");
    assert.deepEqual(card.annualFee, { amount: annualFee, currency: "AED" });
    assert.equal(card.standardFeeConditions, "standard-only");
    assert.equal(card.applicationAvailability, "unconfirmed");
    assert.deepEqual(catalogue[slug]._fieldEvidence, parsed.evidence);
    assert.deepEqual(registry.cards.find(x=>x.slug===slug)?.sourceFixtureIds, parsed.sourceFixtureIds);
    assert.equal(hasUsableSalaryMinimum(card), false);
    assert.equal(card.fxFee, null);
    assert.equal(card.earnRates.everythingElse, null);
    assert.ok(!getActiveCards().some(x=>x.slug===slug));
    assert.equal(finderEvidence(card).comparableAnnualFee, null);
    const terms=cardValueTerms(card,slug);
    assert.deepEqual([terms.firstFee,terms.laterFee],[null,null]);
    for (const field of ["applyUrl","joiningFee","annualFeeWaiver","welcomeBonus","interestRate","_features","perks","loyaltyProgram"])
      assert.ok(!Object.hasOwn(catalogue[slug],field),field);
  }
  assert.equal(getCardData("dib-prime-classic"), undefined);
});

test("Dubai First rejects variant, price-column, tax basis, ownership, network and scope drift", () => {
  const slug = "dubai-first-low-rate";
  for(const [id,from,to] of [
    ["low-rate-heading","Low-Rate Credit","Low-Rate Expat Credit"],
    ["low-rate-hero-art","low-rate-card-new.png","cashback-card.png"],
    ["low-rate-network","Mastercard","Visa"],
    ["low-rate-shared-app","your Dubai First Card","the exact Low-Rate card"],
    ["kfs-primary","Low-Rate card                                              Free","Low-Rate card                                              300"],
    ["kfs-primary","Primary Card","Supplementary Card"],
    ["tariff-primary","exclusive of VAT","inclusive of VAT"],
    ["tariff-primary","Low-Rate card\\u202c","Low-Rate card - Expat\\u202c"],
    ["tariff-vat-note","exclusive of VAT","inclusive of VAT"],
    ["legal-owner","First Abu Dhabi Bank PJSC","Another Bank PJSC"],
  ]) {
    const args=input.map(x=>{
      if(x.id!==id)return x;
      const text=x.text.replace(from.replaceAll("\\u202c","\u202c"),to.replaceAll("\\u202c","\u202c"));assert.notEqual(text,x.text,id);
      return {...x,text,fixtureTextSha256:createHash("sha256").update(text).digest("hex")};
    });
    assert.equal(parseDubaiFirstPrimaryFee(args,slug),null,id);
  }
  assert.equal(parseDubaiFirstPrimaryFee(input,"dubai-first-low-rate-expat"),null);
  assert.equal(parseDubaiFirstPrimaryFee(input.filter(x=>x.id!=="legal-kfs-link"),slug),null);
});
