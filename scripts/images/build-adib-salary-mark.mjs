// Offline, deterministic rendition of the already approved ADIB issuer SVG.
// Never alters the original or contacts the issuer.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const source = new URL("../../public/logos/banks/adib.svg", import.meta.url);
const target = new URL("../../public/logos/banks/compact/adib-salary.png", import.meta.url);
const hash = (input) => createHash("sha256").update(input).digest("hex");
const svg = await readFile(source);
assert.equal(hash(svg), "544bcaba5fa5660c8207c069e8cfe5163ef66ad65c6761b91e127672e4f9eccd", "approved source drift");
const png = await sharp(svg, { density: 96 }).png({ compressionLevel: 9 }).toBuffer();
const expected = await sharp(svg, { density: 96 }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const actual = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
assert.deepEqual([actual.info.width, actual.info.height, actual.info.channels], [360,72,4]);
assert.deepEqual(actual.data, expected.data, "PNG changes a rendered colour or alpha pixel");
assert.ok(png.byteLength < 16*1024);
const mode = process.argv[2];
assert.ok(mode === "--write" || mode === "--check", "choose --write or --check");
if (mode === "--write") {
  await mkdir(new URL("./", target), { recursive: true });
  await writeFile(target, png);
} else {
  const stored = await readFile(target);
  assert.deepEqual(await sharp(stored).ensureAlpha().raw().toBuffer(), expected.data);
  assert.deepEqual(stored, png, "committed lossless rendition differs from regeneration");
}
console.log(JSON.stringify({ target: fileURLToPath(target), bytes: png.length, sha256: hash(png), pixels: hash(actual.data) }));
