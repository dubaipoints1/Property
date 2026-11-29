import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { SIB_SMILES_KFS, SIB_SMILES_PROFILES, parseSibSmilesFees, type SibSmilesSource } from "../../scripts/scrape/_sib-smiles-fees.ts";
import { CardDataSchema, getActiveCards, getCardData, getCardsByBank } from "../../src/lib/cardsData.ts";
import { cardValueTerms } from "../../src/lib/cardValue.ts";
import { finderEvidence } from "../../src/lib/finderEvidence.ts";
import { bankHasTextOnlyMark } from "../../src/lib/logos.ts";
import registry from "../../scripts/scrape/manual-primary.registry.json";

const holder = JSON.parse(readFileSync(new URL("./fixtures/2026-11-sib-smiles-fees.json", import.meta.url), "utf8")) as { sources: SibSmilesSource[] };
const sha = (text: string) => createHash("sha256").update(text).digest("hex");
const select = (url: string) => holder.sources.filter(s => s.url === SIB_SMILES_KFS || s.url === url);
const [titanium, world] = SIB_SMILES_PROFILES;

test("exact browser labels and original Smiles KFS replay only the selected primary annual fee", () => {
  const t = parseSibSmilesFees(select(titanium.productUrl), titanium.slug);
  const w = parseSibSmilesFees(select(world.productUrl), world.slug);
  assert.ok(t && w);
  assert.deepEqual([t.annualFee, w.annualFee], [0, 525]);
  assert.equal(t.annualFeeWaiver, null);
  assert.equal(w.annualFeeWaiver, "Annual fee waived for Excellence Banking cardholders.");
  for (const card of [t, w]) {
    assert.equal(card.vatPolicy, "inclusive");
    assert.equal(card.network, "Mastercard");
    assert.ok(!Object.hasOwn(card, "fxFee") && !Object.hasOwn(card, "eligibility"));
    assert.ok(!Object.hasOwn(card, "applyUrl") && !Object.hasOwn(card, "welcomeBonus"));
    const fee = card.evidence.annualFee;
    assert.equal(fee[1].sourceRepresentation, "pypdf-layout");
    assert.equal(fee[1].sourceBodySha256, "17063a9ce60e9726d0a9b574f010cdc88831439b7ce4aa6bb7f34dc63183bf33");
    assert.equal(fee[0].sourceBodySha256, null);
  }
});

test("parser fails closed on swapped tier, amount, waiver footnote, PDF body or missing evidence", () => {
  const original = select(world.productUrl);
  for (const [id, from, to] of [
    ["smiles-annual-columns", "World Elite", "Titanium"],
    ["smiles-annual-columns", "525(3)", "733.95(2)"],
    ["smiles-kfs-vat", "inclusive", "exclusive"],
    ["smiles-world-excellence", "Excellence Banking Cardholders", "all cardholders"],
    ["sib-smiles-world-product", "Smiles World Mastercard", "Smiles World Elite Mastercard"],
  ]) {
    const changed = original.map(row => {
      if (row.id !== id) return row;
      const text = row.text.replace(from, to);
      assert.notEqual(text, row.text);
      return { ...row, text, fixtureTextSha256: sha(text) };
    }) as SibSmilesSource[];
    assert.equal(parseSibSmilesFees(changed, world.slug), null);
  }
  assert.equal(parseSibSmilesFees(original.slice(1), world.slug), null);
  assert.equal(parseSibSmilesFees(original, titanium.slug), null);
  assert.equal(parseSibSmilesFees(original.map(x => x.id === "smiles-annual-columns" ? { ...x, sourceBodySha256: "0".repeat(64) } : x) as SibSmilesSource[], world.slug), null);
  for (const s of ["sharjah-islamic-bank-smiles-world-elite-mastercard", "sharjah-islamic-bank-cashback-titanium-mastercard"]) {
    assert.equal(parseSibSmilesFees(original, s), null);
    assert.equal(getCardData(s), undefined);
  }
});

test("profiles are fee references outside active comparison, calculation and Finder salary filtering", () => {
  for (const profile of SIB_SMILES_PROFILES) {
    const c = getCardData(profile.slug);
    const parsed = parseSibSmilesFees(select(profile.productUrl), profile.slug);
    assert.ok(c && parsed);
    assert.equal(c.annualFee.amount, parsed.annualFee);
    assert.equal(c.annualFeeWaiver ?? null, parsed.annualFeeWaiver);
    assert.deepEqual(c._fieldEvidence, parsed.evidence);
    assert.deepEqual(registry.cards.find(x => x.slug === profile.slug)?.sourceFixtureIds, parsed.sourceFixtureIds);
    assert.equal(c.applicationAvailability, "unconfirmed");
    assert.equal(c.applyUrl, undefined);
    assert.equal(c.joiningFee, undefined);
    assert.equal(c.fxFee, null);
    assert.equal(c.eligibility.minSalary, null);
    assert.equal(c.eligibility.publishedMinMonthlyIncome, undefined);
    assert.equal(finderEvidence(c).comparableAnnualFee, null);
    const quote = cardValueTerms(c, profile.slug);
    assert.deepEqual([quote.firstFee, quote.laterFee], [null, null]);
    assert.ok(!getActiveCards().some(x => x.slug === profile.slug));
  }
  assert.deepEqual(getCardsByBank("sharjah-islamic-bank"), []);
  assert.equal(bankHasTextOnlyMark("sharjah-islamic-bank"), true);
});

test("pypdf provenance requires original PDF bytes, browser capture and an explicit extractor", () => {
  const card = getCardData(world.slug)!;
  const base = card._fieldEvidence!.annualFee[1];
  for (const change of [{ sourceBodySha256: null }, { captureMethod: "public-http-reader" },
    { sourceSnapshotSha256: "0".repeat(64) }, { sourceExtraction: undefined }, { sourceScope: undefined }]) {
    const changed = { ...card, _fieldEvidence: { ...card._fieldEvidence,
      annualFee: [card._fieldEvidence!.annualFee[0], { ...base, ...change }] } };
    assert.equal(CardDataSchema.safeParse(changed).success, false);
  }
});
