import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { CardDataSchema, getActiveCards } from "../../src/lib/cardsData.ts";
import { cardHasUnresolvedTerms, hasUsableSalaryMinimum } from "../../src/lib/cardEligibility.ts";
import { hasUsableGenericEarnRate } from "../../src/lib/cardEarnModel.ts";
import { parseAdibTier } from "../../scripts/scrape/_adib-tiers.ts";
import type { AdibSource } from "../../scripts/scrape/_adib-primary.ts";
import { loadAdibMappingSources } from "../../scripts/scrape/propose-adib-primary.ts";

const read = (path: string) => readFileSync(path, "utf8");
const input: AdibSource[] = JSON.parse(read("tests/scrape/fixtures/2026-12-adib-tiers.json")).sources;
const archive = loadAdibMappingSources();
const cards = JSON.parse(read("src/data/cards.json"));
const registry = JSON.parse(read("scripts/scrape/manual-primary.registry.json")).cards;
const infinite = "adib-emirates-skywards-visa-infinite";
const platinum = "adib-exceed-visa-platinum";
const sha = (text: string) => createHash("sha256").update(text).digest("hex");

test("ADIB current excerpts are dated and anchored to exact body and text representations", () => {
  for (const src of input) {
    assert.equal(sha(src.text), src.fixtureTextSha256, src.id);
    assert.match(src.capturedAt, /^2026-12-18T/);
    assert.equal(new URL(src.url).hostname, "www.adib.ae");
    assert.match(src.sourceBodySha256, /^[0-9a-f]{64}$/);
    assert.match(src.sourceTextSha256, /^[0-9a-f]{64}$/);
  }
});

for (const slug of [infinite, platinum]) {
  test(slug + ": replay primary annual fee, evidence pins, coverage and held fields", () => {
    const parsed = parseAdibTier(input, archive, slug);
    assert.ok(parsed);
    const card = CardDataSchema.parse(cards[slug]);
    assert.equal(card.name, parsed.name);
    assert.equal(card.network, "Visa");
    assert.equal(card.sharia, true);
    assert.equal(cards[slug].lastVerified, parsed.capturedDate);
    assert.deepEqual(card.annualFee, { amount: parsed.fee, currency: "AED" });
    assert.equal(card.vatPolicy, "inclusive");
    assert.equal(card.standardFeeConditions, "standard-only");
    assert.deepEqual(card.sources, parsed.sources);
    assert.equal(card.kfsUrl, parsed.sources[1]);
    assert.deepEqual(cards[slug]._fieldEvidence, parsed.evidence);
    const row = registry.find((entry: {slug: string}) => entry.slug === slug);
    assert.deepEqual(row.sourceFixtureIds, parsed.ids);
    assert.equal(row.parser.export, "parseAdibTier");
    for (const id of parsed.ids) assert.ok([...input, ...archive].some(s => s.id === id), id);
    for (const pin of Object.values(parsed.evidence).flat()) {
      assert.equal(sha(pin.rawText), pin.rawTextSha256);
      assert.equal(Buffer.byteLength(pin.rawText), pin.sourceEndByte - pin.sourceStartByte);
      assert.ok(parsed.sources.includes(pin.sourceUrl));
    }
    assert.equal(cardHasUnresolvedTerms(card), true);
    assert.equal(hasUsableSalaryMinimum(card), false);
    assert.equal(hasUsableGenericEarnRate(card), false);
    assert.equal(card.earnRates.everythingElse, null);
    assert.equal(card.fxFee, null);
    assert.equal(card.eligibility.minSalary, null);
    assert.equal(card.joiningFee, undefined);
    assert.equal(card.welcomeBonus, undefined);
    assert.equal(card.applyUrl, undefined);
    assert.equal(getActiveCards().some(c => c.slug === slug), !parsed.historical);
  });
}

test("ADIB Gold package: price split, spend and anniversary checks, never an all-spend earn rate", () => {
  const p = parseAdibTier(input, archive, infinite);
  assert.ok(p && "alternative" in p && p.alternative && p.spendUSD && p.months);
  assert.ok(p.fee > p.alternative);
  assert.match(p.name, /Gold fast-track option/);
  assert.equal(cards["adib-skywards-visa-infinite"], undefined);
  assert.deepEqual(cards[infinite].scopedEarnRates, p.rows);
  assert.deepEqual(p.rows.map(r => r.key), ["local", "international-excluding-eea", "eea", "carrier", "specific-merchants"]);
  const mdx = read("src/content/cards/" + infinite + ".mdx");
  assert.ok(mdx.includes("AED " + p.alternative.toLocaleString("en-GB") + " a year including VAT"));
  assert.ok(mdx.includes("USD " + p.spendUSD.toLocaleString("en-GB") + " or the equivalent in AED"));
  assert.ok(mdx.includes(p.months + " months of issue"));
  assert.ok(mdx.includes(p.months + " months after each card anniversary"));
  assert.match(mdx, /ADIB excludes Emirates Airlines employees/);
});

test("ADIB Exceed Platinum: separate from plain Exceed, no inferred reopening or closure date", () => {
  assert.notEqual(cards[platinum].name, cards["adib-exceed-visa"].name);
  assert.equal(cards[platinum].applicationAvailability, "unconfirmed");
  assert.equal(cards[platinum].discontinuedForNewApplicants, undefined);
  assert.equal(cards[platinum].scopedEarnRates, undefined);
  const [note, cta] = cards[platinum]._fieldEvidence.applicationAvailability;
  assert.match(note.rawText, /Discontinued for new customers/);
  assert.match(cta.rawText, /Apply Now/);
  assert.match(read("src/content/cards/" + platinum + ".mdx"), /discontinued for new customers/);
});

test("ADIB tier replay rejects changed, missing, duplicated and mismatched evidence", () => {
  assert.equal(parseAdibTier(input, archive, "adib-skywards-visa-infinite"), null);
  assert.equal(parseAdibTier(input.slice(1), archive, platinum), null);
  assert.equal(parseAdibTier([...input, input[0]], archive, infinite), null);
  for (const src of input) {
    const tampered = input.map(s => s.id === src.id ? { ...s, text: s.text + "!", fixtureTextSha256: sha(s.text + "!") } : s);
    assert.equal(parseAdibTier(tampered, archive, infinite), null);
  }
  for (const id of ["adib-soc", "adib-kfs", "adib-terms-v31"]) {
    const source = archive.find(s => s.id === id)!;
    for (const bad of [archive.filter(s => s.id !== id), [...archive, source],
      ...[{text: source.text + "!"}, {sourceBodySha256: sha("changed")}, {url: source.url + "?wrong"}]
        .map(change => archive.map(s => s.id === id ? { ...s, ...change } : s))])
      assert.equal(parseAdibTier(input, bad, infinite), null, id);
  }
});
