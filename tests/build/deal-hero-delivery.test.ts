import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { assetJob, referencedCompactAssets } from "../../scripts/images/build-compact-assets.mjs";
import { compactLogoSrcset, dealHeroArtPolicy, dealHeroLogo } from "../../src/lib/stockDerivatives.ts";

test("the measured hero art whitelist excludes listing, non-target, and unverified SVG delivery", () => {
  assert.equal(dealHeroArtPolicy("adib-careem-food-30pct"),undefined);
  assert.equal(dealHeroArtPolicy("adib-lulu-thursdays-20pct"),undefined);
  assert.equal(dealHeroArtPolicy("enbd-yas-island-parks-30pct"),undefined);
  assert.equal(dealHeroArtPolicy("hasOwnProperty"),undefined);
  assert.equal(dealHeroArtPolicy("citi-dubai-parks-15pct"),undefined);
  const dib = dealHeroArtPolicy("dib-mann-marzi-15pct");
  assert.deepEqual(dib,{merchant:"mann-marzi",bank:"dib-white"});
  assert.equal(dealHeroLogo("/logos/banks/adib.svg","bank","adib"),undefined);
  assert.equal(dealHeroLogo("/logos/partners/mann-marzi.png","merchant","other"),undefined);
  assert.equal(dealHeroLogo("/logos/partners/mann-marzi.png","bank","mann-marzi"),undefined);
  const visual=readFileSync("src/components/deals/DealVisual.astro","utf8");
  assert.match(visual,/import\.meta\.env\.PROD && coverSize === "hero" && Astro\.url\.pathname ===/);
  assert.match(visual,/stock\?\.source === "pexels"/);
  assert.match(visual,/picture style="display:contents"/);
  assert.match(visual,/image\/webp.*media=\{heroLogo\.losslessMedia\}/);
  assert.doesNotMatch(visual,/IntersectionObserver|data-src|fetchpriority/);
});

test("hero srcset truthful sizes use mark/panel geometry with DIB bank separately, retaining the original fallback", () => {
  const dib = dealHeroLogo("/logos/banks/dib-white.png","bank","dib-white")!;
  assert.equal(dib.sizes,"44.69px");
  assert.equal(dib.srcset,"/logos/banks/compact/dib-white-192.png 192w, /logos/banks/dib-white.png 243w");
  const logo = dealHeroLogo("/logos/partners/mann-marzi.png","merchant","mann-marzi")!;
  assert.equal(logo.sizes,"(max-width: 472px) calc(56vw - 17.92px), 246.4px");
  assert.ok(logo.srcset.endsWith("/logos/partners/mann-marzi.png 1094w"));
  assert.match(logo.lossless!,/mann-marzi-400\.webp 400w/);
  assert.match(logo.lossless!,/mann-marzi-760\.webp 760w$/);
  assert.equal(logo.losslessMedia,"(max-resolution: 3dppx)");
  const dnata = dealHeroLogo("/logos/partners/dnata.png","merchant","dnata")!;
  assert.match(dnata.srcset,/dnata-400\.png 400w/);
  assert.ok(dnata.srcset.endsWith("/logos/partners/dnata.png 800w"));
  assert.doesNotMatch(compactLogoSrcset("/logos/partners/dnata.png")!,/400w/);
  assert.equal(dnata.lossless,undefined);
  const guru=dealHeroLogo("/logos/partners/800carguru.png","merchant","800carguru")!;
  assert.equal(guru.sizes,"(max-width: 472px) calc(23.625vw - 7.56px), 103.95px");
  assert.ok((0.23625*(412-32)*1.75)<168);
  assert.ok((0.23625*440*3)<360);
  assert.match(guru.lossless!,/^\/logos\/partners\/compact\/800carguru-168\.webp 168w,/);
  assert.match(guru.srcset,/800carguru\.png 512w$/);
  const zed=dealHeroLogo("/logos/partners/zed.png","merchant","zed")!;
  assert.equal(zed.sizes,guru.sizes);
  assert.match(zed.srcset,/zed-192\.png 192w.*zed\.png 512w$/);
  assert.equal(zed.lossless,undefined);
  const binsina=dealHeroLogo("/logos/partners/binsina.png","merchant","binsina")!;
  assert.match(binsina.lossless!,/binsina-374\.webp 374w/);
  assert.equal(binsina.losslessMedia,"(max-resolution: 1.948dppx)");
  assert.match(binsina.srcset,/binsina\.png 517w$/);
  assert.deepEqual(dealHeroArtPolicy("sc-journey-duty-free-10pct-cashback"),{avif:true});
});

test("new referenced derivatives name exactly the permitted approved PNG originals", async () => {
  const needed=referencedCompactAssets('<source srcset="/logos/partners/compact/mann-marzi-400.webp 400w"><img srcset="/logos/partners/compact/dnata-400.png 400w">');
  assert.deepEqual(needed,["logos/partners/compact/mann-marzi-400.webp","logos/partners/compact/dnata-400.png"]);
  const empty = new Map();
  assert.deepEqual(assetJob(needed[0],empty),{source:"logos/partners/mann-marzi.png",width:400,logo:true,format:"lossless-webp"});
  assert.deepEqual(assetJob(needed[1],empty),{source:"logos/partners/dnata.png",width:400,logo:true});
  assert.deepEqual(assetJob("logos/partners/compact/800carguru-168.webp",empty),
    {source:"logos/partners/800carguru.png",width:168,logo:true,format:"lossless-webp"});
  for (const bad of ["logos/partners/compact/other-400.png","logos/partners/compact/lulu-400.png","logos/banks/compact/dib-white-400.png",
    "logos/partners/compact/mann-marzi-777.webp","logos/partners/compact/dnata-400.webp","logos/partners/compact/zed-400.png",
    "logos/partners/compact/800carguru-160.webp"]) {
    assert.throws(()=>assetJob(bad,empty),/Unexpected compact asset/);
  }
  for (const [name,width] of [["mann-marzi",400],["800carguru",168],["binsina",374]] as const) {
    const src=`public/logos/partners/${name}.png`;
    const dimensions=()=>sharp(src).resize({width,withoutEnlargement:true}).ensureAlpha();
    const base = await dimensions().raw().toBuffer();
    const webp = await dimensions().webp({lossless:true,effort:6}).toBuffer();
    const decoded = await sharp(webp).ensureAlpha().raw().toBuffer();
    assert.equal(decoded.length,base.length);
    for(let i=0;i<decoded.length;i+=4) {
      // A codec may discard RGB under fully transparent pixels, but never
      // change alpha or any colour visible in its retained mark.
      assert.equal(decoded[i+3],base[i+3]);
      if (base[i+3]) assert.equal(decoded.readUInt32BE(i),base.readUInt32BE(i));
    }
  }
});
