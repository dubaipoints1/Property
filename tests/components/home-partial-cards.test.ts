import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// 16 Nov 2026 (owner: "yes to both"): the limited label is "Source checked
// <date>". It still never says "Verified" for a partial profile; each
// unconfirmed figure carries its own "Pending".
test("homepage featured cards use shared pending salary and limited source-record labels", () => {
  const page = readFileSync("src/components/HomePhotoEdition.astro", "utf8");
  const examples = readFileSync("src/components/HomeCardExamples.astro", "utf8");
  const selection = readFileSync("src/lib/homeCardExamples.ts", "utf8");
  assert.match(selection, /value: cardSalaryLabel\(card\)/);
  assert.match(selection, /partial: cardHasUnresolvedTerms\(card\)/);
  assert.match(examples, /example\.partial \? "This is a partial source profile; some terms still need confirmation\."/);
  assert.doesNotMatch(page, /terms pending/);
  assert.doesNotMatch(page, /desc: `Rank \$\{cards\.length\} cards/);
  assert.doesNotMatch(page, /against verified card data|verified card database/);
  assert.match(page, /<HomeCardPicks \/>/);
  const picks = readFileSync("src/components/HomeCardPicks.astro", "utf8");
  assert.match(picks, /Examples, not a ranking\./);
  assert.doesNotMatch(picks, /earnRates|annualFee|eligibility/);
  const perks = readFileSync("src/pages/cards/perks/[perk].astro", "utf8");
  assert.match(perks, /compareKnownAnnualFees\(cardFeeNeedsReview\(a, "annualFee"\) \? null : a\.annualFee\.amount/);
});
