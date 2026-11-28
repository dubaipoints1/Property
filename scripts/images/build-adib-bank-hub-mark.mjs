// Offline rendition of the approved issuer source, not a new mark.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const mode = process.argv[2];
assert.ok(mode === "--write" || mode === "--check", "choose --write or --check");
const target = new URL("../../public/logos/banks/compact/adib-bank-hub.webp", import.meta.url);
const svg = await readFile(new URL("../../public/logos/banks/adib.svg", import.meta.url));
const sha = bytes => createHash("sha256").update(bytes).digest("hex");
assert.equal(sha(svg), "544bcaba5fa5660c8207c069e8cfe5163ef66ad65c6761b91e127672e4f9eccd", "approved source drift");
const render = () => sharp(svg, { density: 160 });
const expected = await render().ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const webp = await render().webp({ lossless: true, effort: 6 }).toBuffer();
const actual = await sharp(webp).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
for (const { info } of [expected, actual]) assert.deepEqual([info.width, info.height, info.channels], [600, 120, 4]);
// WebP can discard hidden RGB under alpha=0; every rendered colour and
// every alpha value must match, so compositing against any backdrop agrees.
for (let offset = 0; offset < expected.data.length; offset += 4) {
  const alpha = expected.data[offset + 3];
  assert.equal(actual.data[offset + 3], alpha, "issuer artwork alpha changed");
  if (alpha) assert.ok(actual.data.subarray(offset, offset + 3).equals(expected.data.subarray(offset, offset + 3)), "issuer artwork colour changed");
}
assert.ok(webp.length < 23 * 1024, "header asset exceeds its budget");
if (mode === "--write") await writeFile(target, webp);
else assert.deepEqual(await readFile(target), webp, "committed rendition differs from regeneration");
console.log(JSON.stringify({ width: actual.info.width, height: actual.info.height, bytes: webp.length, sha256: sha(webp), sameVisibleRgba: true }));
