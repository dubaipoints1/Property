import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { deliverFinderDetails, planFinderDetails } from "../../scripts/build/finder-detail-delivery.mjs";
import { finderDetailPath, MAX_FINDER_DETAIL_BYTES, readFinderDetail } from "../../src/scripts/finderDetailFragments.mjs";

const tail = '<p data-astro-cid-example>Unchanged card summary with &amp; accents.</p>' +
  '<div class="dp-finder-detail-label">Earn rates</div><div><dl><dt>Everyday</dt><dd>1%</dd></dl></div>' +
  '<div class="dp-finder-detail-label">Eligibility</div><div class="dp-eligibility"><ul><li>Existing term</li></ul></div>';
const card = (i: number, details = tail) => `<div class="dp-finder-tile" data-slug="card-${i}"${i > 6 ? " hidden" : ""}>` +
  '<article><h3>Exact card</h3><details class="dp-finder-card-details"><summary>Full detail</summary> ' +
  '<div class="dp-finder-match"><span data-finder-filters></span><ul data-finder-checks></ul></div>' +
  '<div class="dp-card-value-lines" data-card-value="{}">Original spend line</div> ' + details +
  ' </details></article></div>';
const page = (cards: string, pathname = "/cards/finder/") => '<!doctype html><html><head>' +
  `<link rel="canonical" href="https://dubaipoints.ae${pathname}"><script>window.scope="unchanged"</script>` +
  '</head><body><main><div id="finder-grid" class="dp-finder-grid">'+cards+'</div></main><footer>Same footer</footer></body></html>';
const defaults = Array.from({length:6},(_,i)=>card(i+1)).join("");
const pageSource = page(defaults+card(7)+card(8));
const hashOf = (body: string) => createHash("sha256").update(body).digest("hex").slice(0,24);
const response = (payload: string, contentType = "application/json; charset=utf-8") =>
  new Response(payload,{headers:{"content-type":contentType}});

test("Finder fragment planning preserves default JS-off evidence, ranker, spend slots and the original bytes after restoration", () => {
  const result = planFinderDetails(pageSource);
  assert.ok(result.html.includes(defaults));
  assert.deepEqual(result.fragments.map(x=>x.slug),["card-7","card-8"]);
  for (const fragment of result.fragments) {
    assert.equal(fragment.href,finderDetailPath(hashOf(fragment.payload)));
    assert.deepEqual(JSON.parse(fragment.payload),{slug:fragment.slug,html:tail});
  }
  const original = result.fragments.reduce((h,{hash,payload})=>h.replace(
    `<div hidden data-finder-detail-fragment="${hash}"></div>`,JSON.parse(payload).html),result.html);
  assert.equal(original,pageSource);
  assert.equal([...result.html.matchAll(/data-card-value=/g)].length,8);
  assert.equal([...result.html.matchAll(/data-finder-checks/g)].length,8);
});

test("Finder fragment planning fails closed on route, count, identity and inserted active/stateful content", () => {
  for (const html of [
    page(defaults+card(7),"/cards/compare/"),
    page(defaults),
    page(defaults+card(7)+card(7)),
    page(defaults+card(7).replace('class="dp-card-value-lines"','class="unknown"')),
    page(defaults+card(7,tail.replace("<p ","<p onclick='x()' "))),
    page(defaults+card(7,tail.replace("<dd>1%</dd>",'<script>alert(1)</script>'))),
    page(defaults+card(7,tail.replace("<dd>1%</dd>",'<dd><a href="/cards/card-7/">Review</a></dd>'))),
  ]) assert.throws(()=>planFinderDetails(html),/Finder detail/);
});

test("exact build output writes only Finder HTML and verified same-origin JSON fragment assets", async () => {
  const dir = await realpath(await mkdtemp(join(tmpdir(),"finder-detail-")));
  try {
    await mkdir(join(dir,"cards/finder"),{recursive:true});
    await mkdir(join(dir,"_astro"));
    await writeFile(join(dir,"cards/finder/index.html"),pageSource);
    await writeFile(join(dir,"cards/index.html"),"UNCHANGED");
    const result = await deliverFinderDetails(dir);
    assert.equal(result.fragments,2);
    const plan = planFinderDetails(pageSource);
    assert.equal(await readFile(join(dir,"cards/finder/index.html"),"utf8"),plan.html);
    for (const record of plan.fragments) assert.equal(await readFile(join(dir,record.href),"utf8"),record.payload);
    assert.equal(await readFile(join(dir,"cards/index.html"),"utf8"),"UNCHANGED");
  } finally { await rm(dir,{recursive:true,force:true}); }
});

test("the runtime accepts only a bounded authenticated fragment for the exact requested card", async () => {
  const payload=JSON.stringify({slug:"card-7",html:tail});
  const hash=hashOf(payload);
  assert.equal(await readFinderDetail(response(payload),"card-7",hash),tail);
  assert.throws(()=>finderDetailPath("https://example.org/escape"),/Invalid/);
  await assert.rejects(readFinderDetail(response(payload),"card-8",hash),/wrong card/);
  await assert.rejects(readFinderDetail(response(payload+" "),"card-7",hash),/Unexpected/);
  await assert.rejects(readFinderDetail(response(payload,"text/html"),"card-7",hash),/Invalid/);
  const large="x".repeat(MAX_FINDER_DETAIL_BYTES+1);
  await assert.rejects(readFinderDetail(response(large),"card-7",hashOf(large)),/length/);
});
