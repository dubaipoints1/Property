/** Independent, free, static observations. Never update the native monitor's
 * cursor, dispatch a scrape, follow a discovered URL or write product data. */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { PRESS_PAGES, readCardUrls } from './_routing.mjs';
import { inspectPage } from './card-coverage.mjs';

// The legacy comparison route redirects to a generic comparison page.
const LIVE_PLUS = 'https://www.hsbc.ae/credit-cards/products/live-plus/';
const ADCB_LULU = 'https://www.adcb.com/en/personal/cards/credit-cards/adcb-lulu-titanium-gold-credit-card';
const ENBD = 'https://www.emiratesnbd.com/en/media-center';
const FAB = 'https://www.bankfab.com/en-ae/about-fab/group/in-the-media';
const ENBD_MAP = 'https://www.emiratesnbd.com/sitemap-en.xml';
const digest = text => createHash('sha256').update(text).digest('hex');
const gap = reason => ({ reason });

// The Emirates NBD press page loads via Javascript and its embedded examples
// can be months old. Compare only static media paths in its English sitemap.
async function mediaPaths(fetchPage) {
  const res = await fetchPage(ENBD_MAP, {
    redirect: 'manual', signal: AbortSignal.timeout(30_000),
    headers: { Accept: 'application/xml,text/xml', 'User-Agent': 'DubaiPoints-Coverage/1.0' },
  });
  if (res.status !== 200 || !/^(application|text)\/xml(?:;|$)/i.test(res.headers.get('content-type') ?? '')) {
    await res.body?.cancel();
    return gap('sitemap-status-or-format');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of res.body) {
    size += chunk.byteLength;
    if (size > 4 * 1024 * 1024) return gap('sitemap-byte-limit');
    chunks.push(chunk);
  }
  const xml = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks));
  if (!/<urlset\b/.test(xml) || !/<\/urlset>\s*$/.test(xml) || /<!/.test(xml)) return gap('invalid-sitemap');
  return pathSignal(xml, /<loc>https:\/\/www\.emiratesnbd\.com\/en\/media-center\/([^<\s?#]+)<\/loc>/gi);
}

function pathSignal(html, pattern) {
  const paths = [...new Set(Array.from(html.matchAll(pattern), match => match[1]))].sort();
  return paths.length ? { hash: digest(paths.join('\n')), releasePaths: paths.length } : gap('empty-media-index');
}

async function observe(url, fetchPage) {
  // The four FAB products lost on 25 Dec exceeded the inventory scan's
  // 8-second ceiling. Preserve a single request, all byte limits and the
  // per-bank serial queue. Leave the inventory scan itself unchanged.
  const timeout = url === FAB || url === ENBD ? 30_000 :
    url.startsWith('https://www.bankfab.com/en-ae/personal/credit-cards/') ? 20_000 : null;
  const read = timeout
    ? (input, init) => fetchPage(input, { ...init, signal: AbortSignal.timeout(timeout) })
    : fetchPage;
  const page = await inspectPage(url, read);
  if (page.state !== 'read') return gap(page.httpStatus ? 'http-' + page.httpStatus : page.reason);
  const html = page.html.replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|template|noscript)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi, ' ');
  const title = html.match(/<title\b[^>]*>([^<]+)/i)?.[1] ?? '';
  if (!title.trim() || /not found|access denied|page unavailable|error 404/i.test(title)) return gap('missing-or-error-title');
  if (url === ENBD) {
    if (!/media cent(er|re)/i.test(title)) return gap('unexpected-media-title');
    return mediaPaths(fetchPage);
  }
  if (url === FAB) {
    return pathSignal(html, /<a\b[^>]{0,2048}\shref=["'](?:https:\/\/www\.bankfab\.com)?\/en-ae\/about-fab\/group\/in-the-media\/([a-z0-9-]+)\/?["']/gi);
  }
  // Keep punctuation and digits (including decimal points); never extract
  // terms. Static-page drift may reflect layout changes, not product changes.
  const body = html.match(/<body\b[^>]*>([\s\S]*?)<\/body\s*>/i)?.[1] ?? '';
  const text = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (url === LIVE_PLUS && !/live\+/i.test(title)) return gap('unexpected-live-plus-title');
  // The ADCB page can use “5 Lulu Points | ADCB UAE” as its title.
  // Require the exact product in the visible body too. A 403, empty page,
  // generic rewards page or script-only product name is still a gap.
  if (url === ADCB_LULU && !/\bADCB LuLu Titanium Credit Card\b/i.test(text)) {
    return gap('missing-lulu-product-name');
  }
  const luluTitle = url === ADCB_LULU && /^\d+ Lulu Points \| ADCB UAE$/i.test(title.trim());
  const productTitle = luluTitle || /\b(cards?|credit)\b/i.test(title) ||
    (url === 'https://www.sc.com/ae/credit-cards/platinum-x-cashback/' && /^Platinum X\b/i.test(title));
  if (text.length < 250 || !productTitle || !/\b(cards?|credit)\b/i.test(text)) {
    return gap('insufficient-product-content');
  }
  return { hash: digest(text) };
}

export async function scanBanks(previous, fetchPage = fetch) {
  if (previous !== undefined && (previous?.version !== 1 || !Array.isArray(previous.rows) || !previous.rows.length)) {
    throw new Error('Invalid bank signal state');
  }
  const old = new Map();
  for (const row of previous?.rows ?? []) {
    if (typeof row?.url !== 'string' || old.has(row.url) ||
        (row.hash !== undefined ? !/^[a-f0-9]{64}$/.test(row.hash) || !Number.isFinite(Date.parse(row.lastRead)) : !row.reason)) {
      throw new Error('Invalid bank signal row');
    }
    old.set(row.url, row);
  }
  const products = readCardUrls().product.map(url =>
    url === 'https://www.hsbc.ae/credit-cards/compare/live-plus-credit-card' ? LIVE_PLUS : url);
  const urls = [...products, ENBD, FAB];
  if (![ENBD, FAB].every(url => PRESS_PAGES.includes(url)) || urls.length > 160 || new Set(urls).size !== urls.length) {
    throw new Error('Bank signal scope needs review');
  }
  const rows = [];
  // A single in-flight request per bank; at most four hosts in parallel.
  const groups = Object.values(Object.groupBy(urls, url => new URL(url).hostname));
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (groups.length) {
      for (const url of groups.shift()) {
        const prior = old.get(url);
        let result;
        try { result = await observe(url, fetchPage); }
        catch { result = gap('unavailable'); }
        const kind = url === ENBD || url === FAB ? 'press' : 'product';
        if (result.reason) {
          rows.push({ url, kind, state: 'gap', reason: result.reason, hash: prior?.hash,
            lastRead: prior?.lastRead, alert: prior?.reason !== result.reason });
        } else {
          const state = !prior?.hash ? 'baseline' : prior.hash === result.hash ? 'same' : 'changed';
          rows.push({ url, kind, state, ...result, lastRead: new Date().toISOString(), alert: state === 'changed',
            ...(prior?.hash ? { comparedWith: prior.lastRead } : {}),
            ...(prior?.state === 'gap' ? { readableAgain: true } : {}) });
        }
      }
    }
  }));
  return { version: 1, observedAt: new Date().toISOString(), rows: rows.sort((a,b) => a.url.localeCompare(b.url)) };
}

export function renderSignals(report) {
  const lines = ['## Independent bank signals — ' + report.observedAt, '',
    'Static pages and release paths only (Emirates NBD: English sitemap plus index check). Not verified terms, a restored native monitor or evidence for a missed interval. Review changes with the issuing bank source.', ''];
  for (const kind of ['product', 'press']) {
    const rows = report.rows.filter(r => r.kind === kind);
    lines.push('- ' + kind + ': ' + rows.length + ' attempted; ' + ['baseline','changed','same','gap']
      .map(key => key + ': ' + rows.filter(r => r.state === key).length).join('; '));
  }
  const blocked = Object.groupBy(report.rows.filter(r => r.state === 'gap' && r.reason === 'http-403'),
    row => new URL(row.url).hostname);
  for (const [host, rows] of Object.entries(blocked)) {
    lines.push('- Access denied: ' + host + ' (' + rows.length +
      '). Manual source review required; no automatic retry or substitute URL.');
  }
  const returned = report.rows.filter(row => row.readableAgain);
  if (returned.length) {
    lines.push('', 'Readable again after a static gap (not backfill):');
    for (const row of returned) {
      lines.push('- ' + (row.comparedWith ? row.state + ' since ' + row.comparedWith : 'first baseline only') + ': <' + row.url + '>');
    }
  }
  lines.push('');
  // Include continuing holes in the summary without re-alerting each run.
  // Otherwise a report with 16 gaps can show only the four new failures.
  for (const row of report.rows.filter(r => r.alert || r.state === 'gap')) {
    lines.push('- ' + (row.reason ?? row.state) + (row.alert ? '' : ' (ongoing)') + ': <' + row.url + '>');
  }
  return lines.join('\n') + '\n';
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = 'data/bank-signals/latest.json';
  const report = await scanBanks(existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : undefined);
  const summary = renderSignals(report);
  console.log(summary);
  mkdirSync('data/bank-signals', { recursive: true });
  writeFileSync(file, JSON.stringify(report, null, 2) + '\n');
  writeFileSync('bank-signal-summary.md', summary);
  if (process.env.GITHUB_OUTPUT) writeFileSync(process.env.GITHUB_OUTPUT,
    'notify=' + report.rows.some(row => row.alert) + '\n', { flag: 'a' });
}
