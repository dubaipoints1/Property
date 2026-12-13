import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parse } from "yaml";
import { isDealLiveAt } from "../../src/lib/dealWindow.mjs";

const source = (file: string) => readFileSync(new URL(`../../src/${file}`, import.meta.url), "utf8");

test("the unconfirmed FAB Amazon Now campaign is a historical record, not a live deal", () => {
  const mdx = source("content/deals/fab-amazon-now-weekend-25pct.mdx");
  const data = parse(mdx.match(/^---\n([\s\S]*?)\n---/)![1]!);
  assert.equal(data.lastVerified, "2026-10-19");
  assert.equal(data.expiresOn, "2026-12-31");
  assert.equal(data.archived, true);
  assert.equal(isDealLiveAt({ ...data, expiresOn: new Date(data.expiresOn) }, Date.parse("2026-12-13T06:00:00Z")), false);
  assert.equal(data.promoCode, undefined);
  assert.equal(data.offerSource, undefined);
  assert.match(mdx, /could not reconfirm the Amazon Now promotion/);
  assert.match(mdx, /browse current deals\]\(\/deals\/\)/);
});

test("the early salary-switch eligibility warning is tied to the exact DIB XTRA offer", () => {
  const route = source("pages/salary-transfer/[slug].astro");
  assert.match(route, /props\.bankId === "dib"\s*\? bankOffers\.find\(\(offer\) => offer\.id === "dib-xtra-2026"\)/);
  const warning = route.indexOf("data-dib-eligibility");
  assert.ok(warning > route.indexOf("<h1") && warning < route.indexOf("<SalaryTransferTimeline"));
  assert.match(route, /Read the DIB campaign terms<\/a> · <a href="\/salary-transfer\/">Compare listed salary offers/);
});

test("the refreshed guides separate tool handoffs from personal rates and entitlements", () => {
  const rent = source("content/guides/pay-rent-credit-card-uae-2026.mdx");
  const lounges = source("content/guides/uae-airport-lounges-card-access-2026.mdx");
  assert.match(rent, /does not include provider fees or estimate rewards on rent/);
  assert.match(rent, /help\.propertyfinder\.ae/);
  assert.match(rent, /late or missed instalments can affect your credit record/);
  assert.match(lounges, /Neither tool confirms lounge entry/);
  assert.match(lounges, /en\.dragonpass\.com\.cn\/lounge\/101906/);
  assert.match(lounges, /not a guarantee for your card/);
});
