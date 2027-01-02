// The scheduled desk can add prose and dated evidence, not arbitrary MDX or
// build code. Check untrusted content as data before running Astro or tests.
import { parseDocument } from 'yaml';
import { unified } from 'unified';
import markdown from 'remark-parse';
import mdx from 'remark-mdx';
import gfm from 'remark-gfm';

const parser = unified().use(markdown).use(gfm).use(mdx);
const prose = new Set(['root', 'heading', 'paragraph', 'text', 'emphasis', 'strong', 'list', 'listItem', 'link', 'break', 'thematicBreak', 'blockquote', 'table', 'tableRow', 'tableCell']);
const article = /^src\/content\/(news|guides)\/([a-z0-9]+(?:-[a-z0-9]+)*)\.mdx$/;
const newsIndex = 'src/data/newsEdition.ts';
const guideIndex = 'src/lib/guideTopics.ts';
const fields = ['slug', 'title', 'description', 'publishedAt', 'updatedAt', 'sources', 'relatedCards', 'relatedPrograms', 'editorialReview'];

function requireThat(ok, issue) {
  if (!ok) throw new Error('Daily release: ' + issue);
}

function date(value) {
  return typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) && Number.isFinite(Date.parse(value))
    && new Date(value).toISOString().slice(0, 10) === value;
}

function source(s) {
  if (typeof s !== 'string' || !/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(?:[/?#][^\s\\<>]*)?$/i.test(s)) return false;
  const u = new URL(s);
  return !/(?:^|\.)(?:localhost|local|internal|invalid|example|test)$/.test(u.hostname);
}

function checkBody(body, sources) {
  const cited = new Set();
  function visit(node) {
    requireThat(prose.has(node.type), 'unsupported Markdown: ' + node.type);
    if (node.type === 'link') {
      if (sources.includes(node.url)) cited.add(node.url);
      else requireThat(/^(?:\/(?!\/)[\w/-]*(?:#[\w-]+)?|#[\w-]+)$/.test(node.url), 'unlisted or unsafe link');
    }
    node.children?.forEach(visit);
  }
  visit(parser.parse(body));
  requireThat(cited.size === sources.length, 'cite each primary source in the body');
}

export function parseDailyArticle(path, after, day) {
  const [, section, slug] = article.exec(path) ?? [];
  requireThat(section && date(day) && !/[\x00-\x09\x0b-\x1f\x7f\u2028\u2029<{}]/.test(after), 'non-plain daily article ' + path);
  const header = /^---\n([\s\S]*?)\n---\n/.exec(after);
  requireThat(header, 'missing frontmatter ' + path);
  const doc = parseDocument(header[1], { uniqueKeys: true });
  requireThat(!doc.errors.length && !doc.warnings.length, 'ambiguous frontmatter');
  const data = doc.toJS({ maxAliasCount: 0 });
  const allowed = section === 'news'
    ? [...fields, 'relatedBanks', 'beat', 'category', 'staleAfter', 'textLed']
    : [...fields, 'metaDescription'];
  requireThat(data && Object.keys(data).every(k => allowed.includes(k)) && data.slug === slug &&
    data.editorialReview === 'ai-delegated' && data.publishedAt === day && data.updatedAt === day, 'wrong identity, disclosure or date');
  for (const key of ['title', 'description', 'metaDescription']) {
    if (key === 'metaDescription' && !(key in data)) continue;
    requireThat(typeof data[key] === 'string' && data[key].trim() && !/[\x00-\x1f<>]/.test(data[key]), 'invalid ' + key);
  }
  for (const key of ['relatedCards', 'relatedPrograms', 'relatedBanks']) {
    if (key in data) requireThat(Array.isArray(data[key]) && data[key].every(id => typeof id === 'string' && /^[a-z0-9-]+$/.test(id)), 'invalid ' + key);
  }
  if (section === 'news') {
    requireThat(data.textLed === true && date(data.staleAfter) && data.staleAfter >= day, 'missing text-led flag or invalid expiry');
    requireThat(['airline','banking','hotel'].includes(data.beat) &&
      ['news','deal-update','card-launch','salary-transfer','programme-change'].includes(data.category), 'invalid or reserved desk/category');
  }
  const urls = data.sources;
  requireThat(Array.isArray(urls) && urls.length && urls.every(source) && new Set(urls).size === urls.length, 'invalid primary sources');
  const keys = Object.keys(data);
  const lines = header[1].split('\n');
  requireThat(lines.length === keys.length + urls.length &&
    lines.filter(line => !line.startsWith('  - ')).every((line, i) => line.startsWith(keys[i] + ':')) &&
    header[1].includes(['sources:', ...urls.map(url => '  - ' + url)].join('\n')), 'use single-line fields and a sources block list');
  checkBody(after.slice(header[0].length), urls);
  return data;
}

// Preserve every byte in both source files. Permit only canonical quoted
// slugs inside the intended array, never replacements or arbitrary code.
function checkIndex({ path, before, after }, ids) {
  requireThat(typeof before === 'string' && before !== after, 'missing index base');
  const news = path === newsIndex;
  const opener = news ? 'export const newsPicks: readonly string[] = [' : '    guideIds: [';
  const indent = news ? '  ' : '      ';
  const old = before.split('\n');
  const added = new Set();
  let i = 0;
  let insert = false;
  for (const line of after.split('\n')) {
    if (i < old.length && line === old[i]) {
      insert = news ? line === opener : i > 0 && old[i - 1] === opener && /^      "[a-z0-9-]+",$/.test(line);
      i++;
    } else {
      const id = line.slice(indent.length + 1, -2);
      requireThat(insert && ids.has(id) && !added.has(id) && line === indent + '"' + id + '",'
        && !old.includes(line), 'invalid index insertion ' + path);
      added.add(id);
    }
  }
  requireThat(i === old.length && added.size > 0, 'index deletion or empty registration');
}

export function checkScope(changes, day) {
  requireThat(date(day) && Array.isArray(changes), 'bad day or diff');
  const seen = new Set();
  const ids = { news: new Set(), guides: new Set() };
  const paths = [];
  const month = day.slice(0, 7);
  const research = '.council/research/' + month + '/' + day + '-';
  for (const { path, before, after } of changes) {
    requireThat(typeof path === 'string' && !seen.has(path) && typeof after === 'string' && after.trim() && !after.includes('\0'), 'bad, removed or duplicate file');
    seen.add(path);
    if (path === newsIndex || path === guideIndex) continue;
    requireThat(before === null, 'existing file touched ' + path);
    const match = article.exec(path);
    if (match) {
      parseDailyArticle(path, after, day);
      paths.push(path);
      ids[match[1]].add(match[2]);
      continue;
    }
    const prefix = ['.council/briefs/' + day + '-', '.council/sessions/' + day + '-', research].find(p => path.startsWith(p));
    requireThat(prefix && /^[a-z0-9]+(?:-[a-z0-9]+)*\.(?:md|json)$/.test(path.slice(prefix.length)), 'out-of-scope file ' + path);
    if (path.endsWith('.json')) {
      requireThat(prefix === research, 'JSON only in research');
      JSON.parse(after);
    }
  }
  requireThat(paths.length && seen.has(research + 'daily-review.json'), 'no article or missing daily review');
  for (const change of changes) {
    if (change.path === newsIndex) checkIndex(change, ids.news);
    if (change.path === guideIndex) checkIndex(change, ids.guides);
  }
  return paths.sort();
}
