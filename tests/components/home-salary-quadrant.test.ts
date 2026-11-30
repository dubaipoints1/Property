import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { transform } from "@astrojs/compiler";

test("homepage Salary Tracker quadrant is a short credited entry point, not an offer quote", async () => {
  const source = readFileSync("src/components/HomeSalaryQuadrant.astro", "utf8");
  const compiled = await transform(source, { filename: "src/components/HomeSalaryQuadrant.astro" });
  assert.equal(compiled.diagnostics.filter(diagnostic => diagnostic.severity === 1).length, 0);
  assert.match(source, /id="home-salary" aria-labelledby="home-salary-title" data-home-quadrant="salary"/);
  assert.match(source, /<h2 id="home-salary-title">Salary Tracker<\/h2>/);
  assert.match(source, /href="\/salary-transfer\/" class="dp-home-quadrant-action"/);
  assert.match(source, /href="\/salary-transfer\/calculator\/"/);
  assert.doesNotMatch(source, /AED|\d+%|up to|<script|onclick|autoplay/i);

  const slug = source.match(/<HomeQuadrantPhoto slug="([^"]+)" \/>/)?.[1];
  assert.equal(slug, "guide-salary-transfer-mechanics-2026");
  const manifest = JSON.parse(readFileSync("data/stock/manifest.json", "utf8"));
  const photo = manifest.entries.find((entry: { slug: string }) => entry.slug === slug);
  assert.equal(photo.source, "pexels");
  assert.match(photo.licence, /free for commercial use/i);
  assert.match(photo.alt, /calculator/i);
  assert.ok(existsSync(`public/${photo.file}`));
});
