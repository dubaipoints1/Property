import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parse } from "yaml";
import { bankCalculatorHref, publicConditionsHref, requestedBankOffer, salaryQualification } from "../../src/components/salaryOfferPresentation";

const read = (path: string) => readFileSync("src/" + path, "utf8");
function record(id: string) {
  const mdx = read(`content/salaryTransferOffers/${id}.mdx`);
  const { bank, sourceUrl, comparisonNote } = parse(mdx.split("---")[1]!);
  return { id, bankSlug: bank, sourceUrl, comparisonNote };
}
const dib = record("dib-xtra-2026");
const fab = record("fab-20-percent-2026");
const amana = record("fab-islamic-amana-2026");

test("direct bank calculator links carry only a public campaign; conditions never carry inputs", () => {
  const input = { ...dib, monthlySalary: 12345, products: ["credit_card"], stay: false };
  assert.equal(bankCalculatorHref([input]), "/salary-transfer/calculator/?compare=dib-xtra-2026");
  assert.equal(publicConditionsHref(input), "/salary-transfer/dib/");
  assert.equal(publicConditionsHref(fab), "/salary-transfer/fab/#fab-20-percent-2026");
  assert.equal(requestedBankOffer(new URLSearchParams("compare=" + dib.id), [dib, fab]), dib.id);
  assert.equal(requestedBankOffer(new URLSearchParams("st_band=aed-50000-plus"), [dib]), null);
});

test("missing, duplicate, source-held and reference-only targets cannot preselect another bank", () => {
  const drifted = { ...dib, sourceUrl: "https://example.com/changed" };
  for (const set of [[], [fab, amana], [amana], [drifted]]) {
    assert.equal(bankCalculatorHref(set), "/salary-transfer/calculator/?compare=all");
  }
  for (const query of ["compare=", "compare=all", "compare=bogus", "compare=" + dib.id,
    "compare=" + amana.id, "compare=" + fab.id + "&compare=" + fab.id]) {
    assert.equal(requestedBankOffer(new URLSearchParams(query), [fab, amana, drifted]), "all");
  }
  assert.equal(requestedBankOffer(new URLSearchParams("compare=" + dib.id), [fab]), "all");
});

test("compact warnings are pinned to the verified campaign and route", () => {
  assert.match(salaryQualification(dib)!, /Salary transfer alone does not qualify.*Covered Card or finance/);
  assert.match(salaryQualification(fab)!, /Illustrative total.*qualifying savings or new-card spending/);
  assert.equal(salaryQualification(amana), undefined);
  assert.equal(salaryQualification({ ...dib, bankSlug: "fab" }), undefined);
  assert.equal(salaryQualification({ ...fab, sourceUrl: "https://example.com/changed" }), undefined);
});

test("compact summaries identify combined rewards and additional conditions", () => {
  assert.match(salaryQualification(record("emirates-islamic-2026-oct-2027-mar"))!, /non-UAE nationals.*new eligible Covered Card.*spending/);
  assert.match(salaryQualification(record("hsbc-new-to-bank-2026-sep-dec"))!, /relationship-balance.*Global Money.*Emiratis/);
  assert.match(read("pages/banks/[slug].astro"), /salaryQualification\(o\) \|\| rules\?\.trackerExamples/);
});

test("bank and history links connect in both directions even when the archive is empty", () => {
  const route = read("pages/salary-transfer/[slug].astro");
  assert.match(route, /salary-transfer\/history\/\$\{props.bankId\}/);
  assert.match(route, /class="dp-offer-card" id=\{o.id\}/);
  assert.match(route, /bankCalculatorHref\(\[o\]\)/);
  assert.doesNotMatch(read("pages/banks/index.astro"), /Salary-transfer offer \+ bank hub/);
  const timeline = read("layouts/SalaryTransferHistoryLayout.astro");
  assert.match(timeline, /!e.archived && !e.reference && e.currentHref/);
  assert.match(timeline, /salary-transfer\/\$\{Astro.params.bank\}/);
  assert.match(timeline, /banks\/\$\{Astro.params.bank\}/);
  const tracker = read("components/islands/SalaryTransferTracker.tsx");
  assert.match(tracker, /class="dpst-history" href=\{.*salary-transfer\/history\//);
  assert.match(tracker, /Eligible Covered Card or finance required/);
});
