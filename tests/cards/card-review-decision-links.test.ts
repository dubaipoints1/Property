import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { getCardData } from "../../src/lib/cardsData";
import { cardFeeAmountLabel } from "../../src/lib/cardFeeFacts";
import { formatAED } from "../../src/lib/cardsDataFormat";
import { cardJourneyHref, cardReviewFinderHref } from "../../src/lib/readerJourneyState";

const review = readFileSync("src/layouts/CardReviewLayout.astro", "utf8");
const slugs = ["liv-cashback", "citi-cashback", "emirates-nbd-skywards-signature"];

test("review Finder links share the below-review destination, without assuming salary or spend", () => {
  for (const [unit, prefer] of [["Cashback", "cashback"], ["Skywards Miles", "miles"], ["Avios", "miles"], ["", "points"]]) {
    const href = cardReviewFinderHref(unit);
    const target = new URL(href, "https://dubaipoints.ae");
    assert.equal(target.pathname, "/cards/finder/");
    assert.deepEqual([...target.searchParams], [["prefer", prefer]]);
    const returning = new URL(cardJourneyHref(href, new URLSearchParams("salary=16000&via=finder")), target.origin);
    assert.equal(returning.searchParams.get("salary"), "16000", "Preserve the reader's own state when supplied");
  }
  assert.match(review, /<a[^\n]+Compare cards[^\n]+\n\s*\{showDecisionLinks && <a[^\n]+cardReviewFinderHref\(earnUnit\)[^\n]+Find cards for your salary/);
  assert.match(readFileSync("src/components/cards/NextSteps.astro", "utf8"), /const finderHref = cardReviewFinderHref\(earnUnit\)/);
});

test("Dubai First's two exact fee references link to issuer sources, not to their own Finder or Compare journey", () => {
  const scope = review.match(/const feeReferenceOnly = ([^;]+);/)?.[1];
  assert.ok(scope?.includes('availabilityUnconfirmed && cardData?.standardFeeConditions === "standard-only"'));
  assert.deepEqual([...scope!.matchAll(/slug === "([^"]+)"/g)].map(match => match[1]),
    ["dubai-first-cashback", "dubai-first-low-rate"]);
  assert.match(review, /\{feeReferenceOnly \? \(\s*issuerLinks\.length > 0 && <a[^\n]+href="#card-review-sources">See issuer sources<\/a>\s*\) : \(\s*<>\s*<a[^\n]+Compare cards/);
  assert.match(review, /\{!feeReferenceOnly && <CardJourney \/>\}/);
  assert.match(review, /\{slug && !feeReferenceOnly && \(\s*<NextSteps/);
});

test("the scoped eligibility jump lands on the review's native focusable eligibility row", () => {
  const scope = review.match(/const showDecisionLinks = ([^;]+);/)?.[1];
  assert.deepEqual([...scope!.matchAll(/slug === "([^"]+)"/g)].map(match => match[1]), slugs);
  assert.match(review, /\{showDecisionLinks && [^\n]*href="#review-eligibility">See eligibility details/);
  for (const slug of slugs) {
    const source = readFileSync(`src/content/cards/${slug}.mdx`, "utf8");
    assert.equal(source.match(/id="review-eligibility"/g)?.length, 1, slug);
    assert.match(source, /<dt id="review-eligibility" tabIndex=\{-1\}>Eligibility(?: and salary transfer)?<\/dt>\s*<dd>/, slug);
  }
  assert.match(review, /#review-eligibility[^\n]+\{\s*scroll-margin-block-start: calc\(var\(--dp-sticky-header-height/);
});

test("the Skywards Signature summary shows independent source-guarded joining and renewal fees", () => {
  const card = getCardData("emirates-nbd-skywards-signature")!;
  assert.equal(cardFeeAmountLabel(card, "joiningFee"), `${formatAED(1573.95)} including VAT`);
  assert.equal(cardFeeAmountLabel({ ...card, _provenance: { ...card._provenance, "joiningFee.amount": "needs-review" } }, "joiningFee"), "Pending");
  assert.match(review, /const joiningFeeSummary = slug === "emirates-nbd-skywards-signature" && cardData\s+\? cardFeeAmountLabel\(cardData, "joiningFee"\)\s+: null/);
  assert.match(review, /<dt>Joining fee \(year 1\)<\/dt>\s*<dd>\{joiningFeeSummary\}<\/dd>/);
  assert.match(review, /"Renewal fee"[^\n]+\n\s*<dd>\{recurringFee.amount\}<\/dd>/);
});
