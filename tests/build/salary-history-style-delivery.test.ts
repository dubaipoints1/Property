import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  inlineSalaryHistoryStyles,
  SALARY_HISTORY_STYLE_ROUTES as routes,
} from "../../scripts/build/salary-history-style-delivery.mjs";
import { extractInlineScripts } from "../../scripts/build/csp-hashes.mjs";

const untouched = ["/", "/salary-transfer/", "/salary-transfer/calculator/",
  "/salary-transfer/adib/", "/salary-transfer/history/not-in-audit/"];
const fonts = [
  "/_astro/newsreader-latin-wght-normal-site.a.woff2",
  "/_astro/geist-latin-wght-normal-site.b.woff2",
];
const hints = fonts.map(href =>
  `<link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin>`).join("");
const files = ["/_astro/archive-a.css", "/_astro/archive-b.css"];
const links = files.map(href => `<link rel="stylesheet" href="${href}">`);
const css = fonts.map((href, i) => `@font-face{font-family:face${i};src:url(${href})}`);
const article = '<article class="dp-hist-body" data-astro-cid-history><h2>Existing offers</h2></article>';
const fixture = (route: string, body = article) => "<!doctype html><html><head>" +
  `<link rel="canonical" href="https://dubaipoints.ae${route}">` +
  '<script>window.theme="untouched";</script>' + links[0] + hints +
  "<title>Original title</title>" + links[1] + "</head><body>" + body + "</body></html>";

test("only exact failing archive routes inline exact ordered resulting CSS and retain same fonts, scripts and body", async () => {
  assert.ok(routes.length > 0);
  assert.equal(new Set(routes).size, routes.length);
  for (const route of routes) assert.match(route, /^\/salary-transfer\/history\/[a-z0-9-]+\/$/);
  const dir = await mkdtemp(join(tmpdir(), "dp-salary-history-styles-"));
  try {
    await mkdir(join(dir, "_astro"));
    for (const [i, href] of files.entries()) await writeFile(join(dir, href), css[i]);
    for (const route of [...routes, ...untouched]) {
      await mkdir(join(dir, route), { recursive: true });
      await writeFile(join(dir, route, "index.html"), fixture(route));
    }

    // Invalidate the last route to exercise validation of every input
    // before the inliner starts writing any of their outputs.
    const last = routes.at(-1)!;
    const target = join(dir, last, "index.html");
    for (const wrong of [
      fixture("/salary-transfer/adib/"),
      fixture(last, "<section class=\"dp-hist-body\"></section>"),
      fixture(last, article + article.replace("data-astro-cid-history", "data-astro-cid-other")),
      fixture(last, `<!--${article}-->`),
      fixture(last, `<script>const marker='${article}';</script>`),
      fixture(last, `<noscript>${article}</noscript>`),
      fixture(last, `<template>${article}</template>`),
      fixture(last, `<textarea>${article}</textarea>`),
      fixture(last, `<div data-fake='${article}'></div>`),
      fixture(last, `<article data-fake=' class="dp-hist-body" '></article>`),
    ]) {
      await writeFile(target, wrong);
      await assert.rejects(inlineSalaryHistoryStyles(dir), /route identity mismatch/);
      assert.equal(await readFile(target, "utf8"), wrong);
      for (const route of routes.slice(0, -1)) {
        assert.equal(await readFile(join(dir, route, "index.html"), "utf8"), fixture(route));
      }
    }

    await writeFile(target, fixture(last));
    const results = await inlineSalaryHistoryStyles(dir);
    assert.deepEqual(results.map(item => [item.route, item.inlinedCount]), routes.map(route => [route, 2]));
    const restore = /<style data-dp-salary-history-css="([^"]+)" data-dp-css-sha256="([0-9a-f]{64})">([\s\S]*?)<\/style>/g;
    const delivered = new Map<string, string>();
    for (const route of routes) {
      const before = fixture(route);
      const after = await readFile(join(dir, route, "index.html"), "utf8");
      delivered.set(route, after);
      assert.deepEqual([...after.matchAll(restore)].map(([, href, sha, code]) => [href, sha, code]),
        files.map((href, i) => [href, createHash("sha256").update(css[i]).digest("hex"), css[i]]));
      assert.ok(after.indexOf(hints) >= 0 && after.indexOf(hints) < after.indexOf("<style"));
      assert.equal(after.replace(hints, "").replace(restore, (_, href) => `<link rel="stylesheet" href="${href}">`), before.replace(hints, ""));
      assert.deepEqual(extractInlineScripts(after), extractInlineScripts(before));
    }
    assert.ok((await inlineSalaryHistoryStyles(dir)).every(item => item.inlinedCount === 0));
    for (const [route, after] of delivered) assert.equal(await readFile(join(dir, route, "index.html"), "utf8"), after);
    for (const route of untouched) assert.equal(await readFile(join(dir, route, "index.html"), "utf8"), fixture(route));
    for (const [i, href] of files.entries()) assert.equal(await readFile(join(dir, href), "utf8"), css[i]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
