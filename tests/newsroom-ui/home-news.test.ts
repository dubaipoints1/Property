import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse } from "@astrojs/compiler";
import {
  selectHomeNews, selectHomeGuides, orderNews, partitionNewsEdition,
  newsDeskLabel, newsCategoryLabel, currentReporting, editionGuide,
} from "../../src/lib/homeNews.ts";

const news = (id: string, day: number, updatedDay = day, photo = false) => ({
  id, data: { category: "programme-change", publishedAt: new Date(Date.UTC(2026, 10, day)), updatedAt: new Date(Date.UTC(2026, 10, updatedDay)), photo },
});
const guide = (id: string, updatedDay: number) => ({
  id, data: { publishedAt: new Date("2026-01-01T00:00:00Z"), updatedAt: new Date(Date.UTC(2026, 10, updatedDay)) },
});

test("six latest genuine news entries use publication dates, not updates or photographs", () => {
  const entries = [news("older-rechecked", 1, 30, true), ...Array.from({ length: 8 }, (_, i) => news(`report-${i + 2}`, i + 2))];
  const input = [...entries];
  const dates = entries.map(entry => entry.data.publishedAt.toISOString());
  const selected = selectHomeNews(entries);
  assert.deepEqual(selected.map(entry => entry.id), ["report-9", "report-8", "report-7", "report-6", "report-5", "report-4"]);
  assert.deepEqual(entries, input, "selection must not sort the collection in place");
  assert.deepEqual(entries.map(entry => entry.data.publishedAt.toISOString()), dates);
  assert.equal(selected[0], entries.at(-1), "selection retains the original entry and metadata");
});

test("news and guide selectors keep independent chronology for the mixed editorial strip", () => {
  const reporting = Array.from({ length: 7 }, (_, i) => news(`report-${i}`, i + 1));
  const guides = [guide("old-review", 1), guide("review-c", 30), guide("review-b", 29), guide("review-a", 28)];
  assert.equal(selectHomeNews(reporting).length, 6);
  assert.deepEqual(selectHomeGuides(guides).map(entry => entry.id), ["review-c", "review-b", "review-a"]);
  const strip = readFileSync("src/components/HomeEditorialStrip.astro", "utf8");
  assert.match(strip, /selectHomeReporting\(await getCollection\("news"\),/);
  assert.match(strip, /selectHomeGuides\(guides\.filter/);
  assert.match(strip, /const \[nextHeadline\] = headlines/);
  assert.match(strip, /orderNews\(\[lead, nextHeadline\]\)\[0\] === lead/,
    "the newest headline uses publication order, including same-day tie breaks");
});

test("deduplicated selection produces unique route URLs with deterministic same-date ordering", () => {
  const entries = [news("same", 3), news("z-last", 5), news("a-first", 5), news("same", 4)];
  const selected = selectHomeNews(entries);
  assert.deepEqual(selected.map(entry => entry.id), ["a-first", "z-last", "same"]);
  const urls = selected.map(entry => `/news/${entry.id}/`);
  assert.equal(new Set(urls).size, urls.length);
  assert.equal(selected.at(-1)?.data.publishedAt.getUTCDate(), 4);
  assert.deepEqual(selectHomeNews([]), []);
  assert.deepEqual(selectHomeGuides([]), []);
  assert.throws(() => orderNews([{ id: "invalid", data: { publishedAt: new Date("invalid") } }]), /Invalid editorial date/);
});

test("edition keeps eight current stories, three visible text previews and the remaining closed archive", () => {
  const entries = Array.from({ length: 18 }, (_, i) => news(`story-${String(i + 1).padStart(2, "0")}`, i + 1, 30 - i, i % 2 === 0));
  const edition = partitionNewsEdition(entries, news("today", 18).data.publishedAt);
  assert.equal(edition.current.length, 8);
  assert.equal(edition.earlier.length, 3);
  assert.equal(edition.archive.length, 7);
  const all = [...edition.current, ...edition.earlier, ...edition.archive];
  assert.deepEqual(all.map(entry => entry.id), orderNews(entries).map(entry => entry.id));
  assert.equal(new Set(all.map(entry => `/news/${entry.id}/`)).size, edition.total);
  assert.equal(edition.earlier[0].data.publishedAt.getUTCDate(), 10);
  assert.equal(edition.archive.at(-1)?.data.publishedAt.getUTCDate(), 1);
});

test("small editions do not lose or duplicate stories at archive boundaries", () => {
  for (const count of [0, 1, 7, 8, 9, 10, 11, 12]) {
    const entries = Array.from({ length: count }, (_, i) => news(`story-${i}`, i + 1));
    const edition = partitionNewsEdition(entries, news("today", 12).data.publishedAt);
    const all = [...edition.current, ...edition.earlier, ...edition.archive];
    assert.equal(all.length, count);
    assert.equal(new Set(all.map(entry => entry.id)).size, count);
    assert.equal(edition.current.length, Math.min(8, count));
    assert.equal(edition.earlier.length, Math.min(3, Math.max(0, count - 8)));
    assert.equal(edition.archive.length, Math.max(0, count - 11));
  }
});

test("desk/category labels distinguish the newsroom axes without inventing a beat", () => {
  assert.equal(newsDeskLabel("airline"), "Airlines");
  assert.equal(newsDeskLabel("hotel"), "Hotels");
  assert.equal(newsDeskLabel("banking"), "Banking");
  assert.equal(newsDeskLabel(), "Newsroom");
  assert.equal(newsDeskLabel("__proto__"), "Newsroom");
  assert.equal(newsCategoryLabel("programme-change"), "Programme Change");
  assert.equal(newsCategoryLabel("deal-update"), "Deal Update");
});

type Node = { type: string; name?: string; value?: string; attributes?: { name: string; value: string }[]; children?: Node[] };
function find(root: Node, predicate: (node: Node) => boolean): Node[] {
  return [...(predicate(root) ? [root] : []), ...(root.children ?? []).flatMap(child => find(child, predicate))];
}
const has = (node: Node, name: string) => node.attributes?.some(attribute => attribute.name === name) ?? false;

test("one static Photo Edition news section keeps its anchor and all reading independent of image loading", async () => {
  const source = readFileSync("src/pages/index.astro", "utf8");
  const root = (await parse(source)).ast as unknown as Node;
  const strip = readFileSync("src/components/HomePhotoEdition.astro", "utf8");
  const stripRoot = (await parse(strip)).ast as unknown as Node;
  const latest = find(stripRoot, node => node.attributes?.some(attribute => attribute.name === "id" && attribute.value === "latest") ?? false);
  assert.equal(latest.length, 1);
  assert.equal(has(latest[0], "data-hp-anim"), false, "reading is available immediately");
  assert.equal(find(root, node => node.name === "HomePhotoEdition").length, 1);
  const grid = find(latest[0], node => node.name === "div" && node.attributes?.some(attribute => attribute.name === "class" && attribute.value === "dp-photo-newsgrid") === true);
  assert.equal(grid.length, 1);
  assert.equal(find(stripRoot, node => node.name === "HomeEditionPhoto" && has(node, "priority")).length, 1);
  assert.equal(find(grid[0], node => node.name === "article").length, 1, "shared chronological story template independent of the guide carousel");
  assert.equal(find(grid[0], node => has(node, "data-editorial-track")).length, 0);
  assert.doesNotMatch(strip.slice(strip.indexOf('id="latest"'), strip.indexOf("</section>",strip.indexOf('id="latest"'))), /overflow-x|scroll-snap-type|tabindex="0"/);
  assert.doesNotMatch(strip, /is-pending|client:|autoplay|setInterval|scrollIntoView|<video\b/);
  assert.doesNotMatch(strip.slice(0, strip.indexOf("</section>")), /<script\b/,
    "news remains visible without the below-the-fold image loader");
  const photo = readFileSync("src/components/HomeEditionPhoto.astro", "utf8");
  assert.match(photo, /<ImageCredit slug=\{slug\}/);
  assert.match(photo, /entry\?\.source === "pexels" \|\| entry\?\.source === "unsplash"/);
  const picture = readFileSync("src/components/HomeEditionPicture.astro", "utf8");
  assert.match(picture, /loading=\{priority \? "eager" : "lazy"\}/);
  assert.match(picture, /delivery="feature"/);
  assert.match(strip, /orderNews\(currentReporting\(allNews, now\)\)\.slice\(0, 3\)/);
  assert.match(strip, /stories\.map\(/);
  assert.match(strip, /<h1 class="sr-only">DubaiPoints/);
  assert.match(strip, /priority=\{i===0\}/);
  assert.doesNotMatch(strip, /dp-photo-mast/);
  assert.doesNotMatch(strip, /dp-photo-pair|emirates-nbd-u-by-emaar|localCover|flightPicked/);
  assert.equal(find(root, node => node.name === "HomeJourneyHero").length, 0);
  assert.doesNotMatch(readFileSync("src/lib/homeNews.ts", "utf8"), /Date\.now|new Date\(/, "selection must not manufacture fresh dates");
});

test("archive source exposes original-date preview before native closed details without preview images", async () => {
  const source = readFileSync("src/layouts/NewsIndexLayout.astro", "utf8");
  const root = (await parse(source)).ast as unknown as Node;
  const history = find(root, node => has(node, "data-news-history"));
  assert.equal(history.length, 1);
  const preview = find(history[0], node => has(node, "data-news-earlier"));
  const details = find(history[0], node => has(node, "data-news-archive"));
  assert.equal(preview.length, 1);
  assert.equal(details.length, 1);
  assert.equal(details[0].name, "details");
  assert.equal(has(details[0], "open"), false, "the full image archive stays closed initially");
  assert.equal(find(details[0], node => node.name === "summary").length, 1);
  assert.equal(find(preview[0], node => ["img", "picture", "NewsListingVisual", "NewsStoryRow"].includes(node.name ?? "")).length, 0);
  assert.ok(source.indexOf("data-news-earlier") < source.indexOf("data-news-archive"));
  assert.match(source, /dates are original publication dates/);
  assert.doesNotMatch(source, /dp-desk-guide|featured && guides\.find/, "no photo or guide by desk association");
  assert.doesNotMatch(source, /posts\.slice\(0, 6\)\.find|sameDayFromAnotherDesk|latest\[1\]\s*=/, "photographs must not reorder stories");
  const clock = /<script>\s*import "\.\.\/scripts\/editionClock";\s*<\/script>/;
  assert.match(source, clock);
  const loader = '<script is:inline type="module" src="/scripts/news-supporting-photo.mjs"></script>';
  assert.ok(source.includes(loader));
  assert.doesNotMatch(source.replace(clock, "").replace(loader, ""), /<script|onclick=|on:click|client:/, "archive uses native keyboard/no-JS behaviour");
  assert.equal(find(history[0], node => has(node, "promoted") || has(node, "data-edition-stop")).length, 0);
  assert.equal(find(root, node => node.name === "NewsStoryRow" && has(node, "promoted")).length, 2);
  assert.equal(find(root, node => has(node, "data-past-row")).length, 1);
  const visual = readFileSync("src/components/NewsListingVisual.astro", "utf8");
  assert.match(visual, /loading=\{featured \? "eager" : "lazy"\}/);
});

test("only secondary report photos wait for the viewport; no-script art and accessible text survive", () => {
  const row = readFileSync("src/components/NewsStoryRow.astro", "utf8");
  const desk = readFileSync("src/layouts/NewsIndexLayout.astro", "utf8");
  assert.match(desk, /<HomeEditionPhoto[^>]+priority[^>]+sizes=\{leadSizes\}/);
  assert.match(desk, /phoneLead && <link rel="preload" as="image" type="image\/avif" media="\(max-width: 480px\)"\s+imagesrcset=\{phoneLead\} imagesizes=\{leadSizes\}/);
  const loader = readFileSync("public/scripts/news-supporting-photo.mjs", "utf8");
  assert.match(loader, /rootMargin: desk \? "0px" : "96px 0px"/);
  assert.match(desk, /archive\.map\(\(post\) => <NewsStoryRow post=\{post\} now=\{now\} archive \/>/);
  const picture = row.match(/<template data-dp-news-photo-template>([^\n]+)<\/template>/)?.[1];
  assert.ok(picture?.includes("priority={false}"));
  assert.equal(row.match(/<noscript>([^\n]+)<\/noscript>/)?.[1], picture);
  assert.match(row, /data-dp-news-supporting-photo>[\s\S]*<\/noscript>[\s\S]*<h3[^>]+>\{title\}<\/h3>[\s\S]*class="dp-credit"/);
  assert.match(row, /<p>\{review\?\.note \?\? description\}<\/p>/);
});

test("lead selection ignores imagery and excludes future and review-due posts without losing the archive", () => {
  const now = news("today", 10).data.publishedAt;
  const posts = [news("old-photo", 6, 10, true), news("today", 10), news("scheduled", 11),
    { id: "due", data: { ...news("due", 8).data, staleAfter: news("yesterday", 9).data.publishedAt } }];
  assert.deepEqual(currentReporting(posts, now).map(p => p.id), ["today", "old-photo"]);
  assert.equal(currentReporting(posts, news("past", 2).data.publishedAt).length, 0);
  const edition = partitionNewsEdition(posts, now);
  assert.equal(edition.total, 3, "future stories do not appear in the archive either");
  assert.deepEqual(edition.earlier.map(p => p.id), ["due"]);
});

test("guide slot follows real updates, including a lone text-only guide and empty editions", () => {
  const now = news("today", 10).data.publishedAt;
  const entries = [guide("next", 11), guide("new", 10), guide("old", 4)];
  assert.equal(editionGuide(entries, now, () => true)?.id, "new");
  assert.equal(editionGuide(entries, now, g => g.id === "old")?.id, "old");
  assert.equal(editionGuide([entries[1]], now, () => false)?.id, "new");
  assert.equal(editionGuide([], now, () => true), undefined);
});
