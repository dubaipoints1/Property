import {test} from "node:test";
import assert from "node:assert/strict";
import {parseAmexCredit} from "../../scripts/scrape/_amex-credit.ts";
import {sources} from "./fixtures/2026-12-amex-credit.json";
import cards from "../../src/data/cards.json";

for (const slug of ["american-express-gold-credit-card","american-express-platinum-credit-card"] as const) {
  test(slug + " replays the basic fee, not supplements, rewards or a refund", () => {
    const result = parseAmexCredit(sources, slug);
    assert.ok(result);
    const card = cards[slug];
    assert.equal(card.name,result.name);
    assert.equal(card.annualFee.amount,result.fee);
    assert.equal(card.network,result.network);
    assert.equal(card.vatPolicy,result.vatPolicy);
    assert.equal(card.kfsUrl,result.kfsUrl);
    assert.deepEqual(card._fieldEvidence,result.evidence);
    assert.equal(card.eligibility.minSalary,null);
    assert.equal(parseAmexCredit(sources,slug.replace("-credit","")),null);
    assert.equal(parseAmexCredit([...sources].reverse(),slug),null);
    for (const source of sources) {
      const changed = sources.map(s => s === source ? {...s,text:s.text+"!"}:s);
      assert.equal(parseAmexCredit(changed,slug),null);
    }
  });
}
