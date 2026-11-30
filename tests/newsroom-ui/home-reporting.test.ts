import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse, transform } from "@astrojs/compiler";
import { HOME_REPORTING_PIN, selectHomeReporting } from "../../src/lib/homeReporting.ts";

const at = (date: string) => new Date(date);
const story = (id: string, publishedAt = "2026-11-30T00:00:00Z") => ({
  id, data: { publishedAt: at(publishedAt) },
});
const stories = [story("a-latest"), story(HOME_REPORTING_PIN.id), story("b-latest"), story("c-latest"), story("d-latest"), story("older", "2026-11-29T00:00:00Z")];

test("the reviewed Hatta lead is an explicit, build-time pin with four unique dated headlines", () => {
  const copy = [...stories];
  const selected = selectHomeReporting(stories, at("2026-11-30T12:00:00Z"));
  assert.equal(selected.lead?.id, HOME_REPORTING_PIN.id);
  assert.deepEqual(selected.headlines.map(x => x.id), ["a-latest", "b-latest", "c-latest", "d-latest"]);
  assert.equal(new Set([selected.lead, ...selected.headlines].map(x => x?.id)).size, 5);
  assert.deepEqual(stories, copy, "selection does not reorder caller data");
  assert.equal(selected.lead, stories[1], "the original article and publication date survive");
});

test("pin falls back to publication chronology at its exact exclusive build boundary", () => {
  assert.equal(selectHomeReporting(stories, at("2026-12-03T14:59:59.999Z")).lead?.id, HOME_REPORTING_PIN.id);
  for (const build of ["2026-12-03T15:00:00Z", "2026-12-04T00:00:00Z"]) {
    const selected = selectHomeReporting(stories, at(build));
    assert.equal(selected.lead?.id, "a-latest");
    assert.equal(selected.headlines.length, 4);
  }
});

test("missing, disabled or malformed pin never fabricates a lead or drops a recent story", () => {
  for (const pin of [null, { id: "missing", until: "2026-12-03T15:00:00Z" }, { id: HOME_REPORTING_PIN.id, until: "invalid" }]) {
    assert.equal(selectHomeReporting(stories, at("2026-11-30T12:00:00Z"), pin).lead?.id, "a-latest");
  }
});

test("future entries, duplicate IDs and a guide-like update cannot create false freshness", () => {
  const old = { ...story("old", "2026-01-01T00:00:00Z"), data: { publishedAt: at("2026-01-01"), updatedAt: at("2026-11-30") } };
  const selected = selectHomeReporting([old, ...stories, story("a-latest", "2026-11-29T00:00:00Z"), story("not-published", "2026-12-01T00:00:00Z")], at("2026-11-30T12:00:00Z"), null);
  assert.equal(selected.lead?.id, "a-latest");
  assert.equal(selected.lead?.data.publishedAt.toISOString(), "2026-11-30T00:00:00.000Z");
  assert.ok(!selected.headlines.some(x => ["a-latest", "not-published", "old"].includes(x.id)));
  assert.equal(selectHomeReporting([story(HOME_REPORTING_PIN.id, "2026-12-01T00:00:00Z"), story("already-published")], at("2026-11-30T12:00:00Z")).lead?.id, "already-published");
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
