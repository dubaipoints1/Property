import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseAlHilalCashback } from "../../scripts/scrape/_al-hilal-cashback.ts";
const slug = "al-hilal-cashback-credit-card";
const {sources} = JSON.parse(readFileSync("tests/scrape/fixtures/2026-12-al-hilal.json","utf8"));
const card = JSON.parse(readFileSync("src/data/cards.json","utf8"))[slug];

test("Al Hilal primary fee, VAT and scheme reproduce from pinned issuer PDFs", () => {
  const result = parseAlHilalCashback(sources, slug);
  assert.ok(result);
  const { sources: documents, ...facts } = result;
  assert.deepEqual(card.sources, ["https://www.alhilalbank.ae/en/personal/cards/credit-cards/cashback-credit-card.aspx", ...documents]);
  for (const [field,value] of Object.entries(facts)) assert.deepEqual(card[field],value);
  assert.equal(card.eligibility.minSalary,null);
  assert.equal(card.fxFee,null);
  assert.equal(card.earnRates.everythingElse,null);
  assert.equal(parseAlHilalCashback(sources,"al-hilal-world-mastercard"),null);
  for (const [i,text] of ["Visa","World","Supplementary Card Fee Free","VAT excluded"].entries()) {
    const changed = structuredClone(sources);
    changed[i].text = text;
    assert.equal(parseAlHilalCashback(changed,slug),null);
  }
});
