import assert from "node:assert/strict";
import test from "node:test";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { extractInlineScripts } from "../../scripts/build/csp-hashes.mjs";
import { inlineTrustPageStyles, TRUST_PAGE_HEADINGS } from "../../scripts/build/trust-page-style-delivery.mjs";

test("only the four exact trust pages keep their original styles as ordered inline bytes", async () => {
  const scoped = ["/editorial-policy/", "/editorial-policy/how-we-score/", "/glossary/", "/how-we-make-money/"];
  const excluded = ["/", "/about/", "/corrections/", "/editorial-policy/next/", "/team/", "/valuations/methodology/"];
  assert.deepEqual(Object.keys(TRUST_PAGE_HEADINGS), scoped);
  const dir = await mkdtemp(join(tmpdir(), "dp-trust-delivery-"));
  const html = (route: string) => join(dir, route, "index.html");
  const assets = ["/_astro/editorial.css", "/_astro/other.css"];
  const fonts = ["/_astro/newsreader-latin-wght-normal-site.a.woff2", "/_astro/geist-latin-wght-normal-site.b.woff2"];
  const hints = fonts.map(href => `<link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin>`).join("");
  const css = [`.deck{font-style:italic}`, fonts.map(href => `@font-face{font-family:test;src:url("${href}")}`).join("")];
  const doc = (route: string, heading = TRUST_PAGE_HEADINGS[route] ?? "Unscoped") => `<!doctype html><html><head>` +
    `<link rel="canonical" href="https://dubaipoints.ae${route}"><script>document.title="retained"</script>` +
    assets.map(href => `<link rel="stylesheet" href="${href}">`).join("") + hints + `</head><body>` +
    `<header class="dp-pagehead is-narrow dp-trust-head"><h1>${heading}</h1><p class="deck">Terms.</p></header>` +
    `<article class="dp-trust-body"><div class="dp-prose"><p>No editorial text changes.</p></div></article></body></html>`;
  try {
    await mkdir(join(dir, "_astro"));
    for (const [i, asset] of assets.entries()) await writeFile(join(dir, asset), css[i]);
    for (const route of [...scoped, ...excluded]) {
      await mkdir(join(dir, route), { recursive: true });
      await writeFile(html(route), doc(route));
    }
    const last = scoped.at(-1)!;
    await writeFile(html(last), doc(last, "Different page").replace("</body>", `<template><header class="dp-trust-head"><h1>${TRUST_PAGE_HEADINGS[last]}</h1></header></template></body>`));
    await assert.rejects(inlineTrustPageStyles(dir), /Trust page route identity mismatch: \/how-we-make-money\//);
    assert.equal(await readFile(html(scoped[0]), "utf8"), doc(scoped[0]));
    await writeFile(html(last), doc(last));
    const result = await inlineTrustPageStyles(dir);
    assert.deepEqual(result.map(row => row.route), scoped);
    assert.ok(result.every(row => row.inlinedCount === assets.length));
    for (const route of scoped) {
      const input = doc(route);
      const output = await readFile(html(route), "utf8");
      assert.equal(output.split("<body>")[1], input.split("<body>")[1]);
      assert.deepEqual(extractInlineScripts(output), extractInlineScripts(input));
      assert.deepEqual([...output.matchAll(/<style data-dp-trust-page-css="([^"]+)" data-dp-css-sha256="[a-f\d]+">([\s\S]+?)<\/style>/g)].map(match => match.slice(1)),
        assets.map((href, i) => [href, css[i]]));
      assert.ok(output.includes(hints + '<style data-dp-trust-page-css='));
    }
    assert.ok((await inlineTrustPageStyles(dir)).every(row => row.inlinedCount === 0));
    for (const route of excluded) assert.equal(await readFile(html(route), "utf8"), doc(route));
  } finally {
    await rm(dir, { force: true, recursive: true });
  }
});

test("trust delivery is wired once, before search, CSP and link checks", async () => {
  const pkg = JSON.parse(await readFile(new URL("../../package.json", import.meta.url), "utf8"));
  const commands = pkg.scripts.postbuild.split(" && ");
  const script = "node scripts/build/trust-page-style-delivery.mjs";
  const position = commands.indexOf(script);
  assert.equal(commands.filter((command: string) => command === script).length, 1);
  for (const gate of ["pagefind --site dist", "node scripts/build/csp-hashes.mjs", "node scripts/ci/check-links.mjs"]) {
    assert.ok(commands.indexOf(gate) > position, `${gate} must run after trust CSS delivery`);
  }
});
