import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getActiveCards } from "../../src/lib/cardsData.ts";
import { selectHomeCardExamples } from "../../src/lib/homeCardExamples.ts";

test("homepage examples retain fee and salary qualifiers in a wrapping fact grid", () => {
  const source = readFileSync("src/components/HomeCardExamples.astro", "utf8");
  assert.match(source, /\.dp-home-examples-list > li \{ min-inline-size: 0;/);
  assert.match(source, /\.dp-home-example-facts \{[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(source, /\.dp-home-example-facts > div \{ min-inline-size: 0;/);
  assert.match(source, /\.dp-home-example-facts > div:nth-child\(n \+ 3\) \{ grid-column: 1 \/ -1;/);
  const rule = source.match(/\.dp-home-example-facts dd \{([^}]+)\}/)?.[1];
  assert.ok(rule); assert.match(rule, /overflow-wrap: anywhere/);
  assert.doesNotMatch(rule, /white-space: nowrap/);
  assert.match(source, /fact\.qualifier && <small>\{fact\.qualifier\}<\/small>/);
  const examples = selectHomeCardExamples(getActiveCards());
  assert.equal(examples.length, 3);
  assert.ok(examples.some(example => example.facts.some(fact => fact.label === "Joining fee" && fact.qualifier)));
  assert.ok(examples.every(example => example.facts.some(fact => fact.label === "Minimum monthly salary")));
  assert.doesNotMatch(source, /line-clamp|text-overflow: ellipsis/);
});
