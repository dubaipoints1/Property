import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { extractInlineScripts } from "../../scripts/build/csp-hashes.mjs";
import { inlineSalaryIssuerStyles, SALARY_ISSUER_STYLE_ROUTE as route } from "../../scripts/build/salary-issuer-style-delivery.mjs";

const unscoped = ["/", "/banks/dib/", "/salary-transfer/", "/salary-transfer/history/dib/",
  "/salary-transfer/calculator/", "/salary-transfer/adib/"];
const fonts = ["/_astro/newsreader-latin-wght-normal-site.a.woff2", "/_astro/geist-latin-wght-normal-site.b.woff2"];
const cssPaths = ["/_astro/shared-a.css", "/_astro/issuer-b.css"];
const css = fonts.map((href, i) => `@font-face{font-family:face${i};src:url(${href})}`);
const hints = fonts.map(href => `<link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin>`).join("");
const links = cssPaths.map(href => `<link rel="stylesheet" href="${href}">`);
const h1 = '<h1 class="dp-article-title">Dubai Islamic Bank</h1>';
const history = '<a href="/salary-transfer/history/dib/">View offer history</a>';
const article = `<article class="dp-article is-wide">${h1}${history}<p>Offer conditions</p></article>`;
const html = (pathname = route, body = article) => "<!doctype html><html><head>" +
  `<link rel="canonical" href="https://dubaipoints.ae${pathname}">` +
  '<script>window.theme="untouched";</script>' + links[0] + hints +
  "<title>DIB salary transfer offer</title>" + links[1] + "</head><body>" + body + "</body></html>";

test("only the exact DIB salary issuer page gets the original no-JS cascade and font hints", async () => {
  assert.equal(route, "/salary-transfer/dib/");
  const dist = await mkdtemp(join(tmpdir(), "dp-salary-issuer-styles-"));
  const file = (pathname: string) => join(dist, pathname, "index.html");
  try {
    await mkdir(join(dist, "_astro"));
    for (const [i, href] of cssPaths.entries()) await writeFile(join(dist, href), css[i]);
    for (const pathname of [route, ...unscoped]) {
      await mkdir(join(dist, pathname), { recursive: true });
      await writeFile(file(pathname), html(pathname));
    }

    for (const wrong of [
      html("/salary-transfer/adib/"),
      html(route, article.replace("Dubai Islamic Bank", "Abu Dhabi Islamic Bank")),
      html(route, article.replace(history, "") + history),
      html(route, `<article class="dp-article is-wide">${h1}${history}${h1}</article>`),
      html(route, `<!--${article}-->`),
      html(route, `<script>const example='${article}';</script>`),
      html(route, `<noscript>${article}</noscript>`),
      html(route, `<template>${article}</template>`),
      html(route, `<textarea>${article}</textarea>`),
      html(route, `<div data-example='${article}'></div>`),
    ]) {
      await writeFile(file(route), wrong);
      await assert.rejects(inlineSalaryIssuerStyles(dist), /Salary issuer route identity mismatch/);
      assert.equal(await readFile(file(route), "utf8"), wrong);
    }

    const before = html();
    await writeFile(file(route), before);
    const [result] = await inlineSalaryIssuerStyles(dist);
    assert.equal(result.route, route);
    assert.equal(result.inlinedCount, 2);
    const after = await readFile(file(route), "utf8");
    const marker = /<style data-dp-salary-issuer-css="([^"]+)" data-dp-css-sha256="([a-f0-9]{64})">([\s\S]*?)<\/style>/g;
    assert.deepEqual([...after.matchAll(marker)].map(([, href, sha, code]) => [href, sha, code]),
      cssPaths.map((href, i) => [href, createHash("sha256").update(css[i]).digest("hex"), css[i]]));
    assert.ok(after.includes(hints) && after.indexOf(hints) < after.indexOf("<style"));
    assert.equal(after.replace(hints, "").replace(marker, (_, href) => `<link rel="stylesheet" href="${href}">`), before.replace(hints, ""));
    assert.deepEqual(extractInlineScripts(after), extractInlineScripts(before));
    assert.equal((await inlineSalaryIssuerStyles(dist))[0].inlinedCount, 0);
    assert.equal(await readFile(file(route), "utf8"), after);
    for (const pathname of unscoped) assert.equal(await readFile(file(pathname), "utf8"), html(pathname));
    for (const [i, href] of cssPaths.entries()) assert.equal(await readFile(join(dist, href), "utf8"), css[i]);
  } finally {
    await rm(dist, { recursive: true, force: true });
  }
});
