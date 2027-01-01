// Opt-in regression: node scripts/audit/cards-wallet.mjs [webkit|chromium]
// Uses only local production output, with no analytics or external assets.
import assert from 'node:assert/strict';
import { webkit, chromium } from 'playwright';
import { startStaticServer } from './_lib.mjs';

const engine = process.argv[2] ?? 'webkit';
const browser = engine === 'webkit'
  ? await webkit.launch() : await chromium.launch({executablePath: process.env.DP_CHROME_PATH || undefined});
const server = await startStaticServer({distDir:'dist'});
const errors = [];
try {
  for (const [width,height] of [[440,932],[320,568],[390,844],[844,390],[1280,900]]) {
    const mobile = width <= 960;
    const ctx = await browser.newContext({
      viewport:{width,height}, colorScheme: width===320||width===844?'dark':'light',
      isMobile:mobile, hasTouch:mobile, reducedMotion:'reduce',
    });
    let releaseScripts;
    const ready = new Promise(resolve => { releaseScripts = resolve; });
    await ctx.route('**/*', async r => {
      if (new URL(r.request().url()).origin !== server.baseUrl) return r.abort();
      if (r.request().resourceType() === 'script') await ready;
      return r.continue();
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(6000);
    p.on('pageerror', e => errors.push(e.message));
    const url = server.baseUrl + '/cards/';
    const positions = () => p.locator('.cards-row-art').evaluateAll(nodes => nodes.slice(0,4).map(el => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return [x,y,width,height].map(Math.round);
    }));
    let initial;
    try {
      assert.equal((await p.goto(url,{waitUntil:'commit'})).status(),200);
      if (mobile) {
        await p.locator('#wallet-cards').waitFor({state:'attached'});
        // Simulate a slow module fetch. Do not await fonts.ready while
        // blocking deferred scripts: WebKit can hold it until load.
        await p.waitForTimeout(650);
        initial = await positions();
      }
    } finally { releaseScripts(); }
    await p.waitForLoadState('load');
    await p.evaluate(()=>document.fonts.ready);
    const visible = p.locator('[data-card-row]:visible');
    const search = p.locator('[data-wallet-search]');
    const pick = visible.locator('[data-wallet-pick]');
    const view = p.locator('[data-wallet-details]');
    const tray = p.locator('#wallet-comparison');
    const filter = id => p.locator('[data-cards-filter="'+id+'"]');
    // Measure the actual issuer image too: the compiled CSS can give the
    // right frame a 100%-high image plus an inset, overlapping its credit.
    const checkFrames = async selector => {
      const frames = p.locator(selector);
      await frames.first().locator('img').waitFor();
      assert.ok(await frames.evaluateAll(els => els.every(el => {
        const box = el.getBoundingClientRect();
        if (Math.abs(box.width / box.height - 10 / 7) > .03) return false;
        const img = el.querySelector('img');
        if (!img) return true; // Offscreen, deferred or text-only.
        const art = img.getBoundingClientRect();
        return getComputedStyle(img).objectFit === 'contain' &&
          art.width > 0 && art.height > 0 && art.top > box.top && art.left > box.left &&
          art.bottom < box.bottom && art.right < box.right;
      })), 'Image outside frame: '+selector+' at '+width);
    };
    const fits = async () => assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1), 'Page overflow: '+width);
    await filter('all').waitFor();
    await fits();
    assert.equal(await visible.count(),12);
    assert.equal(await search.isVisible(),mobile);
    assert.equal(await p.locator('[data-top-picks]').isVisible(),!mobile);
    if (mobile) {
      await pick.first().waitFor();
      assert.deepEqual(await positions(),initial,'Loading the controls moved card artwork at '+width);
      await checkFrames('.cards-row-art:visible:has(img)');
      for (const button of [view,pick.first(),...await p.locator('[data-cards-filter]').all()]) {
        const box=await button.boundingBox();
        assert.ok(box.width>=44 && box.height>=44, 'Small tap area '+JSON.stringify(box));
      }
      await view.press('Enter');
      assert.ok(await visible.first().locator('.cards-row-earn').isVisible());
      await view.press('Space');
      assert.ok(!await visible.first().locator('.cards-row-earn').isVisible());
      await search.fill('zzz-no-such-card');
      assert.equal(await visible.count(),0);
      const bank = (await p.locator('.cards-row-bank').first().textContent()).trim();
      await search.fill(bank);
      assert.ok(await visible.count() > 0);
      assert.equal(p.url(),url);
      await search.fill('');
      for (const f of ['travel','cashback','free','islamic']) {
        await filter(f).tap();
        assert.ok(await visible.count() > 0);
        assert.equal(await p.locator('[data-card-row]:visible:not([data-'+f+'])').count(),0);
      }
      await filter('all').tap();
      await p.locator('[data-cards-more]').tap();
      assert.equal(await visible.count(),24);
      await fits();
      await p.evaluate(()=>scrollTo(0,0));
      const targets = await pick.evaluateAll(nodes=>nodes.slice(0,2).map(b=>b.dataset.walletPick));
      await pick.first().tap();
      assert.equal(await tray.locator('a').getAttribute('href'), null);
      await pick.nth(1).tap();
      await fits();
      const href = await tray.locator('a').getAttribute('href');
      assert.equal(new URL(href, url).searchParams.get('cards'),targets.join(','));
      if (width===440 || width===390) {
        await tray.locator('a').tap();
        await p.waitForURL(server.baseUrl+href);
        // Compare pre-renders hidden columns for all other picker options.
        assert.deepEqual(await p.locator('.dp-compare-col[data-slug]:visible').evaluateAll(cols=>cols.map(col=>col.dataset.slug)), targets);
        await checkFrames('.dp-compare-col-head .dp-compare-card-imagebox:visible');
        await p.goBack();
        await p.waitForURL(url);
        assert.equal(await visible.count(),24);
        assert.equal(await tray.locator('a').getAttribute('href'),href);
      }
      await pick.nth(2).tap();
      await pick.nth(3).tap();
      assert.equal(await pick.nth(4).getAttribute('aria-disabled'),'true');
      await filter('free').tap();
      await tray.locator('button').tap();
      assert.ok(!await tray.isVisible());
      await filter('all').tap();
      await p.locator('#wallet-explore').press('Space');
      assert.ok(await p.locator('.wallet-explore').evaluate(el => {
        const styles = getComputedStyle(el);
        return styles.color !== styles.backgroundColor;
      }), 'Explore label must stay readable while open');
      assert.ok(await p.locator('[data-top-picks]').isVisible());
      await fits();
      if (width===440) {
        await p.locator('[data-top-picks-next]').tap();
        await p.waitForFunction(()=>document.querySelector('[data-top-picks-position]').textContent.includes('2 of'));
        await p.locator('[data-top-picks-prev]').tap();
      }
      await p.locator('#wallet-explore').press('Space');
      await filter('cashback').tap();
      const review = visible.first().locator('a.cards-row-link');
      const destination = await review.getAttribute('href');
      await review.tap();
      await p.waitForURL(server.baseUrl+destination);
      await p.goBack();
      await p.waitForURL(url);
      assert.equal(await filter('cashback').getAttribute('aria-pressed'),'true');
      if (width < 820) {
        await p.goto(server.baseUrl+'/cards/finder/');
        await checkFrames('.identity .dp-compare-card-imagebox:visible');
      }
    } else {
      assert.ok(!await pick.first().isVisible());
      await p.locator('[data-cards-more]').click();
      assert.equal(await visible.count(),await p.locator('[data-card-row]').count());
    }
    await ctx.close();
    console.log(engine,width,'OK');
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
  await server.close();
}
