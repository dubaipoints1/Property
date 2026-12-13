import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { getActiveCards, getAllCards, getCardData, getCardsByBank } from "../../src/lib/cardsData.ts";
import { publicCardIssuerTermUrl } from "../../src/lib/cardIssuerReferences.ts";

const slug = "nbk-visa-gold";
const catalogue = "https://www.nbk.com/uae/personal/cards/credit-cards.html";
const read = (file: string) => readFileSync(new URL("../../src/" + file, import.meta.url), "utf8");
const record = JSON.parse(read("data/cards.json"))[slug];

test("NBK UAE Gold retains its fee reference, not a new application route or a closure claim", () => {
  const card = getCardData(slug)!;
  assert.equal(card.applicationAvailability, "unconfirmed");
  assert.equal(card.discontinuedForNewApplicants, undefined);
  assert.equal(card.applyUrl, undefined);
  assert.equal(getActiveCards().some(c => c.slug === slug), false);
  const active = getCardsByBank("nbk").map(c => c.slug);
  assert.ok(active.includes("nbk-visa-classic") && active.includes("nbk-visa-platinum"));
  assert.ok(!active.includes(slug));
  assert.deepEqual(getAllCards().find(c => c.slug === slug), {slug, ...card});
  assert.equal(card.lastVerified.toISOString().slice(0, 10), record.lastVerified);
  assert.deepEqual(card.annualFee, record.annualFee);
});

test("NBK Gold readers reach the KFS and catalogue, not the recorded 404", () => {
  const card = getCardData(slug)!;
  assert.deepEqual(card.sources, [record.kfsUrl, catalogue]);
  assert.equal(publicCardIssuerTermUrl(card), record.kfsUrl);
  assert.ok(card._fieldEvidence?.annualFee?.some(pin => pin.sourceUrl === record.kfsUrl));
  assert.match(record.applyUrl, /visa-gold-credit-card\.html$/);
  assert.ok(!JSON.stringify(card).includes(record.applyUrl));
  for (const path of ["content/cards/nbk-visa-gold.mdx", "content/banks/nbk.mdx"]) {
    const text = read(path);
    assert.ok(text.includes(catalogue) && text.includes(record.kfsUrl));
    assert.ok(!text.includes(record.applyUrl));
    assert.match(text, /New applications are unconfirmed/i);
    assert.doesNotMatch(text, /discontinued|closed to new/i);
  }
});
