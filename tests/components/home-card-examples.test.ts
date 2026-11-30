import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { getActiveCards } from "../../src/lib/cardsData";
import { cardSalaryLabel } from "../../src/lib/cardEligibility";
import { annualFeeLabel } from "../../src/lib/cardsDataFormat";
import { cardFeeAmountLabel } from "../../src/lib/cardFeeFacts";
import { getCardArt } from "../../src/lib/cardArt";
import { HOME_CARD_EXAMPLE_CHOICES, homeExamplesCompareHref, selectHomeCardExamples, type HomeExampleCard } from "../../src/lib/homeCardExamples";

const active = getActiveCards();
const selected = () => selectHomeCardExamples(active);
const clone = (slug: string): HomeExampleCard => structuredClone(active.find(card => card.slug === slug)!);
const replace = (card: HomeExampleCard) => active.map(existing => existing.slug === card.slug ? card : existing);

test("the three authored examples are distinct active profiles for distinct reader tasks", () => {
  const examples = selected();
  assert.equal(examples.length, 3);
  assert.deepEqual(examples.map(example => example.id), ["first-card", "everyday-cashback", "travel-miles"]);
  assert.deepEqual(examples.map(example => example.slug), ["liv-cashback", "citi-cashback", "emirates-nbd-skywards-signature"]);
  assert.equal(new Set(examples.map(example => example.slug)).size, 3);
  for (const example of examples) {
    assert.ok(active.some(card => card.slug === example.slug));
    assert.ok(example.label.length < 30 && example.check);
    assert.ok(getCardArt(example.slug), `${example.slug} has genuine manifest art`);
    assert.ok(example.reviewHref.endsWith(`/${example.slug}/`));
    assert.equal(example.sourceHref, `${example.reviewHref}#card-review-sources`);
  }
});

test("input ordering and welcome-bonus values cannot rotate or rerank the examples", () => {
  assert.deepEqual(selectHomeCardExamples(active.slice().reverse()).map(example => example.slug), selected().map(example => example.slug));
  const other = clone("adcb-traveller");
  other.welcomeBonus = { amount: 99999999, unit: "aed_cashback" } as HomeExampleCard["welcomeBonus"];
  assert.deepEqual(selectHomeCardExamples(replace(other)).map(example => example.slug), selected().map(example => example.slug));
});

test("missing, retired and application-unconfirmed selections are omitted without substitution or a build error", () => {
  const missing = selectHomeCardExamples(active.filter(card => card.slug !== HOME_CARD_EXAMPLE_CHOICES[0].slug));
  assert.deepEqual(missing.map(example => example.slug), ["citi-cashback", "emirates-nbd-skywards-signature"]);
  const retired = clone("citi-cashback");
  retired.discontinuedForNewApplicants = { since: "2026-01-01", reason: "test fixture" } as HomeExampleCard["discontinuedForNewApplicants"];
  assert.ok(!selectHomeCardExamples(replace(retired)).some(example => example.slug === retired.slug));
  const held = clone("emirates-nbd-skywards-signature");
  held.applicationAvailability = "unconfirmed";
  assert.ok(!selectHomeCardExamples(replace(held)).some(example => example.slug === held.slug));
});

test("the low-fee example cannot survive a fee increase, held fee or scraped zero", () => {
  for (const kind of ["increased", "held", "scraped-zero"]) {
    const card = clone("liv-cashback");
    if (kind === "increased") card.annualFee.amount = 100;
    if (kind === "held") card._provenance.annualFee = "needs-review";
    if (kind === "scraped-zero") card._provenance.annualFee = "scraped";
    const result = selectHomeCardExamples(replace(card));
    assert.equal(result.length, 2);
    assert.ok(result.every(example => example.slug !== card.slug));
  }
});

test("facts reuse canonical amount, VAT, fee-period and salary qualifiers without a return estimate", () => {
  for (const example of selected()) {
    assert.equal(example.facts[0].value, cardFeeAmountLabel(example.card));
    assert.equal(example.facts[0].qualifier, annualFeeLabel(example.card).qual ?? undefined);
    assert.equal(example.facts[1].value, cardSalaryLabel(example.card));
    assert.equal(example.facts.some(fact => /earn|return|bonus/i.test(fact.label)), false);
  }
  const travel = selected()[2];
  assert.equal(travel.facts.find(fact => fact.label === "Joining fee")?.value, cardFeeAmountLabel(travel.card, "joiningFee"));
  assert.match(travel.facts[0].qualifier ?? "", /year 2/);
});

test("held salary and fee metadata cannot leak a number through the example facts", () => {
  const card = clone("citi-cashback");
  card._provenance.annualFee = "needs-review";
  card._provenance.eligibility = "needs-review";
  card.eligibility.invitationOnly = true;
  const example = selectHomeCardExamples(replace(card))[1];
  assert.equal(example.facts[0].value, "Pending");
  assert.equal(example.facts[1].value, "Pending");
  assert.ok(example.partial);
});

test("joining fees retain an unspecified VAT warning rather than inherit a false inclusive claim", () => {
  const card = clone("emirates-nbd-skywards-signature");
  card.joiningFee = { ...card.joiningFee!, vatTreatment: "unspecified" };
  const fact = selectHomeCardExamples(replace(card))[2].facts.find(item => item.label === "Joining fee");
  assert.match(fact?.value ?? "", /VAT not specified/);
});

test("source-record dates come from profiles, not the clock, and Compare carries exactly these three", () => {
  for (const example of selected()) assert.equal(example.recordedAt, new Date(example.card.lastVerified).toISOString());
  assert.equal(homeExamplesCompareHref(selected()), "/cards/compare/?cards=liv-cashback,citi-cashback,emirates-nbd-skywards-signature");
  assert.equal(selectHomeCardExamples(replace({ ...clone("citi-cashback"), lastVerified: new Date("invalid") })).length, 2);
  assert.equal(homeExamplesCompareHref([]), undefined);
  assert.equal(homeExamplesCompareHref([{ slug: "liv-cashback" }]), undefined);
});

test("component preserves the existing deferred loader, real geometry, credits and no-JavaScript images", () => {
  const source = readFileSync("src/components/HomeCardExamples.astro", "utf8");
  assert.match(source, /id="home-card-examples" aria-labelledby="hp-cards-h"/);
  assert.match(source, /<h2 id="hp-cards-h">/);
  assert.match(source, /data-home-pick-art/);
  assert.match(source, /<template data-home-pick-photo><img/);
  assert.match(source, /<noscript><img/);
  assert.equal((source.match(/loading="lazy" decoding="async"/g) ?? []).length, 2);
  assert.match(source, /width=\{example.art.width\} height=\{example.art.height\}/);
  assert.match(source, /object-fit: contain/);
  assert.match(source, /<figcaption><span class="sr-only">Card image: <\/span>\{example.bankName\}<\/figcaption>/);
  assert.match(source, /Issuer image unavailable/);
  assert.equal((source.match(/src="\/scripts\/home-pick-art.mjs"/g) ?? []).length, 1);
  assert.doesNotMatch(source, /fetch\(|setInterval|autoplay|client:|data-hp-anim|opacity:\s*0|data-tilt/);
});

test("quadrant leads with linked issuer art and puts fees, limits and sources together in one closed disclosure", () => {
  const source = readFileSync("src/components/HomeCardExamples.astro", "utf8");
  assert.match(source, /data-home-quadrant="cards"/);
  assert.match(source, /<h2 id="hp-cards-h">Credit Cards<\/h2>/);
  assert.ok(source.indexOf('class="dp-home-examples-list"') < source.indexOf('<details class="dp-home-example-notes">'));
  assert.match(source, /<a class="dp-home-example-review" href=\{example\.reviewHref\} aria-label=\{/);
  assert.match(source, /Read \$\{example\.card\.name\} review/);
  assert.equal((source.match(/<details\b[^>]*>/g) ?? []).length, 1);
  const notes = source.match(/<details class="dp-home-example-notes">([\s\S]*?)<\/details>/)?.[1];
  assert.match(notes ?? "", /<summary>Example terms and sources<\/summary>/);
  assert.match(notes ?? "", /example\.facts\.map[\s\S]*fact\.qualifier[\s\S]*dp-home-example-status[\s\S]*\{example\.check\}[\s\S]*cardFxFeeLabel\(example\.card\)[\s\S]*href=\{example\.sourceHref\}/);
  const collapsed = source.split("<style>")[0].replace(/<details\b[\s\S]*?<\/details>/, "");
  assert.doesNotMatch(collapsed, /example\.facts|example\.recordedLabel|example\.check|cardFxFeeLabel\(example\.card\)|example\.sourceHref/, "individual card claims should not crowd the closed quadrant");
  assert.equal((source.match(/\{example\.check\}/g) ?? []).length, 1);
  assert.doesNotMatch(source, /Why this example:|Revisit this example when:/);
  assert.match(notes ?? "", /href="\/cards\/finder\/"/);
  assert.match(notes ?? "", /\{compareHref && <a href=\{compareHref\}/);
  assert.match(source, /href="\/cards\/" class="dp-home-quadrant-action">All cards/);
  assert.match(source, /min-block-size: var\(--dp-ui-control, 44px\)/);
  assert.match(source, /:focus-visible/);
  assert.match(source, /\.dp-home-examples-list \{[^}]*grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)[^}]*aspect-ratio: 16 \/ 9/);
  assert.match(source, /\.dp-home-example-art img \{[^}]*position: absolute[^}]*object-fit: contain/);
  assert.match(source, /not a ranking or an approval decision/);
  assert.match(source, /examples.length/);
  assert.doesNotMatch(source, /Three selected|not rotated on a timer|var\(--line-soft\)/);
  assert.match(source, /No card examples are currently available/);
});

test("every selected source anchor is present in the shared review layout and has recorded sources", () => {
  const layout = readFileSync("src/layouts/CardReviewLayout.astro", "utf8");
  assert.match(layout, /id="card-review-sources"/);
  for (const example of selected()) assert.ok(example.card.sources.length > 0);
  assert.deepEqual(selectHomeCardExamples([]), []);
});
