import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { isDealLiveAt } from "../../src/lib/dealWindow.mjs";
import { pins, parseAttraction, source } from "../../scripts/scrape/jan-deals-citi.mjs";

const read = (slug: string) => readFileSync(new URL("../../src/content/deals/" + slug + ".mdx", import.meta.url), "utf8");

for (const receipt of pins) {
  test(receipt.slug + ": Citi counter-only offer and issuer deadline", () => {
    const page = read(receipt.slug);
    const { discount, expiresOn, deadline, ticket } = parseAttraction(receipt.pin);
    assert.ok(page.includes('offerSource: "' + source + '"'));
    assert.ok(page.includes("expiresOn: " + expiresOn + "\n"));
    assert.ok(page.includes("**" + deadline + "**"));
    assert.ok(page.includes(discount + "% off"));
    assert.match(page, /counter/);
    assert.doesNotMatch(page, /^promoCode:/m);
    if (ticket.includes("General Admission")) {
      assert.match(ticket, /rack rate \(1\+4 Family Members\)/);
      assert.match(page, /one cardholder plus four family members/);
      assert.match(page, /credit or debit card/);
      assert.match(page, /cannot use this offer online/);
    } else {
      assert.match(page, /Citi Ultima and Prestige credit cards/);
      assert.match(page, /public holidays/i);
      assert.match(page, /online booking/i);
      if (ticket.includes("Toddler")) assert.match(page, /Toddler, Economy and Adult/);
    }
    const end = Date.parse(expiresOn + "T23:59:59.999+04:00");
    assert.equal(isDealLiveAt({ expiresOn: new Date(expiresOn) }, end), true);
    assert.equal(isDealLiveAt({ expiresOn: new Date(expiresOn) }, end + 1), false);
  });
}

test("Citi parser rejects malformed or concatenated terms", () => {
  const pin = pins[0].pin;
  assert.throws(() => parseAttraction(pin + " " + pin));
  assert.throws(() => parseAttraction(pin.replace(/\d\d\/\d\d\//, "02/31/")));
  assert.throws(() => parseAttraction(pin.replace("%", "")));
});

test("wallet exclusions and fare basis survive the January update", () => {
  const adib = read("adib-careem-food-30pct");
  assert.match(adib, /Apple Pay and Samsung Pay are excluded/);
  assert.doesNotMatch(adib, /full list is in/);
  const trip = read("enbd-tripcom-mastercard-20pct");
  assert.match(trip, /base fare of a return flight/);
  assert.match(trip, /Saudi Arabia/);
  assert.match(trip, /Do not count on a January reset/);
  assert.doesNotMatch(trip, /fixed AED|times a year|we have not read/);
});
