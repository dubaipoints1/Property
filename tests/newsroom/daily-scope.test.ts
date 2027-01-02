import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkScope, parseDailyArticle } from '../../scripts/newsroom/daily-scope.mjs';

const day = '2027-01-03';
const source = 'https://www.emirates.com/example';
const add = (path: string, after: string) => ({ path, before: null, after });
const record = add('.council/research/2027-01/2027-01-03-daily-review.json', '{}');
const example = add('src/content/news/verified-news.mdx', [
  '---', 'slug: verified-news', 'editorialReview: ai-delegated',
  'title: "Consider the alternatives"', 'description: "Read the source."',
  'publishedAt: ' + day, 'updatedAt: ' + day, 'beat: airline', 'category: news',
  'textLed: true', 'staleAfter: 2027-01-04', 'sources:', '  - ' + source,
  '---', '', '## What changes?', '', 'The [terms](' + source + ') include **conditions**.',
  '', 'Read our [guides](/guides/).', '',
].join('\n'));
const guide = add('src/content/guides/verified-guide.mdx', example.after
  .replace('verified-news', 'verified-guide').replace(/beat: [\s\S]*?sources:/, 'sources:'));
const picks = {
  path: 'src/data/newsEdition.ts',
  before: 'export const newsPicks: readonly string[] = [\n  "old",\n];\n',
  after: 'export const newsPicks: readonly string[] = [\n  "verified-news",\n  "old",\n];\n',
};
const topic = {
  path: 'src/lib/guideTopics.ts',
  before: '    guideIds: [\n      "anchor",\n    ],\n',
  after: '    guideIds: [\n      "anchor",\n      "verified-guide",\n    ],\n',
};

test('daily scope: only new articles, date-bound evidence and matching list insertions', () => {
  assert.deepEqual(checkScope([example, record, guide, picks, topic,
    add('.council/briefs/2027-01-03-verified-news.md', 'Brief'),
    add('.council/sessions/2027-01-03-daily.md', 'Session')], day), [guide.path, example.path]);
  assert.deepEqual(checkScope([guide, record], day), [guide.path]);
  assert.deepEqual(parseDailyArticle(example.path, example.after, day).sources, [source]);
});

test('daily scope: no editing, deletion, duplicate, out-of-date or unrelated file', () => {
  for (const item of [example, { ...guide, before: 'prior text' }, { ...guide, after: null },
    ...['src/data/cards.json', 'src/content/news/x/../verified-guide.mdx', '.github/workflows/test.yml',
      '.council/briefs/2027-01-03-elsewhere.mjs', '.council/briefs/2027-01-03-../x.md',
      '.council/sessions/2027-01-02-earlier.md', '.council/research/2026-12/2027-01-03-prior.md',
      '.council/research/2027-01/2027-01-03-bad.json'].map(path => add(path, guide.after))]) {
    assert.throws(() => checkScope([example, record, item], day), item.path);
  }
  assert.throws(() => checkScope([record], day));
  assert.throws(() => checkScope([example], day));
  assert.throws(() => checkScope([example, record], '2027-01-04'));
});

test('daily scope: no ambiguous metadata, unlisted sources, unsafe links or active MDX', () => {
  const md = example.after;
  for (const bad of [
    md.replace('verified-news', 'other-slug'), md.replace('ai-delegated', 'pending'),
    md.replace('ai-delegated', 'ai-delegated\neditorialReview: ai-delegated'),
    md.replace('description:', 'sponsored: true\ndescription:'), md.replace('category: news', 'category: regulation'),
    md.replace('staleAfter: 2027-01-04', 'staleAfter: 2027-01-02'),
    md.replace('textLed: true', 'textLed: false'), md.replaceAll('https:', 'http:'),
    md.replaceAll('www.emirates.com', 'user@www.emirates.com'),
    md.replace('  - ' + source, '  - https://www.emirates.com/other'),
    ...['<Box />', '<b>markup</b>', '{1+1}', 'export const a = 1', 'import x from "./x"',
      '[offsite](//other.org)', '[unsafe](javascript:void)', '[other](https://other.org)',
      '![art](/card.jpg)', '[x][ref]\n\n[ref]: data:text/plain,hi'].map(s => md + '\n' + s),
  ]) assert.throws(() => checkScope([{ ...example, after: bad }, record], day));
});

test('daily scope: registration cannot alter code, duplicate, move an anchor or add unrelated slugs', () => {
  for (const row of [
    { ...picks, after: picks.after + 'fn();' }, { ...picks, after: picks.after.replace('"old",', '') },
    { ...picks, after: picks.after.replace('"verified-news",', '"verified-news",\n  "verified-news",') },
    { ...picks, after: picks.after.replace('verified-news', 'verified-guide') },
    { ...topic, after: topic.after.replace('"anchor",\n      "verified-guide",', '"verified-guide",\n      "anchor",') },
    { ...topic, after: topic.after.replace('verified-guide', 'another') },
  ]) assert.throws(() => checkScope([example, record, guide, row], day));
});
