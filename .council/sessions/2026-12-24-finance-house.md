# Finance House — 24 December 2026

## Decision proposed for Council

Add only roster ID 41, Finance House Mastercard Platinum, as a manually maintained primary annual fee profile. No change to existing card data, analytics, automated collections or application routing. New issuer hub, salary-offer review pending, no matching on a salary threshold. No inferred card artwork or bank mark. Not release approval.

The [Platinum product](https://www.financehouse.ae/en/personal-finance/credit-cards/platinumcreditcard/) names the network and invites applications. [Forms & Downloads](https://www.financehouse.ae/en/help-center/forms-downloads/) links the [Platinum KFS](https://www.financehouse.ae/wp-content/uploads/2026/06/Platinum-Key-Fact-Statement-v2.4.cleaned.pdf); check page one against the [Platinum tariff tab](https://www.financehouse.ae/en/help-center/new-schedule-of-fees-and-charges-2/). Both state charges before VAT; free registration and primary annual membership stay free. No separate joining, borrowing, FX, salary, referral, welcome or rewards figures imported.

## Hold ID 42

[CartNet](https://www.financehouse.ae/en/personal-finance/credit-cards/cartnet-card/) and the [current CartNet KFS](https://www.financehouse.ae/wp-content/uploads/2026/06/Cartnet-Key-Fact-Statement-v2.2.pdf) show free annual membership, as does the CartNet tariff tab. A [second issuer page headed CartNet Credit Card](https://www.financehouse.ae/en/personal-finance/credit-cards/titanium-credit-card/) instead lists a first-year concession with a subsequent fee in both principal annual fee rows. The two pages also give different salary criteria and mix Titanium and CartNet names. The KFS calls the product CartNet Platinum. Do not conflate any of these with standalone Platinum. Business and Real Estate Editor to obtain consistent current issuer identification, salary and annual pricing before reopening.

## Replay

- Original issuer body and representation hashes, captures and exact excerpts: `tests/scrape/fixtures/2026-12-finance-house-platinum.json`. Poppler layout extraction checked against the first-page render. Pinned parser and source register: `scripts/scrape/_finance-house-platinum.ts`, `scripts/scrape/manual-primary.registry.json`.
- `node scripts/ci/check-card-source-coverage.mjs`: 178 records, no structural errors, route document gaps or age warnings. Candidate reconciliation: 159 currently marketed, no conflicts. 27 remain out of the 33-case register after the preceding five and this proposed one.
- 51 passed, 0 failed: `node --import tsx --test tests/scrape/finance-house-platinum.test.ts tests/scrape/config-coverage.test.ts tests/ci/card-source-coverage.test.ts tests/monitor/card-coverage.test.ts tests/images/content-coverage.test.ts tests/images/card-art-provenance.test.ts tests/content/salary-transfer-coverage.test.ts tests/content/bank-source-holds.test.ts tests/cards/fee-index.test.ts`. Hosted checks, independent Council and deployment remain separate.
