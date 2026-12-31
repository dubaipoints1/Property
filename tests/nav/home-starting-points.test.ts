import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const home = read("src/pages/index.astro");
const edition = read("src/components/HomePhotoEdition.astro");
const css = read("src/styles/home-photo-edition.css");

test("site search labels the homepage with its own title rather than the rotating lead", () => {
  const title = home.match(/\btitle="([^"]+)"/)?.[1];
  assert.ok(title?.startsWith("DubaiPoints"));
  assert.ok(edition.includes(`data-pagefind-meta="title:${title}"`));
});

test("the existing tools anchor groups Finder, Compare, Salary and Deals; more routes are still reachable", () => {
  const paths = edition.match(/const tools = \[([\s\S]*?)\n\];/)?.[1];
  assert.ok(paths);
  assert.deepEqual(Array.from(paths.matchAll(/href: "([^"]+)"/g), match => match[1]), [
    "/cards/finder/", "/cards/compare/", "/salary-transfer/", "/deals/",
  ]);
  for (const path of [
    "src/content/guides/expat-starter.mdx", "src/pages/cards/finder/index.astro", "src/pages/cards/compare.astro",
    "src/pages/salary-transfer/index.astro", "src/pages/deals/index.astro", "src/pages/transfer-finder.astro",
  ]) assert.ok(existsSync(new URL(`../../${path}`, import.meta.url)), path);

  const nav = edition.match(/<nav\b[^>]*\bid="tools"[^>]*>[\s\S]*?<\/nav>/)?.[0];
  assert.ok(nav);
  assert.match(nav, /aria-label="Quick tools"/);
  assert.match(nav, /tools\.map/);
  assert.match(nav, /<a href=\{tool\.href\}>/);
  assert.match(css, /#latest, #tools, #home-guides, #home-card-picks\) \{ scroll-margin-block-start: calc\(var\(--dp-sticky-header-height, 80px\) \+ 16px\)/);
  assert.doesNotMatch(nav, /<\s*(?:form|input|button|script|img|video)\b|client:|\bon\w+=/i);
  const footer = read("src/components/Footer.astro");
  for (const route of ["/cards/compare/", "/calculator/", "/salary-transfer/calculator/", "/transfer-finder/"]) {
    assert.ok(footer.includes(`href: "${route}"`), `${route} remains reachable as a dedicated tool`);
  }
  assert.match(read("src/components/Header.astro"), /href: "\/guides\/expat-starter\/"/);
});

test("the root leads with usable tools and the featured comparison, then reporting, guides and picks", () => {
  assert.equal((home.match(/<HomePhotoEdition \/>/g) ?? []).length, 1);
  assert.match(home, /title="DubaiPoints — UAE miles, deals and banking, AED-first"/);
  assert.match(home, /description="Independent UAE-resident-led guides to credit cards, salary-transfer bonuses, miles redemptions and lifestyle deals\. AED-first, sourced and dated\."/);
  assert.doesNotMatch(home + edition, /(?:<HomeJourneyHero|<video\b|autoplay|\/preview\/|excludeFromSearch|noindex|data-home-reset|Compare homepage directions)/);
  const landmarks = ['id="tools"', 'class="dp-match"', 'id="latest"', 'class="dp-photo-side"', 'class="dp-edition-pair"', 'id="cover-stories"', "<HomeCardPicks />"];
  assert.match(edition, /card && art \?/);
  assert.match(edition, /pair\.length === 2/);
  assert.ok(edition.includes('/cards/compare/?cards=${pair.map(c => c.slug).join(",")}'));
  const positions = landmarks.map(marker => {
    const first = edition.indexOf(marker);
    assert.notEqual(first, -1, marker);
    assert.equal(first, edition.lastIndexOf(marker), `${marker} must be unique`);
    return first;
  });
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
  assert.match(edition, /id="home-guides"[^>]*href="\/guides\/"/);
  assert.match(read("src/components/HomeCardPicks.astro"), /href="\/editorial-policy\/">How we verify/);
  assert.doesNotMatch(edition, /class="dp-photo-links"/);
  const footer = read("src/components/Footer.astro");
  for (const href of ["/calculator/cash-or-miles/", "/salary-transfer/calculator/", "/airlines/", "/hotels/"]) {
    assert.ok(footer.includes(`href: "${href}"`), `The site directory retains ${href}`);
  }
});
