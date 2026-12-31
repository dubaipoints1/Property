// Opt-in smoke test for the built site. Use DP_CHROME_PATH when Playwright's
// bundled Chromium is not installed. No requests are made off the local origin.
import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import { deriveRoutes, startStaticServer } from "./_lib.mjs";

const dist = path.resolve(process.argv[2] ?? "dist");
const widths = [320, 390, 721, 768, 1024, 1440, 1920];
const entries = await readdir(dist, { withFileTypes: true, recursive: true });
const files = new Set(entries.filter((entry) => entry.isFile())
  .map((entry) => path.relative(dist, path.join(entry.parentPath, entry.name))));
const routes = deriveRoutes(entries
  .filter((entry) => entry.isFile() && entry.name.endsWith(".html"))
  .map((entry) => path.relative(dist, path.join(entry.parentPath, entry.name))));
assert.ok(routes.length > 100, "Expected the complete production build");
const server = await startStaticServer({ distDir: dist });
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.DP_CHROME_PATH || undefined });
  const context = await browser.newContext({ viewport: { width: 320, height: 880 }, reducedMotion: "reduce" });
  await context.route("**/*", (route) => route.request().url().startsWith(server.baseUrl + "/")
    ? route.continue() : route.abort());
  const pending = [...routes];
  const failures = [];
  const navigate = async (page, route) => {
    const response = await page.goto(server.baseUrl + route, { waitUntil: "load" });
    assert.equal(response?.status(), 200, route);
    await page.evaluate(() => document.fonts.ready.then(() => null));
  };
  await Promise.all(Array.from({ length: 5 }, async () => {
    const page = await context.newPage();
    try {
      for (let route; (route = pending.shift()) !== undefined;) {
        await page.setViewportSize({ width: widths[0], height: 880 });
        try {
          await navigate(page, route);
          const images = await page.locator("img[src], img[srcset], picture source[srcset]").evaluateAll((nodes) => [...new Set(nodes
            .flatMap((node) => [
              node.localName === "img" ? node.getAttribute("src") : null,
              ...(node.getAttribute("srcset")?.match(/\/(?:images\/(?:stock|ai)|logos\/(?:partners|banks))\/compact\/[\w-]+\.(?:webp|png)/g) ?? []),
            ])
            .filter(Boolean)
            .map((url) => new URL(url, location.href))
            .filter((url) => url.origin === location.origin)
            .map((url) => decodeURIComponent(url.pathname.slice(1))))]);
          for (const image of images) {
            if (!files.has(image)) failures.push({ route, image, error: "missing local image file" });
          }
          for (const width of widths) {
            await page.setViewportSize({ width, height: 880 });
            const dimensions = await page.evaluate(() => ({
              width: document.documentElement.clientWidth,
              scroll: document.documentElement.scrollWidth,
            }));
            if (dimensions.scroll > dimensions.width + 1) failures.push({ route, width, ...dimensions });
          }
        } catch (error) {
          failures.push({ route, error: error.message });
        }
      }
    } finally {
      await page.close();
    }
  }));
  assert.deepEqual(failures.sort((a, b) => a.route.localeCompare(b.route)), [], "Page-level horizontal overflow, failed load or missing local image");
  console.log(`Reflow: ${routes.length} built routes × ${widths.length} widths; no page-level overflow or missing local image src/delivery variant`);

  const page = await context.newPage();
  await page.setViewportSize({ width: 1280, height: 880 });
  await navigate(page, "/guides/uae-credit-card-eligibility-2026/");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content", exact: true });
  assert.ok(await skip.evaluate((element) => element === document.activeElement));
  assert.ok((await skip.boundingBox()).y >= 0);
  await page.keyboard.press("Enter");
  assert.equal(await page.evaluate(() => document.activeElement.id), "main-content");
  const cards = page.locator(".dp-header-nav summary").filter({ hasText: "Cards" });
  const cardsMenu = page.getByRole("region", { name: "Cards menu" });
  await cards.click();
  await cardsMenu.waitFor({ state: "visible" });
  await cardsMenu.getByRole("link", { name: /Card finder/ }).hover();
  assert.equal(await cardsMenu.isVisible(), true, "Desktop menu stays open over its links");
  await cardsMenu.getByRole("link", { name: /Card finder/ }).focus();
  await page.keyboard.press("Escape");
  assert.equal(await cardsMenu.isVisible(), false);
  assert.equal(await cards.evaluate((element) => document.activeElement === element), true);
  await cards.press("Space");
  await cardsMenu.waitFor({ state: "visible" });
  await page.mouse.click(2, 10);
  assert.equal(await cardsMenu.isVisible(), false);

  await page.setViewportSize({ width: 390, height: 880 });
  const menu = page.getByRole("button", { name: "Open menu" });
  await menu.waitFor({ state: "visible" });
  await menu.press("Enter");
  const close = page.getByRole("button", { name: "Close menu" });
  await close.waitFor({ state: "visible" });
  await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "Close menu");
  assert.equal(await close.evaluate((element) => document.activeElement === element), true);
  await page.keyboard.press("Escape");
  assert.equal(await menu.getAttribute("aria-expanded"), "false");
  assert.equal(await close.isVisible(), false);
  assert.equal(await menu.evaluate((element) => document.activeElement === element), true);
  for (const quickLink of await page.getByRole("navigation", { name: "Quick links" }).getByRole("link").all()) {
    assert.ok((await quickLink.boundingBox()).height >= 44);
  }
  const guideProse = page.locator(".dp-article-body .dp-prose");
  assert.match(await guideProse.innerText(), /A published minimum salary is one condition, not an approval decision/);
  assert.doesNotMatch(await guideProse.innerText(), /usually mechanical|30–50 points/);
  assert.equal(await guideProse.getByRole("link", { name: "Card Finder", exact:true }).getAttribute("href"), "/cards/finder/");
  await navigate(page, "/guides/uae-transfer-ratios-2026/");
  const guideIntro = page.locator(".dp-article-body .dp-prose p").first();
  assert.ok(await guideIntro.evaluate((el) => el.getBoundingClientRect().top < 844));
  assert.match(await page.locator("[data-reading-media] .dp-ai-label").innerText(), /not a photograph/i);

  await page.setViewportSize({ width: 1440, height: 880 });
  const rail = await page.evaluate(() => ({
    heading: document.querySelector("main h1").getBoundingClientRect().left,
    prose: document.querySelector(".dp-article-body .dp-prose").getBoundingClientRect().left,
  }));
  assert.ok(Math.abs(rail.heading - rail.prose) < 2, JSON.stringify(rail));
  await navigate(page, "/guides/");
  assert.equal(await page.locator('main img[data-stock-slug="guide-uae-transfer-ratios-2026"]').count(), 0);
  assert.equal(await page.locator("main").getByText("Trending now", { exact: true }).count(), 0);

  await page.setViewportSize({ width: 721, height: 880 });
  await navigate(page, "/guides/best-lounge-access-cards-uae-2026/");
  const tableRegion = page.getByRole("region", { name: /^Data table/ }).first();
  assert.equal(await tableRegion.getAttribute("tabindex"), "0");
  assert.ok(await tableRegion.getByRole("table").isVisible());
  // The revised guide links to reviews. An image credit is not an issuer citation.
  await page.locator('main a[href="/cards/emirates-nbd-skywards-infinite/"]').first().click();
  await page.waitForURL(server.baseUrl + "/cards/emirates-nbd-skywards-infinite/");
  const issuerProduct = page.locator("main").getByRole("link", {name:"issuer product page", exact:true}).first();
  assert.equal(await issuerProduct.getAttribute("href"),"https://www.emiratesnbd.com/en/cards/credit-cards/skywards-infinite-credit-card");

  for (const theme of ["light", "dark"]) {
    await page.emulateMedia({ colorScheme: theme });
    await page.setViewportSize({ width: 390, height: 880 });
    await navigate(page, "/airlines/skywards/");
    const skyTakeaways = page.locator(".dp-reading-takeaways");
    assert.equal(await skyTakeaways.locator("dt").count(), 3);
    // Three actionable shortcuts precede the long-form takeaways in the
    // current programme hub. Verify the new first screen AND the prose.
    const tasks = page.locator(".dp-programme-actions a");
    assert.deepEqual(await tasks.locator("strong").allTextContents(), ["Earn","Spend","Check expiry"]);
    assert.ok(await tasks.last().evaluate(el => el.getBoundingClientRect().bottom <= innerHeight));
    assert.equal(await tasks.last().getAttribute("href"), "#mile-expiry-mechanics");
    assert.ok(await skyTakeaways.isVisible());
    const jumpMenu = page.getByRole("navigation", { name: "Jump to section" });
    await jumpMenu.locator("summary").press("Space");
    await jumpMenu.getByRole("link", { name: "Expiry mechanics", exact: true }).press("Enter");
    assert.equal(new URL(page.url()).hash, "#mile-expiry-mechanics");
    await page.waitForFunction(() => {
      const heading = document.getElementById("mile-expiry-mechanics");
      const r = heading.getBoundingClientRect();
      return heading.contains(document.elementFromPoint(r.left + 12, r.top + r.height / 2));
    });
    await skyTakeaways.getByRole("link", { name: "Read the expiry rules" }).press("Enter");
    assert.equal(new URL(page.url()).hash, "#mile-expiry-mechanics");
    const summary = page.locator("#programme-expiry summary");
    await summary.press("Space");
    assert.equal(await page.locator("#programme-expiry").getAttribute("open"), "");
    assert.ok(await page.locator("#programme-expiry p").isVisible());
  }
  await page.emulateMedia({ colorScheme: "light" });
  await page.setViewportSize({ width: 1440, height: 880 });
  for (const route of ["/airlines/skywards/", "/airlines/etihad-guest/", "/hotels/marriott-bonvoy/"]) {
    await navigate(page, route);
    const reference = page.getByRole("complementary", { name: "Programme quick reference" });
    assert.ok(await reference.isVisible());
    assert.equal(await reference.getByText(/Skywards Miles are valid/).count(), 0);
    for (const link of await reference.getByRole("link").all()) {
      const href = await link.getAttribute("href");
      if (href.startsWith("#")) assert.equal(await page.locator(href).count(), 1);
      else assert.ok(href.startsWith("/airlines/") || href.startsWith("/hotels/"));
    }
    assert.ok(await page.locator(".dp-prog-prose").evaluate((el) => getComputedStyle(el).fontSize !== "13px"));
    const tableLabels = await page.locator(".dp-prose-table-scroll").evaluateAll((regions) =>
      regions.map((region) => region.getAttribute("aria-label")));
    assert.equal(new Set(tableLabels).size, tableLabels.length);
  }

  for (const [slug, fee] of [["citi-cashback", "315"], ["adib-cashback-visa", "103.95"]]) {
    await navigate(page, "/cards/" + slug + "/");
    const glance = await page.locator(".dp-at-a-glance").innerText();
    const feeBlock = await page.locator(".dp-fee-block").first().innerText();
    for (const text of [glance, feeBlock]) {
      assert.ok(text.includes(fee), slug + " includes its verified gross fee");
      assert.match(text, /incl\. VAT/i);
    }
    assert.doesNotMatch(glance, /\+ 5% VAT/i);
    assert.equal(await page.locator(".dp-fee-block .vat").first().innerText(), "incl. VAT");
    if (slug === "citi-cashback") {
      const verdict = page.locator("[data-card-hero-verdict]");
      assert.ok(await verdict.evaluate((el) => el.getBoundingClientRect().bottom < innerHeight));
      assert.equal(await page.getByRole("link", { name: /Check the current Citi Cash Back terms/ }).getAttribute("href"),
        "https://www.citibank.ae/credit-cards/cashback/citi-cashback-credit-card");
      assert.match(await page.locator("main").innerText(), /not through a partner/);
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await navigate(page, "/cards/citi-cashback/");
  assert.ok(await page.locator("[data-card-hero-verdict]").evaluate((el) => el.getBoundingClientRect().bottom < innerHeight));
  await navigate(page, "/banks/dib/");
  assert.match(await page.locator("#bank-salary-transfer").innerText(), /check deadline with the bank/i);

  await page.setViewportSize({ width: 768, height: 880 });
  await navigate(page, "/salary-transfer/");
  await page.getByRole("button", { name: /^AED 8k/ }).click();
  const hsbc = page.locator(".dpst-cards").getByRole("link", { name: "HSBC", exact: true });
  await hsbc.waitFor({ state: "visible" });
  assert.match(await hsbc.locator("xpath=ancestor::div[contains(@class,'dpst-card ') or @class='dpst-card']").innerText(), /12,500/,
    "The AED 8k–15k band includes the HSBC offer starting part-way through that band");
  const ei = page.locator(".dpst-card").filter({
    has: page.getByRole("link", { name: "Emirates Islamic", exact: true }),
  });
  assert.match(await ei.locator(".dpst-card-val").innerText(), /800\s+Includes optional card reward/);
  await page.locator(".dpst-options > summary").click();
  await page.getByRole("checkbox", { name: "No credit card required" }).check();
  assert.match(await ei.locator(".dpst-card-val").innerText(), /400\s+Account reward only/);
  await navigate(page, "/salary-transfer/aed-8000-to-15000/");
  await hsbc.waitFor({ state: "visible" });
  const dib = page.locator(".dpst-card").filter({ has: page.getByRole("link", { name: "Dubai Islamic Bank", exact: true }) });
  await dib.getByRole("button", { name: /Fine print/ }).click();
  const dibTimeline = dib.locator("[data-payday-timeline]");
  assert.equal(await dibTimeline.locator("ol li").count(), 4);
  assert.match(await dibTimeline.innerText(), /do not give a fixed end date/);
  assert.equal(await dib.getByRole("link", { name: /offer history for Dubai Islamic Bank/i }).getAttribute("href"), "/salary-transfer/history/dib/");
  const art = dib.locator(".dpst-card-example img");
  await art.waitFor({ state: "visible" });
  await art.evaluate((image) => image.decode());

  await page.setViewportSize({ width: 390, height: 880 });
  await navigate(page, "/salary-transfer/calculator/");
  await page.locator("astro-island[ssr]:has(.dpsc)").waitFor({ state: "detached" });
  const eiCalc = page.locator('[data-flip="emirates-islamic-2026-oct-2027-mar"]');
  const dibCalc = page.locator('[data-flip="dib-xtra-2026"]');
  assert.match(await eiCalc.innerText(), /1,000 cash-equivalent/);
  assert.doesNotMatch(await eiCalc.innerText(), /AED 1,500|AED 500/);
  assert.match(await dibCalc.innerText(), /Does not match your inputs/i);
  await page.locator(".dpsc-options > summary").click();
  await page.getByRole("checkbox", { name: "Auto finance", exact: true }).check();
  assert.match(await dibCalc.innerText(), /Requires confirmation/i);
  assert.doesNotMatch(await dibCalc.innerText(), /cash-equivalent/);

  await navigate(page, "/cards/finder/");
  const defaultTile = page.locator("#finder-grid > .dp-finder-tile:not([hidden])").first();
  await defaultTile.waitFor({ state: "visible" });
  const firstMatchY = await defaultTile.evaluate((el) => Math.round(el.getBoundingClientRect().top));
  assert.ok(firstMatchY < 844, `A default Finder result should start on the first phone screen; y=${firstMatchY}`);
  assert.equal(await page.locator("#finder-filters").getAttribute("open"), null);
  await navigate(page, "/cards/finder/?salary=20000&prefer=miles&spend=travel");
  const filters = page.locator("#finder-filters");
  if (!(await filters.evaluate(el => el.open))) await filters.locator(":scope > summary").click();
  const reward = page.getByRole("combobox", { name: "Reward preference" });
  assert.equal(await reward.inputValue(), "miles");
  assert.equal(await page.locator("#finder-more").getAttribute("open"), "");
  assert.ok(await reward.evaluate((el) => el.getBoundingClientRect().bottom <= window.innerHeight));
  await page.getByRole("combobox", { name: "Invitation-only cards" }).selectOption("false");
  await page.getByRole("button", { name: "Apply all filters" }).click();
  await page.waitForURL((url) => url.searchParams.get("include_invite_only") === "false");
  assert.equal(await page.locator('select[name="include_invite_only"]').inputValue(), "false");
  const tiles = page.locator("#finder-grid > .dp-finder-tile:not([hidden])");
  const index = JSON.parse(await page.locator("#finder-card-index").textContent());
  const expected = index.filter(c => c.eligibleForSalaryFilter && c.minSalary <= 20000 && !c.invitationOnly && c.evidence.rewardPreference === "miles");
  if (!expected.length) {
    await page.locator("#finder-empty").waitFor({ state: "visible" });
    assert.equal(await tiles.count(), 0);
    assert.ok(await page.locator("#finder-compare").isHidden());
  } else {
    assert.ok((await tiles.evaluateAll(nodes => nodes.map(n => n.dataset.slug))).every(slug => expected.some(c => c.slug === slug)));
  }
  await navigate(page, "/cards/finder/?prefer=cashback");
  await tiles.first().locator("[data-finder-match]").waitFor({ state: "visible" });
  assert.match(await page.locator("#finder-count").innerText(), /^Showing \d+ of \d+ cards? that meets? your filters$/);
  const tileOrder = await tiles.evaluateAll((items) => items.map((item) => item.dataset.slug));
  assert.ok(tileOrder.every(slug => index.find(c => c.slug === slug)?.evidence.rewardPreference === "cashback"));
  const compareHref = await page.locator("#finder-compare").getAttribute("href");
  const comparePicks = new URL(compareHref, server.baseUrl).searchParams.get("cards").split(",");
  assert.deepEqual(comparePicks, tileOrder.slice(0, 3));
  const expand = page.locator("#finder-load-more");
  await expand.press("Enter");
  assert.equal(await tiles.nth(6).locator("h3 a").evaluate(el => document.activeElement === el), true);
  assert.equal(await page.locator("#finder-compare").getAttribute("href"), compareHref);
  const cardDetails = tiles.first().locator(".dp-finder-card-details");
  assert.equal(await cardDetails.getAttribute("open"), null, "Finder starts with the short decision summary");
  await cardDetails.locator(":scope > summary").press("Enter");
  assert.equal(await cardDetails.getAttribute("open"), "", "The full rates and conditions remain keyboard-accessible");
  const whyMatch = tiles.first().locator(".dp-finder-match summary");
  await whyMatch.press("Enter");
  assert.ok(await tiles.first().locator("[data-finder-ranking]").isVisible());
  await page.locator(".dp-finder-ranking-details > summary").press("Enter");
  assert.match(await page.locator("#finder-mode").innerText(), /not.*approval decision/i);
  await whyMatch.press("Enter");
  await tiles.nth(0).getByRole("link", { name: /^Read review/i }).focus();
  await page.keyboard.press("Tab");
  assert.equal(await cardDetails.locator(":scope > summary").evaluate((summary) => document.activeElement === summary), true,
    "Read review is followed by the same card's rates and conditions disclosure");
  await cardDetails.locator(":scope > summary").press("Enter");
  assert.equal(await cardDetails.getAttribute("open"), null, "Closing full details removes their controls from the tab order");
  await page.keyboard.press("Tab");
  assert.equal(await tiles.first().locator("[data-finder-compare-card]").evaluate(el => document.activeElement === el), true,
    "The same card's Compare link follows the collapsed conditions");
  await page.keyboard.press("Tab");
  assert.equal(await tiles.nth(1).getByRole("link").first().evaluate((link) => document.activeElement === link), true);
  await filters.locator(":scope > summary").click();
  if (await page.locator("#finder-filter-drawer").isVisible()) {
    await page.keyboard.press("Escape");
    // Native dialog close is queued; wait for the form and keyboard focus to return.
    await page.waitForFunction(() => !document.getElementById("finder-filter-drawer").open &&
      document.querySelector("#finder-filters #finder-form") && document.activeElement === document.querySelector("#finder-filters > summary"),
      undefined, { timeout: 3000 });
  }
  else if (await filters.evaluate(el => el.open)) await filters.locator(":scope > summary").click();
  assert.equal(await filters.getAttribute("open"), null);
  await page.setViewportSize({ width: 1024, height: 880 });
  await page.waitForFunction(() => document.getElementById("finder-filters").open);

  await page.setViewportSize({ width: 320, height: 880 });
  const compareArtRequests = [];
  const collectCompareArt = (request) => {
    const asset = new URL(request.url()).pathname;
    if (request.resourceType() === "image" && asset.startsWith("/images/cards/")) {
      compareArtRequests.push(asset);
    }
  };
  page.on("request", collectCompareArt);
  await navigate(page, "/cards/compare/?cards=cbd-one,wio-credit,sc-platinum-x");
  const comparePicker = page.locator("details.dp-compare-picker");
  const chooseCards = comparePicker.locator("summary");
  assert.equal(await comparePicker.getAttribute("open"), null, "The picker does not hide the initial comparison behind an open form");
  assert.ok((await chooseCards.boundingBox()).height >= 44, "Compare picker has a usable touch target");
  assert.ok(await chooseCards.evaluate((control) => {
    const rect = control.getBoundingClientRect();
    const meta = document.querySelector(".dp-compare-picker-head .dp-tools-stats");
    return rect.top >= 0 && rect.bottom <= innerHeight && control.compareDocumentPosition(meta) & Node.DOCUMENT_POSITION_FOLLOWING;
  }), "The chooser is visible before tool metadata on initial mobile entry");
  const activeComparison = page.locator("#dp-compare-grid > .dp-compare-col:not([hidden])");
  assert.deepEqual(await activeComparison.evaluateAll((columns) => columns.map((col) => col.dataset.slug)),
    ["cbd-one", "wio-credit", "sc-platinum-x"]);
  const selectedArt = page.locator("#dp-compare-grid img[data-compare-card-art]");
  assert.deepEqual(await selectedArt.evaluateAll((images) => images.map((img) => img.dataset.compareCardArt)),
    ["cbd-one", "sc-platinum-x"], "Only selected cards with approved art render images");
  assert.match(await activeComparison.nth(1).getByRole("heading").innerText(), /Wio/i);
  const firstFee = activeComparison.first().locator(".dp-fee-block");
  assert.equal(await activeComparison.first().getByText("Annual fee", { exact: true }).count(), 1);
  for (const feePart of await firstFee.locator(".amt, .lbl").all()) {
    assert.ok(await feePart.evaluate((el) => el.getBoundingClientRect().bottom < innerHeight));
  }
  for (const art of await selectedArt.all()) {
    await art.scrollIntoViewIfNeeded();
    await art.evaluate((img) => img.decode());
    assert.equal(await art.getAttribute("alt"), "");
    assert.ok(await art.evaluate(img => img.clientWidth >= 94 && img.clientWidth <= img.closest(".dp-compare-col").clientWidth &&
      getComputedStyle(img).objectFit === "contain"), "The face is legible and fits inside its comparison column");
  }
  page.off("request", collectCompareArt);
  assert.deepEqual([...new Set(compareArtRequests.map((asset) => path.basename(asset)))].sort(),
    ["cbd-one.webp", "sc-platinum-x.webp"], "The picker does not fetch other cards' art");
  assert.equal(await page.evaluate(() => Boolean(document.querySelector("#dp-compare-grid").compareDocumentPosition(document.querySelector("#dp-compare-matchups")) & Node.DOCUMENT_POSITION_FOLLOWING)), true);
  await chooseCards.press("Enter");
  assert.ok(await page.getByRole("button", { name: "Update comparison", exact: true }).isVisible());
  await chooseCards.press("Space");
  assert.equal(await comparePicker.getAttribute("open"), null);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0);
  await navigate(page, "/cards/compare/fab-cashback-vs-citi-cashback/");
  const pairArt = page.locator(".dp-card-comparison img[data-compare-card-art]");
  assert.deepEqual(await pairArt.evaluateAll((images) => images.map((img) => img.dataset.compareCardArt)),
    ["fab-cashback", "citi-cashback"]);
  for (const art of await pairArt.all()) {
    await art.scrollIntoViewIfNeeded();
    await art.evaluate((img) => img.decode());
    assert.ok(await art.evaluate(img => img.clientWidth >= 74 && img.clientWidth <= img.closest("th").clientWidth &&
      getComputedStyle(img).objectFit === "contain"), "Matchup artwork stays inside the column without cropping");
  }

  await page.setViewportSize({ width: 390, height: 880 });
  await navigate(page, "/deals/");
  const dealTitles = page.locator("[data-deal]:not([data-deal-soon-item]):not([hidden]) h2");
  if (await dealTitles.count()) {
    assert.ok(await dealTitles.first().evaluate((el) => el.getBoundingClientRect().top < innerHeight));
    const travel = page.locator("[data-filter-sector]");
    if (await travel.locator('option[value="travel"]').count()) {
      await travel.selectOption("travel");
      const matchingSectors = await page.locator("[data-deal]:not([hidden])").evaluateAll((els) =>
        els.map((el) => el.dataset.sector));
      assert.ok(matchingSectors.length > 0);
      assert.ok(matchingSectors.every((sector) => sector === "travel"));
    }
  }
  assert.equal(await page.getByRole("searchbox", { name: "Search the site" }).count(), 1);
  await page.setViewportSize({ width: 1280, height: 844 });
  await navigate(page, "/deals/");
  if (await dealTitles.count()) {
    assert.ok(await dealTitles.first().evaluate((el) => el.getBoundingClientRect().bottom < innerHeight));
  }
  await page.setViewportSize({ width: 390, height: 880 });
  await navigate(page, "/deals/dib-air-arabia-20pct-ultimate/");
  assert.equal(await page.locator("[data-deal-source]").getAttribute("href"),
    "https://www.dib.ae/offers/offer-detail/air-arabia");
  assert.equal(await page.evaluate(() => Boolean(document.querySelector("[data-deal-terms]").compareDocumentPosition(document.querySelector("[data-deal-artwork]")) & Node.DOCUMENT_POSITION_FOLLOWING)), true);
  if (await page.locator("[data-copy-code]").count()) {
    assert.equal(await page.evaluate(() => Boolean(document.querySelector("[data-copy-code]").compareDocumentPosition(document.querySelector("[data-deal-artwork]")) & Node.DOCUMENT_POSITION_FOLLOWING)), true);
  }
  await navigate(page, "/news/uae-card-change-log-citi-cash-back-application-route/");
  assert.ok(await page.locator("body.dp-system-typography").count());
  assert.equal(await page.locator('link[rel="preload"][as="font"], .article-hero-image').count(), 0);
  assert.ok(await page.getByRole("heading", { level: 1, name: /UAE Card Change Log/ }).isVisible());
  assert.ok(await page.getByRole("link", { name: "Citi Cash Back review", exact: true }).isVisible());
  await navigate(page, "/news/cash-or-miles-uae-flight-break-even/");
  assert.match(await page.locator("main").innerText(), /hypothetical/i);
  assert.equal(await page.locator('link[rel="preload"][as="font"], .article-hero-image').count(), 0);
  assert.equal(await page.locator('[data-travel-evidence="hypothetical"]').count(), 2);
  await navigate(page, "/news/cash-or-miles-etihad-abu-dhabi-muscat/");
  const fareEvidence = page.locator('[data-travel-evidence="priced-not-booked"]');
  assert.match(await fareEvidence.innerText(), /EY 696/);
  assert.match(await fareEvidence.innerText(), /AED 615/);
  assert.match(await fareEvidence.innerText(), /10,000 Etihad Guest Miles \+ AED 135/);
  assert.match(await page.locator("main").innerText(), /4\.80 fils per mile/);
  assert.equal(await page.locator('link[rel="preload"][as="font"], .article-hero-image').count(), 0);
  await navigate(page, "/news/flydubai-dubai-skopje-three-weekly-from-1-april-2027/");
  assert.match(await page.locator('[data-travel-evidence="issuer-announcement"]').innerText(), /Award fare\s+Not priced/);
  await navigate(page, "/news/uae-salary-switch-scorecard/");
  assert.equal(await page.locator('link[rel="preload"][as="font"], .article-hero-image, main [data-news-preview]').count(), 0);

  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 880 });
    for (const [route, expected] of [
      ["/news/", ["cash-or-miles", "cash-or-miles-quote", "issuer-card", "salary-scorecard"]],
      ["/news/banking/", ["issuer-card", "salary-scorecard"]],
      ["/news/airlines/", ["cash-or-miles", "cash-or-miles-quote"]],
      ["/news/hotels/", []],
    ]) {
      await navigate(page, route);
      assert.equal(await page.locator("main").getByText("Trending now", { exact: true }).count(), 0);
      const latest = page.locator("[data-news-latest]");
      const datedStories = await latest.locator("time[datetime]").evaluateAll((nodes) => nodes.map((el) => el.dateTime));
      assert.deepEqual(datedStories, [...datedStories].sort().reverse(), route + " is chronological");
      const feature = page.locator("[data-news-feature]");
      if (await feature.count()) {
        const featuredHref = await feature.locator("h2 a").getAttribute("href");
        assert.ok(featuredHref?.startsWith("/news/"));
        const pictured = await feature.getAttribute("data-news-feature") === "photo";
        assert.equal(await feature.locator("img[data-stock-slug]").count(), pictured ? 1 : 0);
        const rowLinks = await latest.getByRole("link").evaluateAll((nodes) => nodes.map((el) => el.getAttribute("href")));
        assert.ok(!rowLinks.includes(featuredHref), route + " does not repeat the feature in its latest list");
      }
      assert.equal(await page.locator("main .dp-desk-body svg.dp-cover").count(), 0, route);
      const previews = page.locator("main [data-news-preview]");
      const actual = await previews.evaluateAll((nodes) => nodes.map((node) => node.dataset.newsPreview));
      assert.deepEqual(actual.sort(), expected.sort(), route);
      // Archived illustrations have no bounding box in closed details.
      const archive = page.locator("[data-news-archive]");
      if (await archive.locator("[data-news-preview]").count()) {
        assert.equal(await archive.getAttribute("open"), null, route);
        await archive.locator("summary").press("Space");
      }
      for (const visual of await previews.all()) {
        assert.equal(await visual.getAttribute("aria-hidden"), "true");
        assert.ok((await visual.boundingBox()).height <= 110, route);
        for (const img of await visual.locator("img").all()) {
          await img.scrollIntoViewIfNeeded();
          await img.evaluate((element) => element.decode());
        }
      }
    }
  }
  await navigate(page, "/news/");
  const newsArchive = page.locator("[data-news-archive]");
  assert.equal(await newsArchive.getAttribute("open"), null);
  const archiveStory = newsArchive.getByRole("link").first();
  assert.equal(await archiveStory.isVisible(), false);
  await newsArchive.locator("summary").press("Space");
  assert.ok(await archiveStory.isVisible());
  await navigate(page, "/guides/expat-starter-car-costs/");
  assert.ok(await page.locator("main h1").isVisible());
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 880 });
    await navigate(page, "/hotels/");
    const hotelTiles = page.locator("main .dp-dir-tile");
    assert.equal(await hotelTiles.count(), 5);
    for (const tile of await hotelTiles.all()) {
      // Directory photos after the lead mount when their tile enters the viewport.
      await tile.scrollIntoViewIfNeeded();
      const photo = tile.locator("img[data-stock-slug]");
      await photo.waitFor({ state: "visible" });
      await photo.evaluate((element) => element.decode());
    }
    await navigate(page, "/hotels/accor-all/");
    const accorCredit = page.locator("main .dp-prog-photo-credit");
    assert.ok(await accorCredit.getByText("Novotel Barcelona City ·", { exact: true }).isVisible());
    assert.ok(await accorCredit.getByRole("link", { name: "Ghassan Hani", exact: true }).isVisible());
    const accorPhoto = page.locator("main .dp-prog-figure img[data-stock-slug]");
    assert.match(await accorPhoto.getAttribute("data-stock-slug"), /news-all-accor-triple-points/);
    await accorPhoto.scrollIntoViewIfNeeded();
    await accorPhoto.evaluate((image) => image.decode());
  }
  await page.setViewportSize({ width: 390, height: 880 });
  await navigate(page, "/calculator/cash-or-miles/");
  const calc = page.locator("[data-cash-or-miles]");
  await calc.getByRole("button", { name: "Compare fares", exact: true }).press("Enter");
  const cashFare = calc.locator("#dp-cm-cashFare");
  assert.equal(await cashFare.getAttribute("aria-invalid"), "true");
  assert.equal(await cashFare.evaluate((el) => document.activeElement === el), true);
  await cashFare.fill("615");
  await calc.locator("#dp-cm-miles").fill("10000");
  await calc.locator("#dp-cm-awardFees").fill("135");
  await calc.locator(".dp-cm-target > summary").click();
  await calc.locator("#dp-cm-target").fill("2");
  await calc.getByRole("button", { name: "Compare fares", exact: true }).press("Enter");
  assert.match(await calc.locator("[data-cm-saving]").innerText(), /AED\s*480/);
  assert.match(await calc.locator("[data-cm-value]").innerText(), /4\.80 fils/);
  assert.match(await calc.locator("[data-cm-break-even]").innerText(), /AED\s*335/);
  assert.equal(new URL(page.url()).search, "");
  await calc.getByRole("button", { name: "Clear", exact: true }).press("Enter");
  assert.equal(await cashFare.inputValue(), "");

  for (const [route, id] of [["/airlines/skywards/", "skywards"], ["/airlines/etihad-guest/", "etihad-guest"]]) {
    await navigate(page, route);
    const tools = page.locator(".dp-programme-tools");
    assert.equal(await tools.getByRole("link", { name: "Find UAE points that transfer in" }).getAttribute("href"), `/transfer-finder/?to=${id}`);
    await tools.locator("details > summary").first().press("Space");
    await tools.getByRole("button", { name: "Try a hypothetical example" }).press("Enter");
    assert.match(await tools.locator("[data-cm-value]").innerText(), /2\.67 fils/);
  }
  await navigate(page, "/transfer-finder/?to=etihad-guest");
  const filterTo = page.locator("[data-transfer-destination]");
  const filterFrom = page.locator("[data-transfer-origin]");
  assert.equal(await filterTo.inputValue(), "etihad-guest");
  const transferTiles = page.locator("[data-transfer-route]:not([hidden])");
  assert.ok(await transferTiles.count() > 1);
  assert.ok((await transferTiles.evaluateAll((items) => items.map((item) => item.dataset.to))).every((to) => to === "etihad-guest"));
  await filterFrom.selectOption("fab-rewards");
  assert.equal(await transferTiles.count(), 1);
  assert.match(await transferTiles.first().innerText(), /FAB Rewards/);
  assert.equal(new URL(page.url()).searchParams.get("from"), "fab-rewards");
  await page.getByRole("button", { name: "Reset filters", exact: true }).press("Enter");
  assert.equal(new URL(page.url()).search, "");
  assert.equal(await transferTiles.count(), 16);
  const noScript = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 880 } });
  try {
    await noScript.route("**/*", (request) => request.request().url().startsWith(server.baseUrl + "/")
      ? request.continue() : request.abort());
    const plain = await noScript.newPage();
    await plain.goto(server.baseUrl + "/transfer-finder/?to=etihad-guest");
    assert.equal(await plain.locator("[data-transfer-route]:not([hidden])").count(), 16);
    assert.equal(await plain.locator("[data-transfer-offer]:not([hidden])").count(), 0);
    await plain.setViewportSize({ width: 1280, height: 880 });
    await navigate(plain, "/cards/finder/");
    const fallbackFilters = plain.locator("#finder-filters > summary");
    assert.ok(await fallbackFilters.isVisible());
    assert.equal(await plain.locator("#finder-grid > .dp-finder-tile:not([hidden])").count(), 6);
    await fallbackFilters.press("Space");
    assert.ok(await plain.locator("#finder-form").isVisible());
  } finally {
    await noScript.close();
  }
  await page.clock.setFixedTime(new Date("2026-12-01T04:00:00+04:00"));
  await navigate(page, "/transfer-finder/?to=skywards");
  assert.equal(await page.locator("[data-transfer-offer]:not([hidden])").count(), 0);
  await page.clock.setFixedTime(new Date());

  await navigate(page, "/cards/compare/?cards=citi-cashback,wio-credit");
  const citiValue = page.locator(".dp-compare-col[data-slug='citi-cashback']");
  // The synthetic cash example in card-value.test.ts is not a universal Citi rate.
  const checkScopedCiti = async () => {
    assert.equal(await citiValue.locator("[data-card-value-first]").innerText(), "Not estimated");
    assert.equal(await citiValue.locator("[data-card-value-later]").innerText(), "Not estimated");
    assert.match(await citiValue.locator("[data-card-value-reward-issue]").innerText(), /no confirmed universal base earn rate/i);
  };
  await checkScopedCiti();
  await page.locator("[data-card-value-scenario] summary").press("Space");
  await page.getByLabel("Monthly spend (AED)", { exact: true }).fill("10000");
  await page.getByRole("button", { name: "Update estimates", exact: true }).press("Enter");
  await checkScopedCiti();
  const sharedCardScenario = new URL(page.url()).searchParams;
  assert.equal(sharedCardScenario.get("cards"), "citi-cashback,wio-credit", "Updating spend retains the comparison shortlist");
  assert.equal(sharedCardScenario.get("cv_spend"), "10000", "The explicit spending example follows review and comparison links");
  assert.equal(sharedCardScenario.size, 2, "No unrelated profile fields are added to the shared example");
  const wioValue = page.locator(".dp-compare-col[data-slug='wio-credit']");
  assert.equal(await wioValue.locator("[data-card-value-first]").innerText(), "Not estimated");
  assert.match(await wioValue.locator("[data-card-value-reward-issue]").innerText(), /plan/i);
  await navigate(page, "/cards/compare/?cards=hsbc-skywards-infinite,hsbc-skywards-signature");
  const rewards = page.locator(".dp-compare-col[data-slug='hsbc-skywards-infinite'] [data-card-value-rewards]");
  const originalReward = await rewards.textContent();
  assert.match(originalReward, /^AED\s+[\d,]+/);
  await page.locator("[data-card-value-scenario] summary").press("Space");
  await page.getByLabel("Monthly spend (AED)", { exact: true }).fill("10000");
  await page.getByRole("button", { name: "Update estimates", exact: true }).press("Enter");
  assert.match(await rewards.textContent(), /^AED\s+[\d,]+/);
  assert.notEqual(await rewards.textContent(), originalReward, "A supported general spend rate responds to changes");

  await navigate(page, "/");
  assert.equal(await page.locator("body.dp-system-typography").count(), 0);
  assert.equal(await page.locator('link[rel="preload"][as="font"]').count(), 2);
  await navigate(page, "/search/?q=skywards");
  const search = page.locator(".pagefind-ui__search-input[aria-label='Search DubaiPoints']");
  await search.waitFor();
  assert.equal(await search.inputValue(), "skywards");
  assert.ok((await search.boundingBox()).height >= 44);
  await navigate(page, "/editorial-policy/");
  assert.ok(await page.locator(".dp-trust-meta time[datetime]").isVisible());
  const footer = page.getByRole("contentinfo");
  assert.ok(await footer.getByRole("navigation", {name:"Related tools and reading"}).isVisible());
  const directory = footer.locator("details");
  assert.equal(await directory.getAttribute("open"), null);
  assert.equal(await footer.getByRole("navigation").count(), 1);
  await directory.locator("summary").press("Enter");
  assert.equal(await footer.getByRole("navigation").count(), 4);
  for (const [name, count] of [["Explore", 10], ["Tools", 8], ["About", 6]]) {
    const group = directory.getByRole("navigation", { name, exact: true });
    assert.equal(await group.getByRole("link").count(), count);
  }
  await directory.locator("summary").press("Space");
  assert.equal(await directory.getAttribute("open"), null);
  await navigate(page, "/404.html");
  const recover = page.locator("main").getByRole("link", { name: "Search DubaiPoints", exact: true });
  assert.equal(await recover.getAttribute("href"), "/search/");
  assert.ok((await recover.boundingBox()).height >= 44);
  const dense = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: "reduce" });
  try {
    await dense.route("**/*", (route) => route.request().url().startsWith(server.baseUrl + "/")
      ? route.continue() : route.abort());
    const phone = await dense.newPage();
    const decoded = async (image) => {
      await image.scrollIntoViewIfNeeded();
      return image.evaluate(async (el) => { await el.decode(); return { src: el.currentSrc, width: el.getBoundingClientRect().width }; });
    };
    await navigate(phone, "/news/");
    const feature = phone.locator('[data-news-feature="photo"]');
    if (await feature.count()) {
      const lead = await decoded(feature.locator("img[data-stock-slug]"));
      assert.match(lead.src, /\/images\/stock\/compact\/.+-(800|960)\.(avif|webp)$/);
      assert.ok(lead.width >= 320);
    } else {
      // A quiet edition may have only travel briefs or dated archive links.
      const firstStory = phone.locator('.dp-desk-lead h2 a, [data-news-latest] h3, .dp-news-more h3, [data-news-earlier] h3').first();
      assert.ok(await firstStory.isVisible(), "the first available report is readable before opening the archive");
    }
    const archived = phone.locator("[data-news-archive] img[data-stock-slug]").first();
    const archivedSlug = await archived.getAttribute("data-stock-slug");
    assert.ok(archivedSlug);
    assert.equal(await phone.evaluate((slug) => performance.getEntriesByType("resource").some((entry) => entry.name.includes(slug)), archivedSlug), false);
    await phone.locator("[data-news-archive] > summary").press("Space");
    const thumbnail = await decoded(archived);
    assert.match(thumbnail.src, /\/images\/stock\/compact\/.+-240\.webp$/);
    assert.ok(thumbnail.width <= 128);
    await navigate(phone, "/airlines/skywards/");
    assert.match((await decoded(phone.locator(".dp-prog-figure img"))).src, /programme-skywards-(800|960)\.webp$/);
    assert.ok(await phone.getByRole("link", { name: "Andrew Cutajar" }).isVisible());
    await navigate(phone, "/deals/");
    // Partner offers expire. Check the first visible eligible mark against its own source.
    const logo = phone.locator('main img.dp-deal-logo-mark[srcset*="/logos/partners/compact/"][src$=".png"]:visible').first();
    const originalLogo = path.basename(await logo.getAttribute("src"), ".png");
    const mobileLogo = new URL((await decoded(logo)).src).pathname;
    assert.ok([192, 360].some(width => mobileLogo === "/logos/partners/compact/" + originalLogo + "-" + width + ".png"));
    assert.ok(await logo.getAttribute("alt"));
    await navigate(phone, "/cards/finder/");
    assert.equal(await phone.locator("#finder-grid > .dp-finder-tile:not([hidden])").count(), 6);
    assert.equal(await phone.evaluate(() => performance.getEntriesByType("resource")
      .some((entry) => /newsreader[^/]*italic[^/]*\.woff2$/.test(entry.name))), false);
  } finally {
    await dense.close();
  }
  console.log("Interactions: menus, guide, programme quick reference, card fees and net value, article sources and fare evidence, tracker, calculators, Finder, comparison, Deals and news");
} finally {
  await browser?.close();
  server.close();
}
