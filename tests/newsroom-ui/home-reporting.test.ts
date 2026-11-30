import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse, transform } from "@astrojs/compiler";
import { selectHomeReporting } from "../../src/lib/homeReporting.ts";

const at = (date: string) => new Date(date);
const story = (id: string, publishedAt = "2026-11-30T00:00:00Z") => ({
  id, data: { publishedAt: at(publishedAt) },
});
const stories = [story("d-latest"), story("lead", "2026-11-30T09:00:00Z"), story("b-latest"), story("c-latest"), story("a-latest"), story("older", "2026-11-29T00:00:00Z")];

test("the latest publication leads with four unique dated headlines", () => {
  const copy = [...stories];
  const selected = selectHomeReporting(stories, at("2026-11-30T12:00:00Z"));
  assert.equal(selected.lead?.id, "lead");
  assert.deepEqual(selected.headlines.map(x => x.id), ["a-latest", "b-latest", "c-latest", "d-latest"]);
  assert.equal(new Set([selected.lead, ...selected.headlines].map(x => x?.id)).size, 5);
  assert.deepEqual(stories, copy, "selection does not reorder caller data");
  assert.equal(selected.lead, stories[1], "the original article and publication date survive");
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
  const old = { ...story("old", "2026-01-01T00:00:00Z"), data: { publishedAt: at("2026-01-01"), updatedAt: at("2026-11-30") } };
  const selected = selectHomeReporting([old, ...stories, story("lead", "2026-11-29T00:00:00Z"), story("not-published", "2026-12-01T00:00:00Z")], at("2026-11-30T12:00:00Z"));
  assert.equal(selected.lead?.id, "lead");
  assert.equal(selected.lead?.data.publishedAt.toISOString(), "2026-11-30T09:00:00.000Z");
  assert.ok(!selected.headlines.some(x => ["lead", "not-published", "old"].includes(x.id)));
  assert.equal(selectHomeReporting([story("tomorrow", "2026-12-01T00:00:00Z"), story("already-published")], at("2026-11-30T12:00:00Z")).lead?.id, "already-published");
});

test("empty and small editions remain honest and invalid timestamps fail closed", () => {
  assert.deepEqual(selectHomeReporting([], at("2026-11-30")), { lead: undefined, headlines: [] });
  const only = story("only");
  assert.deepEqual(selectHomeReporting([only], at("2026-11-30")), { lead: only, headlines: [] });
  assert.throws(() => selectHomeReporting(stories, at("invalid")), /Invalid homepage reporting build date/);
  assert.throws(() => selectHomeReporting([story("invalid", "invalid")], at("2026-11-30")), /Invalid editorial date/);
});

test("reporting is server-rendered native content without images, timers or reveal dependencies", async () => {
  const source = readFileSync("src/components/HomeReporting.astro", "utf8");
  const parsed = await parse(source);
  assert.ok(parsed.ast);
  const compiled = await transform(source, { filename: "src/components/HomeReporting.astro" });
  assert.equal(compiled.diagnostics.filter(x => x.severity === 1).length, 0);
  assert.match(source, /getCollection\("news"\)/);
  assert.equal((source.match(/id="latest"/g) ?? []).length, 1);
  assert.match(source, /aria-labelledby="home-reporting-title"/);
  assert.match(source, /scroll-margin-block-start: calc\(var\(--dp-sticky-header-height\) \+ 16px\)/);
  assert.match(source, /datetime=\{isoDay\(lead\.data\.publishedAt\)\}/);
  assert.match(source, /datetime=\{isoDay\(post\.data\.publishedAt\)\}/);
  assert.match(source, /headlines\.map/);
  assert.equal((source.match(/href=\{`\/news\/\$\{lead\.id\}\/`\}/g) ?? []).length, 1, "one focus stop for the lead, not duplicate Read more and headline links");
  assert.match(source, /:focus-visible/);
  assert.match(source, /minmax\(0, 1\.05fr\) minmax\(0, 1fr\)/);
  for (const route of ["/news/", "/news/airlines/", "/news/hotels/", "/news/banking/"]) assert.ok(source.includes(`href="${route}"`));
  assert.doesNotMatch(source, /<script|<img|<picture|<video|client:|data-hp-anim|is-pending|aria-live|setInterval|setTimeout|opacity:|display:\s*none|overflow:\s*hidden|line-clamp|slate-/);
});
