import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  parseRedirectRules,
  validateRedirects,
  parseHeadersFile,
  lintHeaders,
  RECOMMENDED_HEADERS,
  extractSitemapLocs,
  diffSitemap,
  buildStaticConfigReport,
} from "../../scripts/audit/check-headers-redirects.mjs";

function dist(): string {
  const d = mkdtempSync(path.join(tmpdir(), "dp-static-"));
  for (const r of ["guides", "cards", "old-page"]) {
    mkdirSync(path.join(d, r), { recursive: true });
    writeFileSync(path.join(d, r, "index.html"), "<html></html>");
  }
  writeFileSync(path.join(d, "index.html"), "<html></html>");
  writeFileSync(path.join(d, "404.html"), "<html></html>");
  return d;
}

test("parseRedirectRules parses the real two-line _redirects shape", () => {
  const rules = parseRedirectRules("# comment\n/friday-brief / 301\n/friday-brief/ / 301\n");
  assert.equal(rules.length, 2);
  assert.deepEqual(rules[0], { line: 2, source: "/friday-brief", target: "/", status: 301, splat: false });
});

// The newsletter was removed on Chairman direction, 14 October 2026: its
// old URLs (and the older /friday-brief alias) must land on the homepage,
// not on a page that no longer exists.
test("public/_redirects sends every newsletter URL to the homepage", () => {
  const rules = parseRedirectRules(readFileSync(path.join(process.cwd(), "public", "_redirects"), "utf8"));
  for (const source of ["/newsletter", "/newsletter/", "/friday-brief", "/friday-brief/"]) {
    const rule = rules.find((r) => r.source === source);
    assert.ok(rule, `${source} has a redirect`);
    assert.equal(rule.target, "/");
    assert.equal(rule.status, 301);
  }
  assert.equal(rules.filter((r) => r.target.startsWith("/newsletter")).length, 0);
});

test("validateRedirects flags missing targets, shadowed pages, chains and loops", () => {
  const d = dist();
  const rules = parseRedirectRules(["/a /gone/ 301", "/old-page /guides/ 301", "/b /c 301", "/c /guides/ 301", "/d /d 301", "/e /guides/ 999", "/ext https://example.com/ 301"].join("\n"));
  const codes = validateRedirects(rules, d).map((p) => `${p.source}:${p.code}`).sort();
  assert.deepEqual(codes, ["/a:target-missing", "/b:chain", "/d:loop", "/e:bad-status", "/ext:target-external", "/old-page:shadows-page"]);
});

test("parseHeadersFile + lintHeaders accept the recommended block", () => {
  const blocks = parseHeadersFile(RECOMMENDED_HEADERS);
  assert.deepEqual(blocks.map((b) => b.path), ["/*", "/_astro/*"]);
  assert.equal(blocks[0].headers.length, 6);
  const lint = lintHeaders(blocks);
  assert.deepEqual(lint, { unknownHeaders: [], duplicatePaths: [], missingRecommended: [] });
});

test("RECOMMENDED_HEADERS is report-only CSP, never an enforcing one", () => {
  assert.match(RECOMMENDED_HEADERS, /Content-Security-Policy-Report-Only:/);
  assert.doesNotMatch(RECOMMENDED_HEADERS, /\n\s*Content-Security-Policy:/);
});

test("diffSitemap flags missing routes but excludes retained private and utility routes", () => {
  const locs = extractSitemapLocs(`<urlset><url><loc>https://dubaipoints.ae/</loc></url><url><loc>https://dubaipoints.ae/cards/</loc></url><url><loc>https://dubaipoints.ae/ghost/</loc></url></urlset>`);
  assert.deepEqual(locs, ["/", "/cards/", "/ghost/"]);
  const diff = diffSitemap(["/", "/cards/", "/guides/", "/404.html", "/design-spike/", "/search/"], locs);
  assert.deepEqual(diff, { inSitemapNotBuilt: ["/ghost/"], builtNotInSitemap: ["/guides/"] });
});

test("internal site search remains crawlable and usable but out of the XML sitemap", () => {
  const page = readFileSync("src/pages/search.astro", "utf8");
  const robots = readFileSync("public/robots.txt", "utf8");
  assert.match(page, /<meta slot="head" name="robots" content="noindex,follow"/);
  assert.match(page, /<SearchSurface\s*\/>/);
  assert.doesNotMatch(robots, /^Disallow:\s*\/search\b/m);
  if (existsSync("dist/sitemap-0.xml")) {
    const routes = extractSitemapLocs(readFileSync("dist/sitemap-0.xml", "utf8"));
    assert.ok(routes.includes("/cards/finder/") && routes.includes("/guides/"));
    assert.ok(!routes.includes("/search/"));
    const head = readFileSync("dist/search/index.html", "utf8").split("</head>")[0];
    assert.match(head, /<meta name="robots" content="noindex,follow"/);
  }
});

test("report records headersPresent=false when the file is absent", () => {
  const r = buildStaticConfigReport({ redirects: { rules: [], problems: [] }, headers: { present: false, blocks: [], lint: lintHeaders([]) }, sitemap: { files: [], count: 0, diff: { inSitemapNotBuilt: [], builtNotInSitemap: [] } }, robots: { present: true, body: "User-agent: *" } });
  assert.equal(r.headers.present, false);
  assert.equal(r.headers.lint.missingRecommended.length, 6);
});

test("an enforced CSP satisfies the report-only recommendation", () => {
  const blocks = parseHeadersFile(RECOMMENDED_HEADERS.replace("Content-Security-Policy-Report-Only:", "Content-Security-Policy:"));
  assert.deepEqual(lintHeaders(blocks).missingRecommended, []);
});
