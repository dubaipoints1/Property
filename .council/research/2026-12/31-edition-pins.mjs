// Offline replay of source pins read on 31 December 2026. Source order in
// the articles; see 2026-12-31-edition.md for document hashes and scope.
// D = PDF extraction of the dirham glyph. Never writes product records.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const pins = {
  "adcb:L11@P0": "1.5% 1.25%",
  "adcb:L12@P0": "1.5% 0.25%",
  "adcb:L18@P0": "10% cashback",
  "adcb:L20@P0": "D1,500",
  "adcb:L23@P0": "D5,000",
  "accor:L64": "The 20% discount applies to the flexible rate",
  "ar:L15": "6E1328 DXB1230 – 1750CNN 32Q x246",
  "ar:L18": "6E1384 DXB1230 – 1755LKO 32Q 246",
  "ek:L564": "at least 48 hours prior to making a booking/redemption",
  "ihg:L267": "Qualifying Rate of at least $30 USD per night",
  "adcb:L14@P0": "5%"
};
const rates = (key) => [...pins[key].matchAll(/(\d+(?:\.\d+)?)%/g)].map(m => Number(m[1]));
const dirhams = key => Number(pins[key].match(/^D(\d{1,3},\d{3})$/)[1].replace(",", ""));
const [base, other] = rates("adcb:L11@P0");
const [old, supermarket] = rates("adcb:L12@P0");
assert.equal(base, old);
const [digital] = rates("adcb:L14@P0");
const [travel] = rates("adcb:L18@P0");
const minimum = dirhams("adcb:L23@P0");
const cap = dirhams("adcb:L20@P0");
const example = 1000; // Assumed eligible supermarket slice, not an issuer condition.
const aed = x => "AED " + x.toLocaleString("en-US");
const [mobile] = rates("accor:L64");
const hours = Number(pins["ek:L564"].match(/(\d+) hours/)[1]);
const floor = Number(pins["ihg:L267"].match(/\$(\d+) USD/)[1]);
const routes = [
  "src/content/news/adcb-traveller-cashback-supermarkets-march-2027.mdx",
  "src/content/news/accor-mobile-flexible-rate-uae-hotels-may-2027.mdx",
  "src/content/news/indigo-dubai-kannur-lucknow-january-2027-schedule.mdx",
  "src/content/guides/emirates-nbd-plus-points-replace-transfer-cancel.mdx",
  "src/content/guides/emirates-skywards-book-classic-reward-for-someone-else.mdx",
  "src/content/guides/conference-hotel-points-master-bill-ihg-marriott-uae.mdx"
];
const verify = (i, terms) => {
  const prose = readFileSync(routes[i],"utf8").split("---\n").at(-1);
  for (const term of terms) assert.ok(prose.includes(term), routes[i] + ": " + term);
};
verify(0, [[old,other,supermarket,digital,travel].map(n => n+"%"),[minimum,cap,example,example*old/100].map(aed),"AED " + (example*supermarket/100).toFixed(2)].flat());
verify(1, [mobile+"%"]);
verify(4, [hours+" hours"]);
verify(5, ["USD "+floor+" per night"]);
for (const k of ["ar:L15", "ar:L18"]) {
  const [, flight, depart, arrive] = pins[k].match(/^(6E\d+) DXB(\d{4}) – (\d{4})/);
  const pm = hhmm => (Number(hhmm.slice(0,2))%12 || 12) + "." + hhmm.slice(2) + "pm";
  verify(2,[flight,pm(depart),pm(arrive)]);
}
console.log("31 December: pinned figures and examples match.");
