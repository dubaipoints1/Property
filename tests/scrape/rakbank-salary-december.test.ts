import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parse } from "yaml";
import { parseRakbankDecemberSalary } from "../../scripts/scrape/_rakbank-salary-december.ts";
import { scoreOffer } from "../../src/lib/salaryTransfer.ts";
import { salaryOfferLowerBandQualification } from "../../src/lib/salaryTransferRules.ts";
import { salaryOfferWindow } from "../../src/lib/salaryTransferWindow.ts";

const receipt = JSON.parse(readFileSync(new URL("./fixtures/2026-12-05-rakbank-salary-december.json", import.meta.url), "utf8"));
const read = (folder: string, id: string) => parse(readFileSync(
  new URL(`../../src/content/${folder}/${id}.mdx`, import.meta.url), "utf8").match(/^---\r?\n([\s\S]+?)\r?\n---/)![1]);
const row = read("salaryTransferOffers", "rakbank-dec-2026");
const nov = read("salaryTransferOfferHistory", "rakbank-nov-2026");

test("December matches the named bilingual conventional terms, not earlier editions", () => {
  const p = parseRakbankDecemberSalary(receipt);
  assert.ok(p);
  for (const field of ["sourceUrl", "lastVerified", "validFrom", "validUntil", "tenureMonths"] as const) assert.equal(row[field], p[field]);
  const [low, ...bands] = p.salaryBands;
  assert.deepEqual(row.salaryBands, [{
    ...low, components: [{ label: "Restricted payroll tier", amount: low.rewardAmount, requires: "RAKempower Payroll or RAKmore enrolment" }],
  }, ...bands]);
  assert.equal(row.sharia, false);
  assert.equal(row.creditCardRequired, false);
  assert.deepEqual(row.additionalProductsRequired, []);
  assert.ok(row.requirements[0].includes(`within ${p.firstSalaryDaysForNew} days of opening`));
  assert.ok(row.requirements.some((requirement: string) => requirement.includes("paid only to your first eligible account, which must stay in good standing through payment")));
  assert.ok(row.clawbackTerms.includes(`within ${p.payoutDays} days of the later`));
  assert.ok(row.clawbackTerms.includes(`${p.disputeDays} calendar days from`));
  assert.equal(nov.archived, true);
  assert.equal(nov.validUntil, "2026-11-30");
  assert.notEqual(nov.lastVerified, row.lastVerified, "historical record is not falsely reverified");
  assert.notEqual(nov.sourceUrl, row.sourceUrl);
});

test("wrong edition and altered source bytes, rows or Arabic bounds fail closed", () => {
  for (const mutation of [
    { ...receipt, id: "rakbank-nov-2026" },
    { ...receipt, sourceUrl: nov.sourceUrl },
    { ...receipt, pdfSha256: "0".repeat(64) },
    { ...receipt, layoutTextSha256: "0".repeat(64) },
    { ...receipt, excerpts: receipt.excerpts.map((e: { line: number; text: string }) => e.line === 80 ? { ...e, text: e.text.replace(/49,999(?= ‫)/, "40,999") } : e) },
    { ...receipt, excerpts: receipt.excerpts.map((e: { line: number; text: string }) => e.line === 89 ? { ...e, line: 90 } : e) },
  ]) assert.equal(parseRakbankDecemberSalary(mutation), null);
});

test("December has Dubai midnight boundaries and the restricted payroll tier is not priced", () => {
  const window = (iso: string) => salaryOfferWindow({
    ...row, validFrom: new Date(row.validFrom), validUntil: new Date(row.validUntil),
  }, new Date(iso));
  assert.equal(window("2026-11-30T19:59:59Z"), "upcoming");
  assert.equal(window("2026-11-30T20:00:00Z"), "live");
  assert.equal(window("2026-12-31T19:59:59Z"), "live");
  assert.equal(window("2026-12-31T20:00:00Z"), "lapsed");
  const offer = { ...row, id: "rakbank-dec-2026", bankSlug: row.bank, bankName: "RAKBANK" };
  assert.match(salaryOfferLowerBandQualification(offer) ?? "", /restricted payroll tier/);
  assert.equal(scoreOffer(offer, {
    monthlySalary: 6000, willStay12Months: true, willingProducts: [], shariaOnly: false, cashOnly: true,
  }).rawRewardAED, 0);
});
