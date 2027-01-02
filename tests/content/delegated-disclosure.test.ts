import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { transform } from "@astrojs/compiler";

const read = (path: string) => readFileSync(new URL(`../../src/${path}`, import.meta.url), "utf8");

test("only News and Guides opt in to delegated review, never by publication date", () => {
  const config = read("content.config.ts");
  const field = 'editorialReview: z.literal("ai-delegated").optional()';
  assert.equal(config.split(field).length - 1, 2);
  for (const [collection, entry] of [["news", "post"], ["guides", "guide"]]) {
    const schema = config.split(`const ${collection} = defineCollection(`)[1].split("\n});")[0];
    assert.ok(schema.includes(field));
    const page = read(`pages/${collection}/[slug].astro`);
    assert.ok(page.includes(`editorialReview={${entry}.data.editorialReview}`));
  }
});

test("the byline discloses AI writing, separate review and automatic release only when marked", async () => {
  const filename = "layouts/ArticleLayout.astro";
  const layout = read(filename);
  const compiled = await transform(layout, { filename });
  assert.deepEqual(compiled.diagnostics.filter(d => d.severity === 1), []);
  assert.match(layout, /\bauthorRole,\s+editorialReview,\s+publishedAt,/);
  const strip = layout.split('<div class="dp-byline-strip')[1].split('<div class="dp-article-body')[0];
  assert.match(strip, /\{author\}[\s\S]*\{editorialReview === "ai-delegated" && \(\s*<div [^>]*data-editorial-review="ai-delegated"/);
  assert.match(strip, /Written by AI and checked by separate AI reviewers/);
  assert.match(strip, /Published automatically with approval from the AI Editor-in-Chief and Council/);
  assert.ok(strip.includes('href="/editorial-policy/#authorship"'));
});

test("the public policy retains owner exceptions and explains who approves the copy", () => {
  const policy = read("pages/editorial-policy.astro");
  const team = read("pages/team.astro");
  for (const page of [policy, team]) {
    assert.match(page, /without prior human approval/);
    assert.match(page, /AI Editor-in-Chief/);
    assert.doesNotMatch(page, /publication is not automatic/);
  }
  assert.match(team, /sole human editor/);
  assert.ok(team.includes('href="/editorial-policy/#authorship"'));
  assert.ok(policy.includes('id="authorship"'));
  assert.match(policy, /primary sources/);
  assert.match(policy, /legal or regulatory interpretations, sponsored content, material corrections and changes to editorial policy/);
});
