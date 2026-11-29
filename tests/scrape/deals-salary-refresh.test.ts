import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import fixture from "./fixtures/2026-11-29-deals-salary-refresh.json";
import { isDealLiveAt } from "../../src/lib/dealWindow.mjs";
import { getSalaryOfferRules, salaryOfferComparisonNote } from "../../src/lib/salaryTransferRules.ts";

const read = (page: string) => readFileSync(new URL(`../../src/content/${page}.mdx`, import.meta.url), "utf8");
const captures = (pins: string[], pattern: RegExp) => {
  const matches = pins.flatMap(pin => { const m = pattern.exec(pin); return m ? [m.slice(1)] : []; });
  assert.equal(matches.length, 1, `missing or repeated source pin: ${pattern}`);
  return matches[0];
};
const date = (year: string, month: string, day: string) =>
  `${year}-${({ Dec: "12", December: "12" } as Record<string, string>)[month]}-${day.padStart(2, "0")}`;
const frontmatterValue = (mdx: string, key: string) => {
  const m = new RegExp("^" + key + ': "?([^"\\n]+)"?$', "m").exec(mdx);
  assert.ok(m, key);
  return m[1];
};

test("DIB's offer matches named code, amount, date and single-card weekend exclusions", () => {
  const mdx = read("deals/dib-talabat-weekend-dib25");
  const [percent] = captures(fixture.dib.pins, /^(\d+)% off on talabat orders$/);
  const [minimum] = captures(fixture.dib.pins, /^minimum order value is (\d+) AED$/);
  const [maximum] = captures(fixture.dib.pins, /^AED (\d+) per order$/);
  const [code] = captures(fixture.dib.pins, /^Promo code ([A-Z\d]+)$/);
  const [month, day, year] = captures(fixture.dib.pins, /^October \d+ and (December) (\d+), (\d{4})$/);
  const end = date(year, month, day);
  assert.equal(frontmatterValue(mdx, "expiresOn"), end);
  assert.equal(frontmatterValue(mdx, "promoCode"), code);
  assert.equal(frontmatterValue(mdx, "promoCodeSource"), fixture.dib.url);
  assert.match(mdx, new RegExp(`${percent}% off`));
  assert.match(mdx, new RegExp(`AED ${minimum}[^\\n]*capped at \\*\\*AED ${maximum}`));
  for (const pattern of [/once per cardholder per/i, /Corporate\s+cards/, /Apple Pay/, /Samsung Pay/, /splitting/, /not discounted/]) assert.match(mdx, pattern);
  assert.equal(isDealLiveAt({ expiresOn: new Date(end) }, Date.parse("2026-12-20T23:59:59+04:00")), true);
  assert.equal(isDealLiveAt({ expiresOn: new Date(end) }, Date.parse("2026-12-21T00:00:00+04:00")), false);
});

test("Citi dnata keeps its source-pinned code and deadline, with no Paris quote", () => {
  const mdx = read("deals/citi-dnata-travel-5pct-citibank");
  const [day, month, year] = captures(fixture.citiDnata.pins, /^(\d+)\^\{th\} (Dec) (\d{4})$/);
  const [code] = captures(fixture.citiDnata.pins, /^promo code ([A-Z]+)$/);
  assert.equal(frontmatterValue(mdx, "expiresOn"), date(year, month, day));
  assert.equal(frontmatterValue(mdx, "promoCode"), code);
  assert.equal(frontmatterValue(mdx, "promoCodeSource"), fixture.citiDnata.url);
  assert.ok(mdx.includes(fixture.citiDnata.pins[0].replace(", and ", " and ")));
  assert.doesNotMatch(mdx, /\| Paris|3,850|192\.50/);
});

test("Citi resort offer uses the flexible rate, guarantee and single published deadline", () => {
  const mdx = read("deals/citi-intercontinental-rak-flexible-rate");
  const [percent] = captures(fixture.citiHotel.pins, /^(\d+)% Off$/);
  const [month, day, year] = captures(fixture.citiHotel.pins, /^(December) (\d+), (\d{4})$/);
  assert.equal(frontmatterValue(mdx, "expiresOn"), date(year, month, day));
  assert.equal(frontmatterValue(mdx, "offerSource"), fixture.citiHotel.url);
  assert.match(mdx, new RegExp(`${percent}% off the best flexible rate with breakfast`));
  assert.match(mdx, /guarantee the room in advance/);
  assert.match(mdx, /does not list\s+a separate last night/);
  assert.doesNotMatch(mdx, /^promoCode:/m);
});

test("HSBC's source-bound account advisory cannot alter shared comparison or bank-hub aggregation", () => {
  const mdx = read("salaryTransferOffers/hsbc-new-to-bank-2026-sep-dec");
  const [premier, premierMonths] = captures(fixture.hsbcPremier.pins, /AED ([\d,]+) \(or equivalent\) within (\d+) months/);
  const [advance] = captures(fixture.hsbcAdvance.pins, /⃃([\d,]+)$/);
  const [advanceMonths] = captures(fixture.hsbcAdvance.pins, /Within (\d+) months/);
  assert.match(mdx, new RegExp(`AED ${premier} relationship balance within ${premierMonths} months`));
  assert.match(mdx, new RegExp(`AED ${advance} Total Relationship Balance within ${advanceMonths} months`));
  assert.match(mdx, /not extra upfront\s+deposits that earn the promotion/);
  assert.ok(mdx.includes(fixture.hsbcPremier.url) && mdx.includes(fixture.hsbcAdvance.url));
  const campaign = { id: "hsbc-new-to-bank-2026-sep-dec", bankSlug: "hsbc",
    sourceUrl: frontmatterValue(mdx, "sourceUrl"), comparisonNote: undefined };
  const example = { rewardAmount: 750 };
  assert.match(getSalaryOfferRules(campaign)?.accountEligibilityNote ?? "", /relationship-balance rules/);
  assert.equal(getSalaryOfferRules({ ...campaign, sourceUrl: fixture.hsbcPremier.url }), undefined);
  assert.equal(salaryOfferComparisonNote(campaign, example), undefined);
  // Changes in prose must not change the existing campaign's typed terms.
  const yaml = mdx.split("---")[1];
  assert.equal(createHash("sha256").update(yaml).digest("hex"), "ccb2ae2c6d035fa1ec4175414323dd5464ecb67d0d0e3140cba8037d7b45009e");
});
