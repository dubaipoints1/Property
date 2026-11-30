import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse, transform } from "@astrojs/compiler";
import { selectHomeReporting } from "../../src/lib/homeReporting.ts";

const at = (date: string) => new Date(date);
const story = (id: string, publishedAt = "2026-11-30T00:00:00Z", expires?: string) => ({
  id, data: { publishedAt: at(publishedAt), staleAfter: expires ? at(expires) : undefined },
});
const stories = [story("d-latest"), story("lead", "2026-11-30T09:00:00Z"), story("b-latest"), story("c-latest"), story("a-latest"), story("older", "2026-11-29T00:00:00Z")];

test("without fresh cleared art the latest publication leads with three dated headlines", () => {
  const copy = [...stories];
  const selected = selectHomeReporting(stories, at("2026-11-30T12:00:00Z"));
  assert.equal(selected.lead?.id, "lead");
  assert.deepEqual(selected.headlines.map(x => x.id), ["a-latest", "b-latest", "c-latest"]);
  assert.equal(new Set([selected.lead, ...selected.headlines].map(x => x?.id)).size, 4);
  assert.equal(selected.featured, false);
  assert.deepEqual(stories, copy, "selection does not reorder caller data");
  assert.equal(selected.lead, stories[1], "the original article and publication date survive");
});

test("a recent photo feature is distinct from the three newest dated headlines", () => {
  const selected = selectHomeReporting(stories, at("2026-11-30T12:00:00Z"), entry => entry.id === "d-latest" || entry.id === "older");
  assert.equal(selected.lead?.id, "d-latest");
  assert.equal(selected.featured, true);
  assert.deepEqual(selected.headlines.map(x => x.id), ["lead", "a-latest", "b-latest"]);
});

test("no future, expired or over-seven-day story is promoted for its photo", () => {
  const later = story("later", "2026-12-01T00:00:00Z");
  const expired = story("expired", "2026-11-30T10:00:00Z", "2026-11-30T12:00:00Z");
  const old = story("old-with-photo", "2026-11-23T11:59:59.999Z");
  const result = selectHomeReporting([...stories, later, expired, old], at("2026-11-30T12:00:00Z"), entry => [later, expired, old].includes(entry));
  assert.equal(result.featured, false);
  assert.equal(result.lead?.id, "expired", "fallback honours publication chronology without promoting it as an illustrated feature");
  assert.ok(!result.headlines.some(entry => entry.id === "later"));
});

test("a newer story becomes the lead when its publication time arrives", () => {
  const next = story("next", "2026-12-01T09:00:00Z");
  assert.equal(selectHomeReporting([...stories, next], at("2026-12-01T08:59:59.999Z")).lead?.id, "lead");
  assert.equal(selectHomeReporting([...stories, next], at("2026-12-01T09:00:00Z")).lead, next);
});

test("deterministic same-date ordering does not depend on input order", () => {
  const reversed = [...stories].reverse();
  assert.deepEqual(selectHomeReporting(reversed, at("2026-11-30T12:00:00Z")), selectHomeReporting(stories, at("2026-11-30T12:00:00Z")));
});

test("future entries, duplicate IDs and a guide-like update cannot create false freshness", () => {
  const old = { ...story("old", "2026-01-01T00:00:00Z"), data: { publishedAt: at("2026-01-01"), staleAfter: undefined, updatedAt: at("2026-11-30") } };
  const selected = selectHomeReporting([old, ...stories, story("lead", "2026-11-29T00:00:00Z"), story("not-published", "2026-12-01T00:00:00Z")], at("2026-11-30T12:00:00Z"));
  assert.equal(selected.lead?.id, "lead");
  assert.equal(selected.lead?.data.publishedAt.toISOString(), "2026-11-30T09:00:00.000Z");
  assert.ok(!selected.headlines.some(x => ["lead", "not-published", "old"].includes(x.id)));
  assert.equal(selectHomeReporting([story("tomorrow", "2026-12-01T00:00:00Z"), story("already-published")], at("2026-11-30T12:00:00Z")).lead?.id, "already-published");
});

test("empty and small editions remain honest and invalid timestamps fail closed", () => {
  assert.deepEqual(selectHomeReporting([], at("2026-11-30")), { lead: undefined, headlines: [], featured: false });
  const only = story("only");
  assert.deepEqual(selectHomeReporting([only], at("2026-11-30")), { lead: only, headlines: [], featured: false });
  assert.throws(() => selectHomeReporting(stories, at("invalid")), /Invalid homepage reporting build date/);
  assert.throws(() => selectHomeReporting([story("invalid", "invalid")], at("2026-11-30")), /Invalid editorial date/);
});

test("Latest News & Guides uses one native title link per tile, and publication dates for news", async () => {
  const filename = "src/components/HomeEditorialStrip.astro";
  const source = readFileSync(filename, "utf8");
  const parsed = await parse(source);
  assert.ok(parsed.ast);
  const compiled = await transform(source, { filename });
  assert.equal(compiled.diagnostics.filter(x => x.severity === 1).length, 0);
  assert.match(source, /getCollection\("news"\)/);
  assert.equal((source.match(/id="latest"/g) ?? []).length, 1);
  assert.match(source, /<h2 id="home-editorial-title">Latest News (?:&amp;|&) Guides<\/h2>/);
  assert.match(source, /href="\/news\/">All news/);
  assert.match(source, /href="\/guides\/">All guides/);
  assert.doesNotMatch(source, /Latest reporting|From the news desk|Read the report/);
  assert.match(source, /aria-labelledby="home-editorial-title"/);
  assert.match(source, /kind: "News", href: \x60\/news\/\$\{entry\.id\}\/\x60, title: entry\.data\.title, date: entry\.data\.publishedAt/);
  assert.match(source, /<span>\{tile\.kind\}<\/span>/);
  assert.match(source, /const \[latestHeadline\] = headlines/);
  assert.doesNotMatch(source, /headlines\.map|(?:lead|guide|entry)\.data\.description/);
  assert.equal((source.match(/href=\{tile\.href\}/g) ?? []).length, 1, "no duplicate Read more link");
  assert.doesNotMatch(source, /<video|client:|data-hp-anim|is-pending|aria-live|setInterval|setTimeout|opacity:|display:\s*none|line-clamp|slate-/);
  assert.match(source, /lead \? newsTile\(lead, featured \? newsPhoto\(lead\.id\)\?\.slug : undefined\)/);
  assert.match(source, /<HomeQuadrantPhoto slug=\{tile\.image\} label=\{tile\.filePhoto \? "File photo" : undefined\}/);
});

test("the guide tile uses eligible guides, cleared photography and the recorded update date", () => {
  const source = readFileSync("src/components/HomeEditorialStrip.astro", "utf8");
  assert.match(source, /id="home-guides"[^>]+href="\/guides\/">All guides/);
  assert.match(source, /guide\.data\.publishedAt\.getTime\(\) <= buildTime && guide\.data\.updatedAt\.getTime\(\) <= buildTime/);
  assert.match(source, /buildTime - guide\.data\.updatedAt\.getTime\(\) <= recentGuideMs && Boolean\(guidePhoto\(guide\.id\)\)/);
  assert.match(source, /clearedPhoto\(\x60guide-\$\{id\}\x60\)/);
  assert.match(source, /const entry = getStockEntry\(slug\)/);
  assert.match(source, /entry\?\.source === "pexels" \|\| entry\?\.source === "unsplash"/);
  assert.match(source, /const guide = recentWithPhoto \?\? eligibleGuides\.find\(entry => entry\.id === starterGuide\) \?\? latestGuide/);
  assert.match(source, /kind: "Guide" as const, href: \x60\/guides\/\$\{guide\.id\}\/\x60,[\s\S]*?date: guide\.data\.updatedAt/);
  assert.match(source, /datetime=\{tile\.date\.toISOString\(\)\.slice\(0, 10\)\}>\{tile\.kind === "Guide" && "Updated "\}\{dateLabel\(tile\.date\)\}/);
  assert.doesNotMatch(source, /Newest guide/);
});

test("optional photos remain credited and deferred until the mixed rail is reached", () => {
  const loader = readFileSync("public/scripts/home-feature-photo.mjs", "utf8");
  const photo = readFileSync("src/components/HomeQuadrantPhoto.astro", "utf8");
  assert.match(loader, /querySelectorAll\("[^"]*\[data-home-editorial\][^"]* \[data-home-quadrant-photo\]"\)/);
  assert.match(loader, /IntersectionObserver/);
  assert.match(loader, /if \(!isIntersecting\) continue/);
  assert.match(photo, /<template data-home-quadrant-image>/);
  assert.match(photo, /<noscript><StockImage\b[^>]*loading="lazy"/);
  assert.match(photo, /<figcaption>[\s\S]*?<ImageCredit slug=\{slug\}/);
});
