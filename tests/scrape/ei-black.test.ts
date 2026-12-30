import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { parseEiBlack } from "../../scripts/scrape/_ei-black.ts";
import { parseSourceAED } from "../../scripts/scrape/_lib.ts";
import fixture from "./fixtures/2026-12-ei-black.json";
import { readFileSync } from "node:fs";
import records from "../../src/data/cards.json";
import registry from "../../scripts/scrape/manual-primary.registry.json";
import { getCardData } from "../../src/lib/cardsData.ts";
import { hasUsableSalaryMinimum } from "../../src/lib/cardEligibility.ts";
import { calculatorRankingModel } from "../../src/lib/calculatorCardPayload.ts";

const slug = "emirates-islamic-skywards-black";
const { sources } = fixture;

test("catalogue and review keep the non-fast-track fee distinct from conditional Gold charges", () => {
  const parsed = parseEiBlack(sources, slug)!;
  const card = getCardData(slug)!;
  const record = records[slug];
  assert.equal(card.name, parsed.name);
  assert.equal(card.network, parsed.network);
  assert.equal(card.annualFee.amount, parsed.pricing.withoutFastTrack);
  assert.equal(card.standardFeeConditions, "standard-only");
  assert.equal(card.vatPolicy, parsed.vatPolicy);
  assert.equal(record.lastVerified, parsed.capturedDate);
  assert.deepEqual(record._fieldEvidence, parsed.evidence);
  assert.deepEqual(record.sources, parsed.sources);
  assert.deepEqual(registry.cards.find(row => row.slug === slug)?.sourceFixtureIds, parsed.ids);
  assert.equal(hasUsableSalaryMinimum(card), false);
  assert.equal(calculatorRankingModel(card), null);
  assert.equal(card.fxFee, null);
  assert.equal(Object.hasOwn(record, "welcomeBonus"), false);
  assert.match(String(card.welcomeBonus), /pending source review/);
  assert.equal(card.joiningFee, undefined);
  assert.equal(card.applyUrl, undefined);
  assert.equal(card.kfsUrl, undefined);
  assert.deepEqual(card.sources, []);
  const review = readFileSync("src/content/cards/" + slug + ".mdx", "utf8");
  const gold = parsed.pricing.withFastTrack;
  assert.deepEqual([...review.matchAll(/AED ([\d,]+)/g)].map(m=>parseSourceAED(m[0])),
    [gold.onIssuance, gold.onQualification, gold.total]);
});
const sha = (text: string) => createHash("sha256").update(text).digest("hex");

test("Skywards Black primary membership: do not charge the Gold total to all readers", () => {
  const card = parseEiBlack(sources, slug);
  assert.ok(card);
  assert.equal(card.name, "Emirates Islamic Skywards Black Credit Card (without Gold fast track)");
  assert.equal(card.standardFeeConditions, "standard-only");
  assert.equal(card.network, "Visa");
  assert.equal(card.vatPolicy, "inclusive");
  assert.equal(card.capturedDate, "2026-12-30");
  assert.deepEqual(card.sources, [
    "https://www.emiratesislamic.ae/en/Cards/credit-cards/skywards-black-credit-card",
    "https://www.emiratesislamic.ae/en/key-information/kfs-credit-cards",
    "https://www.emiratesislamic.ae/en/soc/cards",
  ]);
  // Read the four labelled AED tokens independently, without supplying prices.
  const line = sources.find(s => s.id === "options")!.text.replaceAll("&nbsp;", " ");
  const labelled = (pattern: RegExp) => parseSourceAED(line.match(pattern)?.[1] ?? "");
  const { withoutFastTrack, withFastTrack } = card.pricing;
  assert.equal(card.fee, withoutFastTrack);
  assert.equal(withoutFastTrack, labelled(/Without fast track to Gold tier - (AED [\d,]+)/));
  assert.equal(withFastTrack.total, labelled(/With fast track to Gold tier - (AED [\d,]+)/));
  assert.equal(withFastTrack.onIssuance, labelled(/(AED [\d,]+) charged on card issuance/));
  assert.equal(withFastTrack.onQualification, labelled(/(AED [\d,]+) charged on Skywards Gold tier qualification/));
  assert.equal(withFastTrack.onIssuance, withoutFastTrack);
  assert.equal(withFastTrack.total, withFastTrack.onIssuance + withFastTrack.onQualification);
  assert.ok(withFastTrack.total > card.fee && card.fee > 0);
  assert.deepEqual(Object.keys(card.evidence).sort(), ["annualFee", "name", "network"]);
  for (const field of ["fxFee","eligibility","welcomeBonus","applyUrl","joiningFee","earnRates"]) {
    assert.equal(Object.hasOwn(card, field), false, field);
  }
});

test("all pins replay the same exact UTF-8 slices, issuer URLs, offsets, VAT and dates", () => {
  const card = parseEiBlack(sources, slug)!;
  const pins = Object.values(card.evidence).flat();
  assert.deepEqual(card.ids, sources.map(s => s.id));
  assert.equal(new Set(card.ids).size, sources.length);
  assert.equal(pins.length, sources.length);
  for (const s of sources) {
    const matches = pins.filter(p => p.sourceUrl === s.url && p.firstLine === s.firstLine);
    assert.equal(matches.length, 1, s.id);
    const [p] = matches;
    assert.equal(p.productScope, card.name);
    assert.equal(p.rawText, s.text);
    assert.equal(p.rawTextSha256, sha(s.text));
    assert.equal(p.capturedAt, s.capturedAt);
    assert.equal(p.sourceBodySha256, s.sourceBodySha256);
    assert.equal(p.sourceTextSha256, s.sourceBodySha256);
    assert.equal(p.lastLine, p.firstLine + s.text.split("\n").length - 1);
    assert.equal(p.sourceStartByte, s.sourceStartByte);
    assert.equal(p.sourceEndByte, s.sourceStartByte + Buffer.byteLength(s.text));
    assert.equal(p.sourceExtraction, "http-decoded-html-excerpt");
    assert.doesNotMatch(s.text, /<!--|-->/);
    if (["kfsVat","tariffVat","fees","options","components"].includes(s.id)) assert.equal(p.vatTreatment, "inclusive");
  }
});

test("no tier inheritance, missing, reordered, added or duplicate source", () => {
  for (const suffix of ["skywards-infinite", "skywards-signature", "skywards-black-metal", "flex", "etihad-guest-premium"]) {
    assert.equal(parseEiBlack(sources, "emirates-islamic-" + suffix), null);
  }
  for (const rows of [[], sources.slice(1), [...sources].reverse(), [...sources, sources[0]]]) {
    assert.equal(parseEiBlack(rows, slug), null);
  }
});

test("reject changes to active tier, CTA, conditions, fee units and totals even after local rehash", () => {
  const changes = [
    ["product", "Skywards Black", "Skywards Infinite"],
    ["network", "Visa Infinite", "Visa Signature"],
    ["invitation", "Apply Now", "Learn more"],
    ["columns", "Skywards Infinite", "Skywards Black"],
    ["fees", "*</p>", "</p>"],
    ["components", "Gold Tier Fee AED", "Gold Tier Fee USD"],
    ["options", "qualification", "enrolment"],
    ["options", "Without fast track", "With fast track"],
    ["options", "AED&nbsp;", "USD&nbsp;"],
    ["scope", "Profit based", "Fee based"],
    ["header", "Annual Membership", "Supplementary"],
    ["boundary", "Fee based", "Profit based"],
    ["tariffVat", "inclusive", "exclusive"],
    ["kfsVat", "inclusive", "exclusive"],
  ];
  for (const [id, from, to] of changes) {
    const src = sources.find(s => s.id === id)!;
    const text = src.text.replace(from, to);
    assert.notEqual(text, src.text, id);
    const changed = sources.map(s => s === src ? { ...s, text, fixtureTextSha256: sha(text) } : s);
    assert.equal(parseEiBlack(changed, slug), null, id);
  }
});

test("a different receipt, body, path or position is not the reviewed snapshot", () => {
  for (const s of sources) {
    for (const patch of [
      {url: s.url + "/other"}, {captureRun: ""}, {capturedAt: "2026-12-31T00:00:00.000Z"},
      {sourceBodySha256: sha(s.text)}, {sourceTextSha256: sha(s.text)},
      {firstLine: s.firstLine + 1}, {sourceStartByte: s.sourceStartByte + 1},
    ]) {
      assert.equal(parseEiBlack(sources.map(r => r === s ? {...s, ...patch} : r), slug), null, s.id);
    }
  }
});
