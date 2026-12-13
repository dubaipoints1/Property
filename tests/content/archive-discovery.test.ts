import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { parse } from "yaml";
import { hasCurrentApplicationProfile } from "../../src/lib/cardAvailability";
import { isDealLiveAt } from "../../src/lib/dealWindow.mjs";

const read = (path: string) => readFileSync("src/" + path, "utf8");

test("closed date-only archive stays outside the current directory, filters and Pagefind", () => {
  const page = read("pages/deals/index.astro");
  const archive = page.match(/<details class="dp-deal-archive" data-pagefind-ignore>[\s\S]*?<\/details>/)?.[0];
  assert.ok(archive);
  assert.ok(page.indexOf(archive) > page.lastIndexOf("</aside>"));
  assert.match(page, /const liveDeals = await getLiveDeals\(todayMs\);/);
  assert.match(page, /getCollection\("deals", \(d\) => d.data.archived && d.data.publishedAt.getTime\(\) <= todayMs\)/);
  assert.match(archive, /<summary>Archived deals \(\{archive.length\}\)<\/summary>/);
  assert.match(archive, /historical records, not current offers/);
  assert.match(archive, /archive\.map\(\(record\)/);
  assert.ok(archive.includes('href={`/deals/${record.id}/`}'));
  assert.match(archive, /aria-label=.*record\.dateLabel.*record\.label.*>\s*<time datetime=\{record.date\}>\{record.dateLabel\}<\/time>\s*<\/a>/);
  const projection = page.slice(page.indexOf("const archive ="), page.indexOf("const dealsWithBank ="));
  assert.match(projection, /date: d\.data\.publishedAt\.toISOString/);
  assert.doesNotMatch(projection + archive, /\.expires|\.title|promoCode|offerSource|data-deal|DealVisual|<button|<img|<script/);
  for (const desk of ["airlines", "hotels"]) assert.ok(page.includes(`href="/news/${desk}/"`));
});

test("the December archive includes early withdrawals without reviving them as live offers", () => {
  const at = Date.parse("2026-12-13T08:00:00Z");
  const records = readdirSync("src/content/deals").filter((file) => /\.mdx?$/.test(file)).flatMap((file) => {
    const data = parse(read("content/deals/" + file).split("---")[1]!);
    if (!data.archived || Date.parse(data.publishedAt) > at) return [];
    assert.equal(isDealLiveAt({ ...data, expiresOn: new Date(data.expiresOn) }, at), false, file);
    return [file];
  });
  assert.ok(records.length >= 14);
  assert.ok(records.includes("fab-amazon-now-weekend-25pct.mdx"));
  assert.ok(records.includes("emirates-islamic-air-arabia-eib-book-by-15-november.mdx"));
});

test("Manchester United review remains accessible to holders but absent from the active bank grid", () => {
  const slug = "emirates-nbd-manchester-united";
  const card = JSON.parse(read("data/cards.json"))[slug];
  assert.equal(card.bank, "emirates-nbd");
  assert.ok(card.discontinuedForNewApplicants);
  assert.equal(hasCurrentApplicationProfile(card), false);
  assert.ok(read(`content/cards/${slug}.mdx`).includes(`slug: ${slug}`));
  const page = read("pages/banks/[slug].astro");
  assert.match(page, /const allCards = getCardsByBank\(bank.id\);/);
  assert.match(page, /bank.id === "emirates-nbd" \? getCardData\("emirates-nbd-manchester-united"\)/);
  const articles = page.slice(page.indexOf('<div slot="articles">'), page.indexOf("<Content />"));
  assert.match(articles, /holderRecord\?\.discontinuedForNewApplicants && holderRecord.bank === bank.id/);
  assert.match(articles, /Existing cardholders: <a href="\/cards\/emirates-nbd-manchester-united\/">.*closed to new applications/);
  assert.doesNotMatch(page.slice(page.indexOf('<div slot="cards"'), page.indexOf('<div slot="articles">')), /holderRecord|manchester-united/);
});
test("the historical status survives a standalone search or shared result", () => {
  const page = readFileSync("src/pages/deals/[slug].astro", "utf8");
  assert.match(page, /isCurrentAtBuild \? deal\.data\.title : `Archived offer:/);
  assert.match(page, /heading=\{displayTitle\}/);
  assert.match(page, /Historical record only, not a current promotion/);
});
