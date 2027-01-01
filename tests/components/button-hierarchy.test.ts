import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = (name: string) => readFileSync(new URL("../../src/styles/" + name + ".css", import.meta.url), "utf8");
const controls = css("editorial-utility");
const theme = css("runway-editorial");

function colour(block: string, name: string) {
  const value = block.match(new RegExp("--" + name + ":\\s*(#[a-f0-9]{6});", "i"))?.[1];
  assert.ok(value, "Missing colour " + name);
  return value;
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map(i => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function checkContrast(a: string, b: string, min: number) {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  assert.ok((light + 0.05) / (dark + 0.05) >= min, a + " / " + b + " below " + min);
}

for (const mode of ["light", "dark"]) {
  test(mode + " actions: readable labels at rest and hover, and distinct control outlines", () => {
    const suffix = mode === "dark" ? '[data-theme="dark"]' : "";
    const actions = controls.split(":root" + suffix + " {")[1].split("}")[0];
    const palette = theme.split('html[data-design="runway"]' + suffix + " {")[1].split("}")[0];
    for (const state of ["", "-hover"]) {
      checkContrast("#ffffff", colour(actions, "dp-action" + state), 4.5);
      checkContrast(colour(palette, "ink"), colour(actions, "dp-alt" + state), 4.5);
    }
    for (const surface of ["paper", "bg"]) {
      checkContrast(colour(palette, surface), colour(actions, "dp-alt-edge"), 3);
      checkContrast(colour(palette, surface), colour(actions, mode === "dark" ? "dp-action-edge" : "dp-action"), 3);
    }
  });
}
