import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { parseEiMembership } from "../../scripts/scrape/_ei-membership.ts";
import fixture from "./fixtures/2026-12-ei-membership.json";
import records from "../../src/data/cards.json";
import { getCardData } from "../../src/lib/cardsData.ts";
import { hasUsableSalaryMinimum } from "../../src/lib/cardEligibility.ts";
import { publicCardIssuerTermUrl } from "../../src/lib/cardIssuerReferences.ts";
import registry from "../../scripts/scrape/manual-primary.registry.json";

const slugs = ["emirates-islamic-etihad-guest-saqer","emirates-islamic-etihad-guest-ameera","emirates-islamic-etihad-guest-platinum","emirates-islamic-emarati"] as const;
for (const slug of slugs) {
  test(slug + ": standard fee only, no public issuer links or salary inference", () => {
    const parsed = parseEiMembership(fixture.sources,slug);
    assert.ok(parsed);
    const raw = records[slug], card = getCardData(slug)!;
    assert.equal(raw.name,parsed.name);
    assert.equal(raw.lastVerified,parsed.capturedDate);
    assert.equal(card.network,parsed.network);
    assert.equal(card.vatPolicy,"inclusive");
    assert.equal(raw.annualFee.amount,parsed.fee);
    assert.equal(parsed.fee === 0,slug.endsWith("-emarati"));
    assert.deepEqual(raw._fieldEvidence,parsed.evidence);
    assert.deepEqual(raw.sources,parsed.sources);
    assert.deepEqual(registry.cards.find(c=>c.slug===slug)?.sourceFixtureIds,parsed.ids);
    assert.equal(hasUsableSalaryMinimum(card),false);
    assert.equal(card.fxFee,null);
    assert.equal(card.earnRates.everythingElse,null);
    assert.equal("welcomeBonus" in raw,false);
    assert.equal(card.applyUrl,undefined);
    assert.equal(card.kfsUrl,undefined);
    assert.equal(card._fieldEvidence,undefined);
    assert.equal(publicCardIssuerTermUrl(card),undefined);
    assert.deepEqual(card.sources,[]);
  });
}
test("ambiguous tiers and drift, including rehashed fragments, fail closed", () => {
  for (const suffix of ["etihad-guest-premium","skywards-black","skywards-infinite","flex"]) {
    assert.equal(parseEiMembership(fixture.sources,"emirates-islamic-"+suffix),null);
  }
  for (const s of fixture.sources) {
    const text=s.text+" ";
    const fixtureTextSha256=createHash("sha256").update(text).digest("hex");
    for (const change of [{text,fixtureTextSha256},{sourceStartByte:0},{url:"https://example.org/"}]) {
      assert.equal(parseEiMembership(fixture.sources.map(row=>row===s?{...s,...change}:row),slugs[0]),null);
    }
  }
});
