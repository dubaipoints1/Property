// Offline evidence check, not a live scrape or an eligibility decision.
// node --import tsx scripts/scrape/pm-finder-replay.mts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseMinSalary, parseSourceAED } from "./_lib.ts";
import { finderSalaryPins } from "../../src/lib/finderSalaryPins.ts";
import { getActiveCards } from "../../src/lib/cardsData.ts";
import { finderReferenceMinimum } from "../../src/scripts/cardFinder.mjs";

const read = (file: string) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
// Inspect the public model, never the withheld placeholder in the raw file.
const cards = Object.fromEntries(getActiveCards().map(card => [card.slug, card]));
const { rows, hsbcKfs } = read("../../.council/research/2027-01/pm-finder-pins.json");
const checked = new Set<string>();
const kfsNames = new Map([
  ["hsbc-cash-plus", "HSBC Cash+ Credit Card"],
  ["hsbc-skywards-infinite", "HSBC Emirates Skywards Infinite Credit Card"],
]);
const counts = { enbd: 0, hsbc: 0 };
for (const r of rows) {
  const { slug, income, sourceUrl } = r;
  const card = cards[slug];
  const prior = finderSalaryPins[slug];
  assert(card && prior && !checked.has(slug), slug);
  checked.add(slug);
  assert.equal(sourceUrl, prior.sourceUrl, slug);
  assert.equal(income, prior.rawText, slug);
  const canonical = slug === "emirates-nbd-skywards-infinite"
    ? sourceUrl.replace(/\?source=quick-search$/, "") : sourceUrl;
  assert(card.sources.includes(canonical), slug);
  assert(r.incomeLines.length && r.incomeLines.every(Number.isSafeInteger), slug);
  assert(Number.isSafeInteger(r.documentsLine), slug);
  const salary = card.eligibility.minSalary;
  assert(Number.isSafeInteger(salary) && salary > 0, slug);
  if (card.bank === "emirates-nbd") {
    assert(sourceUrl.startsWith("https://www.emiratesnbd.com/en/cards/credit-cards/"), slug);
    assert.match(income, /^Minimum salary: AED \d{1,3}(?:,\d{3})+$/);
    assert.equal(parseMinSalary(income), salary, slug);
    const noon = slug === "emirates-nbd-noon-one";
    assert.equal(r.hold, noon ? "iban" : "transfer");
    assert.equal(r.documents, noon ? "Your salary account’s IBAN number" : "Latest salary certificate for salaried individuals");
    assert.equal(card._provenance["eligibility.salaryTransferRequired"], "needs-review", slug);
    assert.equal(card.eligibility.salaryTransferRequired, null, slug);
    counts.enbd++;
  } else {
    assert.equal(card.bank, "hsbc");
    assert(sourceUrl.startsWith("https://www.hsbc.ae/credit-cards/products/"), slug);
    const token = income.match(/^  \* [Ee]arn at least (AED \d{1,3}(?:,\d{3})+) a month$/);
    assert(token, slug);
    assert.equal(parseSourceAED(token[1]), salary, slug);
    // Official PDF reader returns the bilingual page in reverse word order.
    // Require the product header, then its immediately adjacent income line.
    const [title, line] = r.kfsLines;
    const heading = title.match(/^L(\d+)@P0: (.+)$/);
    const amount = line.match(/^L(\d+)@P0: \.account bank a open to need not do You (\d{1,3}(?:,\d{3})+)\. (AED) of salary monthly minimum a need ll’you (?:-Requirement|– requirement) Income$/);
    assert(heading && amount, slug);
    assert.equal(Number(amount[1]), Number(heading[1]) + 1);
    const scope = kfsNames.get(slug);
    assert(scope && heading[2] === scope.split(" ").reverse().join(" ").replace("Cash+", "+Cash"), slug);
    assert.equal(parseSourceAED(amount[3] + " " + amount[2]), salary, slug);
    const pins = card._fieldEvidence.eligibility.filter((p: any) =>
      p.sourceUrl === hsbcKfs && p.productScope === scope && p.parserId === "hsbc/kfs-named-salary/v1");
    assert.equal(pins.length, 1, slug);
    assert.equal(parseMinSalary(pins[0].rawText), salary, slug);
    assert.equal(r.hold, "employment");
    assert.match(r.documents, /^a salary certificate from your employer issued in the last month$/i);
    assert.equal(card._provenance["eligibility.employmentTypes"], "needs-review", slug);
    counts.hsbc++;
  }
}
assert.deepEqual(counts, { enbd: 25, hsbc: 2 });
assert.deepEqual(checked, new Set(Object.values(cards)
  .filter(card => finderReferenceMinimum(card) !== undefined).map(card => card.slug)));
console.log("27/27 product minima match stored pins and catalogue; 2/2 named HSBC KFS checks match. Other conditions remain unresolved.");
