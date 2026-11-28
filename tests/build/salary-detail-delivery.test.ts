import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { inlineSalaryCalculatorStyles, SALARY_CALCULATOR_STYLE_ROUTE as route } from "../../scripts/build/salary-calculator-style-delivery.mjs";
import { extractInlineScripts } from "../../scripts/build/csp-hashes.mjs";

const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");
const fromRoot = (path: string) => readFile(new URL("../../" + path, import.meta.url));
const layout = "src/layouts/SalaryTransferCalculatorLayout.astro";

test("the calculator intro keeps the approved font, exact deck glyph coverage, source and licence", async () => {
  const assets = "src/assets/fonts/";
  const manifest = JSON.parse(await fromRoot(assets + "salary-calculator-italic.manifest.json").then(x => x.toString()));
  const text = await fromRoot(layout).then(x => x.toString());
  const binary = await fromRoot(assets + manifest.file);
  assert.equal(manifest.route, "/salary-transfer/calculator/");
  assert.equal(manifest.cssAlias, "Newsreader Salary Deck");
  assert.equal(binary.length, manifest.bytes);
  assert.ok(binary.length < 12 * 1024);
  assert.equal(sha(binary), manifest.sha256);
  assert.equal(sha(await fromRoot(manifest.source)), manifest.sourceSha256);
  assert.equal(sha(await fromRoot(assets + manifest.licence.file)), manifest.licence.sha256);
  assert.ok(manifest.shaping.allEqual && manifest.shaping.stringsCompared >= 32);
  assert.equal(text.match(/<p class="deck">\s*([^<>]+?)\s*<\/p>/)?.[1].replace(/\s+/g, " ").trim(), manifest.deck);
  assert.match(text, /\.dp-salary-calc-head \.deck \{ font-family: "Newsreader Salary Deck", Georgia, 'Times New Roman', serif; \}/);
  assert.ok(text.includes(`unicode-range: ${manifest.invariants.unicodeRange};`));
  assert.ok(text.includes(manifest.file));
  const ranges = manifest.invariants.unicodeRange.split(",").map((range: string) =>
    range.replace("U+", "").split("-").map(x => parseInt(x,16)));
  assert.equal(manifest.widthMetricCodepoint,0x0030);
  for (const cp of [...manifest.deck+"0"].map(c=> c.codePointAt(0))) {
    assert.ok(ranges.some(([min,max]: number[])=>cp>=min && cp<=(max??min)), String(cp));
  }
  const normal = JSON.parse(await fromRoot(assets + "salary-calculator-normal.manifest.json").then(x => x.toString()));
  const normalBinary = await fromRoot(assets + normal.file);
  assert.equal(normal.style,"normal");
  assert.equal(normal.cssAlias,"Newsreader Variable");
  assert.equal(sha(normalBinary),normal.sha256);
  assert.equal(sha(await fromRoot(normal.source)),normal.sourceSha256);
  assert.ok(normal.shaping.allEqual);
  assert.ok(normalBinary.length < 37 * 1024 && normalBinary.length === normal.bytes);
  assert.ok(text.includes(normal.file) && text.includes(`unicode-range: ${normal.invariants.unicodeRange};`));
  assert.match(normal.invariants.unicodeRange,/U\+2013-2014/);
});

test("the original ADIB mark is intact and its compact copy is a scoped full-resolution lossless PNG", async () => {
  const source = await fromRoot("public/logos/banks/adib.svg");
  const rendition = await fromRoot("public/logos/banks/compact/adib-salary.png");
  const meta = await sharp(rendition).metadata();
  assert.deepEqual([meta.format, meta.width, meta.height, meta.hasAlpha], ["png", 360, 72, true]);
  assert.ok(rendition.length < 16 * 1024);
  assert.equal(sha(source), "544bcaba5fa5660c8207c069e8cfe5163ef66ad65c6761b91e127672e4f9eccd");
  assert.equal(sha(rendition), "c6ef714851f51744aaa265adbe05e67e7ae262b3def275f5acdd2573de9716f0");
  const component = await fromRoot("src/components/BankLogo.astro").then(x => x.toString());
  assert.match(component, /Astro\.url\.pathname === "\/salary-transfer\/adib\/"\s*&&\s*slug === "adib" && decorative && size === "md" && mark\?\.src === "\/logos\/banks\/adib\.svg"/);
});

const shell = '<section class="dp-calc-shell"><astro-island component-url="/_astro/SalaryTransferCalculator.Exact.js">Calculator copy</astro-island></section>';
const sheetLink = '<link rel="stylesheet" href="/_astro/fixture.css">';
const fonts = ["/_astro/newsreader-latin-wght-normal-site.a.woff2", "/_astro/geist-latin-wght-normal-site.b.woff2"];
const fontLinks = fonts.map(href => `<link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin>`).join("");
const compact = "/_astro/newsreader-latin-wght-normal-salary-calculator.c.woff2";
const compactFace = `<style>@font-face{font-family:Newsreader;src:url(${compact})}</style>`;
const compactHints = fontLinks.replace(fonts[0],compact);
const css = fonts.map((href,i)=> `@font-face{font-family:f${i};src:url(${href})}`).join("")+".deck{color:var(--ink)}";
const fixture = (path: string, body = shell) => "<html><head>" + sheetLink + fontLinks +
  `<link rel="canonical" href="https://dubaipoints.ae${path}"><script>window.theme='untouched';</script>` +
  compactFace + "</head><body>" + body + "</body></html>";

test("only the calculator delivery inlines exact CSS, preserves body and scripts and fails closed on layout drift", async () => {
  const dir = await mkdtemp(join(tmpdir(), "dp-salary-calculator-style-"));
  const file = join(dir, route, "index.html");
  try {
    for (const path of ["_astro",route,"/salary-transfer/adib/","/salary-transfer/"]) await mkdir(join(dir,path),{recursive:true});
    await writeFile(join(dir,"_astro","fixture.css"),css);
    for (const path of ["/","/salary-transfer/","/salary-transfer/adib/"]) await writeFile(join(dir,path,"index.html"),fixture(path));
    for (const current of [fixture("/salary-transfer/adib/"),fixture(route,shell.repeat(2)),
      fixture(route,shell.replace("SalaryTransferCalculator.", "Other.")),
      fixture(route,"<noscript>"+shell+"</noscript>")]) {
      await writeFile(file,current);
      await assert.rejects(inlineSalaryCalculatorStyles(dir),/route identity mismatch/);
      assert.equal(await readFile(file,"utf8"),current);
    }
    const before=fixture(route);
    await writeFile(file,before);
    const [result]=await inlineSalaryCalculatorStyles(dir);
    const rendered=await readFile(file,"utf8");
    const marker=/<style data-dp-salary-calculator-css="\/_astro\/fixture\.css" data-dp-css-sha256="[a-f0-9]{64}">([\s\S]*?)<\/style>/;
    assert.equal(result.inlinedCount,1);
    assert.equal(rendered.match(marker)?.[1],css);
    assert.equal(rendered.replace(compactHints,"").replace(marker,sheetLink),before.replace(fontLinks,""));
    assert.deepEqual(extractInlineScripts(rendered),extractInlineScripts(before));
    assert.ok(rendered.indexOf(compactHints) >= 0 && rendered.indexOf(compactHints) < rendered.indexOf("<style"));
    assert.equal((await inlineSalaryCalculatorStyles(dir))[0].inlinedCount,0);
    for (const path of ["/","/salary-transfer/","/salary-transfer/adib/"]) assert.equal(await readFile(join(dir,path,"index.html"),"utf8"),fixture(path));
  } finally { await rm(dir,{recursive:true,force:true}); }
});
