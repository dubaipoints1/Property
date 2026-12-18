import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { getActiveCards, getCardData } from "../../src/lib/cardsData";
import { finderEvidence } from "../../src/lib/finderEvidence";
import { cardFeeAmountLabel } from "../../src/lib/cardFeeFacts";
import { formatAED } from "../../src/lib/cardsDataFormat";
import { cardJourneyHref, cardReviewFinderHref } from "../../src/lib/readerJourneyState";

const review = readFileSync("src/layouts/CardReviewLayout.astro", "utf8");
const slugs = ["liv-cashback", "citi-cashback", "emirates-nbd-skywards-signature"];

test("review Finder links share the below-review destination, without assuming salary or spend", () => {
  const expected = new Map([["adib-skywards-visa-signature","miles"], ["emirates-islamic-cashback","cashback"], ["adib-smiles-visa-signature","points"]]);
  for (const card of getActiveCards()) {
    const prefer = finderEvidence(card).rewardPreference;
    if (expected.has(card.slug)) {
      assert.equal(prefer, expected.get(card.slug), card.slug);
      expected.delete(card.slug);
    }
    const href = cardReviewFinderHref(prefer);
    const target = new URL(href, "https://dubaipoints.ae");
    assert.equal(target.pathname, "/cards/finder/");
    assert.deepEqual([...target.searchParams], prefer ? [["prefer", prefer]] : [], card.slug);
    const returning = new URL(cardJourneyHref(href, new URLSearchParams("salary=16000&via=finder")), target.origin);
    assert.equal(returning.searchParams.get("salary"), "16000", "Preserve the reader's own state when supplied");
  }
  assert.equal(expected.size, 0);
  assert.equal(cardReviewFinderHref(null), "/cards/finder/");
  assert.match(review, /const activeCards = getActiveCards\(\);[\s\S]+const activeCard = activeCards\.find\(\(card\) => card\.slug === slug\)/);
  assert.match(review, /const compareOtherCards = !activeCard;/);
  assert.match(review, /cardReviewFinderHref\(activeCard \? finderEvidence\(activeCard\).rewardPreference : null\)/);
  assert.match(review, /<a[^\n]+Compare cards[^\n]+\n\s*\{!compareOtherCards && <a[^\n]+href=\{finderHref\}[^\n]+Find cards for your salary/);
  assert.match(review, /<NextSteps[\s\S]*finderHref=\{finderHref\}/);
  assert.match(readFileSync("src/components/cards/NextSteps.astro", "utf8"), /href: finderHref,/);
});

test("only active cards with an interest preset offer a direct calculator link", () => {
  assert.match(review, /const hasInterestPreset = !!activeCard && cardsWithRate\(\[activeCard\]\)\.length > 0/);
  assert.match(review, /<NextSteps[\s\S]*hasInterestPreset=\{hasInterestPreset\}/);
  assert.match(readFileSync("src/components/cards/NextSteps.astro", "utf8"), /hasInterestPreset\s+\? \[\{\s*href: .\/calculator\/interest\/\?card=\$\{slug\}/);
});

test("Dubai First and Exceed Platinum fee references link to issuer sources, not their own Finder or Compare journey", () => {
  const scope = review.match(/const feeReferenceOnly = ([^;]+);/)?.[1];
  assert.ok(scope?.includes('availabilityUnconfirmed && cardData?.standardFeeConditions === "standard-only"'));
  assert.deepEqual([...scope!.matchAll(/slug === "([^"]+)"/g)].map(match => match[1]),
    ["dubai-first-cashback", "dubai-first-low-rate", "adib-exceed-visa-platinum"]);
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
