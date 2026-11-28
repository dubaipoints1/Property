import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (name: string) => readFile(new URL("../../" + name, import.meta.url));
const hash = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
const prefix = "src/assets/fonts/";
const manifest = async (role: string) => JSON.parse((await read(prefix + "salary-bands-" + role + ".manifest.json")).toString());
const collapse = (value: string) => value.replace(/\s+/g, " ").trim();

test("salary bands bind the same compact italic face to the exact five headings, intro and width metric", async () => {
  const proof = await manifest("italic");
  const source = (await read("src/lib/salaryTransferTrackerBands.ts")).toString();
  const layout = (await read("src/layouts/SalaryTransferTrackerLayout.astro")).toString();
  const canonical = [...source.matchAll(/^\s*\{ slug: "(aed-[a-z0-9-]+)", label: "([^"]+)"/gm)];
  assert.equal(canonical.length, 5);
  assert.deepEqual(proof.routes, Object.fromEntries(canonical.map(([, slug, label]) => ["/salary-transfer/" + slug + "/", label])));
  const deck = layout.match(/<p class="deck">\s*([^<>]+?)\s*<\/p>/)?.[1];
  assert.equal(collapse(deck ?? ""), proof.deck);
  assert.equal(proof.cssAlias, "Newsreader Salary Band");
  assert.equal(proof.widthMetricCodepoint, 0x0030);
  assert.deepEqual(proof.proofTexts, [proof.deck, ...Object.values(proof.routes), "000"]);
  const cmap = new Set(proof.invariants.codepoints);
  for (const ch of proof.proofTexts.join("")) assert.ok(cmap.has(ch.codePointAt(0)), ch);
  assert.ok(proof.shaping.allEqual && proof.shaping.stringsCompared >= 200);
  const binary = await read(prefix + proof.file);
  assert.equal(hash(binary), proof.sha256);
  assert.ok(binary.length === proof.bytes && proof.bytes < 15 * 1024);
  assert.equal(hash(await read(proof.source)), proof.sourceSha256);
  assert.equal(hash(await read(prefix + proof.licence.file)), proof.licence.sha256);
});

test("the smaller salary-band normal face covers the initial display strings and numeric states without changing the face", async () => {
  const proof = await manifest("normal");
  const italic = await manifest("italic");
  const calculator = JSON.parse((await read(prefix + "salary-calculator-normal.manifest.json")).toString());
  assert.deepEqual(proof.routes, italic.routes);
  assert.equal(proof.file, "newsreader-latin-wght-normal-salary-bands.woff2");
  for (const key of ["family", "cssAlias", "source", "sourceSha256"]) assert.equal(proof[key], calculator[key], key);
  for (const key of ["horizontalMetricsEqual", "lineMetricsEqual", "axesEqual", "outlinesAndVariableAdvancesEqual"])
    assert.equal(proof.invariants[key], true, key);
  assert.ok(proof.shaping.allEqual && proof.shaping.stringsCompared >= 1_000);
  assert.ok(proof.proofTexts.includes("Salary transfer offers:") && proof.proofTexts.includes("Browse by salary band"));
  const cmap = new Set(proof.invariants.codepoints);
  assert.ok(cmap.has(0x0050), "the footer wordmark must not trigger the full normal face");
  for (const ch of proof.proofTexts.join("") + "0123456789–—") assert.ok(cmap.has(ch.codePointAt(0)), ch);
  const binary = await read(prefix + proof.file);
  assert.ok(binary.length === proof.bytes && proof.bytes < 29_000 && proof.bytes < calculator.bytes);
  assert.equal(hash(binary), proof.sha256);
  assert.equal(hash(await read(proof.source)), proof.sourceSha256);
  assert.equal(hash(await read(prefix + proof.licence.file)), proof.licence.sha256);
});
