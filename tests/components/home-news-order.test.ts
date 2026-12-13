import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("fresh headlines precede optional smaller pictures in visual and reading order", () => {
  const file = readFileSync("src/components/HomePhotoEdition.astro", "utf8");
  const tokens = ['class="dp-photo-lead ', 'class="dp-photo-side"', 'class="dp-photo-news-strip"', 'class="dp-photo-pair"', 'id="tools"', "<HomeCardPicks"];
  const positions = tokens.map(x => file.indexOf(x));
  assert.ok(positions.every((n, i) => n >= 0 && (!i || n > positions[i-1])));
  assert.match(file, /newsRows\.length > 0 &&/);
  assert.match(file, /newsRows\.map[\s\S]*?dateValue\(entry\.data\.publishedAt\)/);
});
