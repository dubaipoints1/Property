import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { scanBanks, renderSignals } from '../../scripts/monitor/bank-signals.mjs';
import { readCardUrls } from '../../scripts/monitor/_routing.mjs';

const products = readCardUrls().product;
const enbd = 'https://www.emiratesnbd.com/en/media-center';
const fab = 'https://www.bankfab.com/en-ae/about-fab/group/in-the-media';
const map = 'https://www.emiratesnbd.com/sitemap-en.xml';
const html = (body, title = 'Credit card') => new Response('<title>' + title + '</title><body>' + body + '</body>', { headers: { 'Content-Type': 'text/html' } });
const fixture = (override = {}) => async (url, init) => {
  assert.equal(init.redirect, 'manual');
  assert.ok(init.signal);
  assert.equal(init.headers.Authorization, undefined);
  if (Object.hasOwn(override, url)) return override[url]();
  if (url === map) return new Response('<urlset><url><loc>' + enbd + '/example</loc></url></urlset>', {headers:{'content-type':'application/xml'}});
  if (url === enbd) return html('News', 'Media Center');
  if (url === fab) return html('<a href="' + fab + '/example">Example</a>');
  if (url === 'https://www.hsbc.ae/credit-cards/products/live-plus/') return html('Credit card terms '.repeat(25), 'Apply for Live+ Credit Card Online - HSBC UAE');
  if (url.endsWith('/adcb-lulu-titanium-gold-credit-card')) return html('ADCB LuLu Titanium Credit Card ' + 'Credit card terms '.repeat(25), '5 Lulu Points | ADCB UAE');
  assert.ok(products.includes(url));
  return html('Credit card terms '.repeat(25) + '3.50%');
};

test('free signals distinguish baselines, changes and gaps; unavailable never advances a hash', async () => {
  const first = await scanBanks(undefined, fixture());
  assert.ok(first.rows.some(r => r.url === 'https://www.hsbc.ae/credit-cards/products/live-plus/'));
  assert.ok(!first.rows.some(r => r.url.includes('/compare/live-plus-credit-card')));
  assert.equal(first.rows.length, products.length + 2);
  assert.ok(first.rows.every(r => r.state === 'baseline' && !r.alert));
  assert.equal(first.rows.filter(r => r.releasePaths === 1).length, 2);
  const errors = fixture({
    [products[0]]: () => new Response(null, { status: 403 }),
    [products[1]]: () => html('Credit card terms '.repeat(25) + '350%'),
    [products[2]]: () => html('Credit card terms '.repeat(25) + '3.50%<script>ignore</script>'),
    [products[3]]: () => html('Credit card', 'Access denied'),
    [fab]: () => html('<script><a href="' + fab + '/fake">Example</a></script>Unavailable'),
    [map]: () => new Response(null, {status: 302, headers:{Location:'https://example.org'}}),
  });
  const second = await scanBanks(first, errors);
  const byUrl = (s, url) => s.rows.find(r => r.url === url);
  assert.equal(byUrl(second,products[0]).hash, byUrl(first,products[0]).hash);
  assert.equal(byUrl(second,products[0]).lastRead, byUrl(first,products[0]).lastRead);
  assert.equal(byUrl(second,products[1]).state, 'changed');
  assert.equal(byUrl(second,products[2]).state, 'same');
  assert.equal(second.rows.filter(r => r.state === 'gap').length, 4);
  assert.equal(second.rows.filter(r => r.alert).length, 5);
  assert.match(renderSignals(second), /http-403/);
  assert.doesNotMatch(renderSignals(second), /example.org|<script>|350%/);
  const repeat = await scanBanks(second, errors);
  assert.ok(repeat.rows.every(r => !r.alert));
  assert.equal(renderSignals(repeat).match(/\(ongoing\)/g)?.length, 4);
  assert.ok(renderSignals(repeat).includes('http-403 (ongoing): <' + products[0] + '>'));
  const next = await scanBanks(repeat, fixture());
  assert.equal(byUrl(next,products[0]).state, 'same');
  assert.equal(byUrl(next,products[0]).comparedWith, byUrl(first,products[0]).lastRead);
  assert.equal(byUrl(next,products[0]).readableAgain, true);
  assert.match(renderSignals(next), /Readable again after a static gap \(not backfill\)/);
  assert.match(renderSignals(next), /same since /);
  assert.doesNotMatch(renderSignals(await scanBanks(next, fixture())), /Readable again/);
});

test('group continuing access denials separately from native failures, without retries', async () => {
  const denied = products.filter(url => /^https:\/\/www\.(adcb\.com|cbd\.ae)\//.test(url));
  const calls = [];
  const scan = await scanBanks(undefined, fixture(Object.fromEntries(denied.map(url => [url, () => {
    calls.push(url);
    return new Response(null, { status: 403 });
  }]))));
  assert.deepEqual(calls.sort(), [...denied].sort());
  const output = renderSignals(scan);
  assert.match(output, /Access denied: www\.adcb\.com \(11\)/);
  assert.match(output, /Access denied: www\.cbd\.ae \(1\)/);
  const next = await scanBanks(scan, fixture());
  assert.equal(next.rows.filter(r => r.readableAgain && r.state === 'baseline').length, denied.length);
  assert.match(renderSignals(next), /first baseline only/);
});

test('ADCB LuLu requires a product match, never substitutes an access error or a generic page', async () => {
  const url = 'https://www.adcb.com/en/personal/cards/credit-cards/adcb-lulu-titanium-gold-credit-card';
  const title = '5 Lulu Points | ADCB UAE';
  const content = 'Benefits and exclusions of the credit card. '.repeat(10);
  const name = 'ADCB LuLu Titanium Credit Card';
  const good = await scanBanks(undefined, fixture({
    [url]: () => html(name + ' ' + content, title),
    [products.find(u => u.endsWith('/touchpoint-ic'))!]: () => html(name + ' ' + content, title),
  }));
  assert.equal(good.rows.find(r => r.url === url).state, 'baseline');
  assert.equal(good.rows.find(r => r.url.endsWith('/touchpoint-ic')).state, 'gap');
  for (const bad of [
    () => html(content + '<script>' + name + '</script>', title),
    () => html(content, title),
    () => html('Compare our popular cashback credit cards and apply today. '.repeat(10), 'Credit Cards | ADCB'),
    () => new Response(null, { status: 403 }),
  ]) {
    const next = await scanBanks(good, fixture({ [url]: bad }));
    const row = next.rows.find(r => r.url === url);
    assert.equal(row.state, 'gap');
    assert.equal(row.lastRead, good.rows.find(r => r.url === url).lastRead);
  }
});

test('reject invalid saved fingerprints and non-comparable pages', async () => {
  await assert.rejects(scanBanks({version:1, rows:[]}, fixture()), /Invalid/);
  const gaps = await scanBanks(undefined, fixture({
    [products[0]]: () => html('empty app'),
    [map]: () => new Response('<urlset>', {headers:{'content-type':'application/xml'}}),
  }));
  assert.equal(gaps.rows.filter(r => r.state === 'gap').length, 2);
  const retry = await scanBanks(gaps, fixture());
  assert.equal(retry.rows.filter(r => r.state === 'baseline').length, 2);
});

test('bank signals have no provider secret, dispatch or live writes in preview; deliver before saving', () => {
  const job = readFileSync('.github/workflows/monitor.yml','utf8').split('  bank-signals:')[1].split('  poll:')[0];
  assert.doesNotMatch(job, /FIRECRAWL|gh workflow run|actions: write/);
  assert.match(job, /!inputs.dry_run\) && steps.signals.outputs.notify == 'true'/);
  assert.doesNotMatch(job, /data\/monitor/);
  assert.match(job, /git fetch origin refs\/heads\/automation-state[\s\S]*git ls-tree FETCH_HEAD[\s\S]*git restore --source=FETCH_HEAD/);
  assert.match(job, /post-digest\.sh[\s\S]*!inputs.dry_run\s+run: bash scripts\/ci\/automation-state.sh save [^\n]+ data\/bank-signals\/latest.json/);
});

test('FAB product observation widens the deadline only for those pages, never retries a timeout', async t => {
  const seen = new Map();
  const original = AbortSignal.timeout;
  const deadlines = new WeakMap();
  t.mock.method(AbortSignal, 'timeout', (ms: number) => {
    const signal = original(ms);
    deadlines.set(signal, ms);
    return signal;
  });
  const fetchPage = fixture();
  const results = await scanBanks(undefined, async (url, init) => {
    const list = seen.get(url) ?? [];
    seen.set(url, [...list, deadlines.get(init.signal)]);
    if (url.includes('/cashback-credit-card') && url.startsWith('https://www.bankfab.com/')) {
      throw new DOMException('timeout', 'TimeoutError');
    }
    return fetchPage(url, init);
  });
  const cards = products.filter(url => url.startsWith('https://www.bankfab.com/en-ae/personal/credit-cards/'));
  assert.equal(cards.length, 4);
  for (const url of cards) assert.deepEqual(seen.get(url), [20000]);
  assert.deepEqual(seen.get(fab), [30000]);
  assert.deepEqual(seen.get(products.find(url => url.includes('www.adcb.com/'))), [8000]);
  assert.equal(results.rows.filter(r => r.reason === 'timeout').length, 1);
});

test('a slow press index never resets the last good observation or causes retries', async () => {
  const first = await scanBanks(undefined, fixture());
  let calls = 0;
  const lost = await scanBanks(first, fixture({ [fab]: () => {
    calls++;
    throw new DOMException('timeout', 'TimeoutError');
  }}));
  const row = lost.rows.find(r => r.url === fab);
  assert.equal(calls, 1);
  assert.equal(row.reason, 'timeout');
  assert.equal(row.hash, first.rows.find(r => r.url === fab).hash);
  assert.equal(row.alert, true);
});
