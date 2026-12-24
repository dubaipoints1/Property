import assert from "node:assert/strict";
import test from "node:test";
import { getActiveCards } from "../../src/lib/cardsData";
import { getCardArt } from "../../src/lib/cardArt";
import { cardTypeLabel } from "../../src/lib/cardTypeLabel";

test("text labels quote the active product, never inventing a tier", () => {
  for (const { name, slug } of getActiveCards()) {
    if (getCardArt(slug)) continue;
    const label = cardTypeLabel(name);
    assert.notEqual(label, "Card", slug);
    assert.ok(name.includes(label), slug);
  }
  assert.equal(cardTypeLabel("Example World Elite Credit Card"), "World Elite");
  assert.equal(cardTypeLabel("Example Platinum Elite"), "Platinum Elite");
  assert.equal(cardTypeLabel("Example Cashback Plus"), "Cashback Plus");
  assert.equal(cardTypeLabel("LIFE Cashback Platinum Credit Card"), "Platinum");
  assert.equal(cardTypeLabel("LIFE Cashback World Credit Card"), "World");
  assert.equal(cardTypeLabel("Example Goldsmith"), "Card");
});
