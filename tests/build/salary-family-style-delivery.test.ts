import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { inlineSalaryFamilyStyles, SALARY_BAND_STYLE_ROUTES } from "../../scripts/build/salary-family-style-delivery.mjs";
import { extractInlineScripts } from "../../scripts/build/csp-hashes.mjs";

const shared = "/_astro/newsreader-latin-wght-normal-site.a.woff2";
const compact = "/_astro/newsreader-latin-wght-normal-salary-bands.b.woff2";
const geist = "/_astro/geist-latin-wght-normal-site.c.woff2";
const italic = "data:font/woff2;base64,d09GMg==";
const font = (href: string) => `<link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin>`;
const face = (url: string) => `@font-face{font-family:Test;src:url("${url}")}`;
const css = face(shared) + face(geist) + ".dp-st-tracker{color:var(--ink)}";
const cssLink = '<link rel="stylesheet" href="/_astro/shared.css">';
const bandFonts = '<style data-dp-salary-band-fonts>' + face(compact) + face(italic) + '</style>';
const body = (route: string) => '<section class="dp-st-tracker"><astro-island component-url="/_astro/SalaryTransferTracker.fake.js"></astro-island></section>' + `<a href="${route}" aria-current="page">Band</a>`;
const html = (route: string, contents = body(route), faces = "") => "<html><head>" +
  `<link rel="canonical" href="https://dubaipoints.ae${route}"><script>document.title='exact';</script>` +
  faces + cssLink + font(shared) + font(geist) + '</head><body>' + contents + '</body></html>';

test("band delivery preserves original body, scripts and exact cascade; compacts only the scoped font hints", async () => {
  const dir = await mkdtemp(join(tmpdir(), "dp-band-delivery-"));
  const unscoped = ["/salary-transfer/", "/salary-transfer/calculator/", "/salary-transfer/adib/", "/salary-transfer/history/adib/"];
  const checked = [...SALARY_BAND_STYLE_ROUTES, ...unscoped];
  const file = (route: string) => join(dir, route, "index.html");
  try {
    await mkdir(join(dir, "_astro"));
    await writeFile(join(dir, "_astro/shared.css"), css);
    for (const route of checked) {
      await mkdir(join(dir, route), { recursive: true });
      await writeFile(file(route), html(route));
    }
    const last = SALARY_BAND_STYLE_ROUTES.at(-1)!;
    for (const bad of [
      html(last, body(SALARY_BAND_STYLE_ROUTES[0])),
      html(last, `<noscript>${body(last)}</noscript>`),
      html(last, body(last), bandFonts),
      html(last, body(last), bandFonts.replace(italic,"/_astro/unexpected.woff2")),
    ]) {
      await writeFile(file(last),bad);
      await assert.rejects(inlineSalaryFamilyStyles(dir,bandFonts), /identity mismatch/);
      assert.equal(await readFile(file(SALARY_BAND_STYLE_ROUTES[0]),"utf8"),html(SALARY_BAND_STYLE_ROUTES[0]));
      assert.equal(await readFile(file(last),"utf8"),bad);
    }
    await writeFile(file(last),html(last));
    const results=await inlineSalaryFamilyStyles(dir,bandFonts);
    const marker=/<style data-dp-salary-band-css="\/_astro\/shared\.css" data-dp-css-sha256="[a-f0-9]{64}">([\s\S]*?)<\/style>/;
    assert.equal(results.length,5);
    for(const {route,inlinedCount} of results) {
      assert.equal(inlinedCount,1);
      const final=await readFile(file(route),"utf8");
      assert.ok(final.includes(font(compact)+font(geist)));
      assert.ok(!final.includes(font(italic)));
      assert.ok(!final.includes(font(shared)));
      assert.equal(final.match(marker)?.[1],css);
      assert.ok(final.indexOf(bandFonts) > final.indexOf("data-dp-salary-band-css="));
      assert.equal(final.split("<body>")[1],html(route).split("<body>")[1]);
      assert.deepEqual(extractInlineScripts(final),extractInlineScripts(html(route)));
    }
    assert.ok((await inlineSalaryFamilyStyles(dir,bandFonts)).every(item=>item.inlinedCount===0));
    for (const route of unscoped) assert.equal(await readFile(file(route),"utf8"),html(route));
  } finally { await rm(dir,{recursive:true,force:true}); }
});
