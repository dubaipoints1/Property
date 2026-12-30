import assert from 'node:assert/strict';
// Offline source-pin replay. No fetch, no typed product or verification write.
// ENBD recheck: pp. 1,2,3,5. Pin 333 spans lines 333–334; booster precedes “Q1 NNM retained through”.
// Key: primary source alias and public-reader line on 30 December. -b = second substring.
const pins = {
  "nmpdf:36": "up to 6% p.a.",
  "nmpdf:59": "0.25% on the",
  "nmpdf:351": "5 withdrawals per month",
  "nmpdf:333": "45 calendar days",
  "nmpdf:192": "45 calendar days",
  "nmpdf:161": "1.00% +5.00%",
  "we:65": "15% on flights and hotels, up to AED 350 per booking. Plus, get an AED 150",
  "hs:242": "24 months",
  "hs:237": "10 January 2027",
  "hs:241": "one flight discount and one hotel discount per campaign phase",
  "pp:563": "1 Plus Point = 0.75 AED. You must have a minimum of 500 Plus Points and a credit card outstanding of at least AED 375",
  "pp:575": "1 Plus Point = 1 AED. You must have a minimum of 100 points",
  "sc:529": "4 complimentary",
  "sc:530": "180 days",
  "sc:531": "AED 100 per ride",
  "sc:549": "3000 – 3301 & 4722",
  "duty:230": "10% cashback capped at a maximum of AED100",
  "duty:232": "180 calendar days",
  "duty:237": "3000, 3301 and 4722",
  "duty:230-b": "MCC) 5309",
  "ib:121": "7-day free cancellation",
  "ae:644": "One free date change"
};
const urls = {
  "nmpdf": "https://cdn.emiratesnbd.com/en/assets/file/plus_saver_6_NNM_2026.pdf",
  "we": "https://www.wego.ae/en/pages/visa-hsbc",
  "hs": "https://www.hsbc.ae/credit-cards/special-offers/wego-careem-save-up-to-aed500-with-wego-careem-15-12-2026/",
  "pp": "https://www.emiratesnbd.com/en/help-and-support/redeeming-plus-points",
  "sc": "https://www.sc.com/ae/credit-cards/journey/",
  "duty": "https://www.sc.com/ae/promotions/dutyfree-cashback/",
  "ib": "https://www.ihg.com/content/gb/en/deals/packages/buypoints",
  "ae": "https://www.emirates.com/ae/english/skywards/emirates-skywards-programme-rules/"
};
function numbers(key,n=1) {
  assert.ok(urls[key.split(':')[0]]);
  const a = pins[key].match(/\d+(?:\.\d+)?/g).map(Number);
  assert.equal(a.length,n,key);
  return a;
}
const [rate] = numbers('nmpdf:36'), [base, bonus] = numbers('nmpdf:161',2);
assert.equal(base + bonus,rate);
const [booster] = numbers('nmpdf:59'), [limit] = numbers('nmpdf:351'), [days] = numbers('nmpdf:333');
assert.equal(days,numbers('nmpdf:192')[0]);
const [discount, cap, wallet] = numbers('we:65',3), [months] = numbers('hs:242');
assert.match(pins['hs:241'],/^one flight discount and one hotel discount per campaign phase$/);
const quote = 1000; // hypothetical fare, not observed inventory
const saving = Math.min(quote*discount/100,cap);
const [unit,cash,points,minBill]=numbers('pp:563',4),[eduUnit,education,minPoints]=numbers('pp:575',3);
const cc = points*cash/unit, school = points*education/eduUnit;
assert.ok(points>=minPoints && cc>=minBill && school>cc);
const [rides]=numbers('sc:529'),[lookback]=numbers('sc:530'),[rideCap]=numbers('sc:531'),[pct,statementCap]=numbers('duty:230',2);
assert.equal(lookback,numbers('duty:232')[0]);
const [low,high,agency]=numbers('sc:549',3),[merchant]=numbers('duty:230-b');
assert.deepEqual(numbers('duty:237',3),[low,high,agency]);
const [cancel]=numbers('ib:121'); assert.match(pins['ae:644'],/^One free date change$/);
console.log(JSON.stringify({rate,booster,limit,days,discount,cap,wallet,months,until:pins['hs:237'],quote,saving,pay:quote-saving,points,minBill,minPoints,cc,school,diff:school-cc,rides,lookback,rideCap,pct,statementCap,low,high,agency,merchant,cancel}));
