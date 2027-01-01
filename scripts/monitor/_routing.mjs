// Monitor routing rules and registry readers — pure, no side effects.
//
// Extracted from poll.mjs/setup.mjs so the routing contract can be tested.
// poll.mjs runs its whole body on import (it polls, writes state and exits),
// so nothing in it was reachable from a test; the one rule most worth
// pinning — that offers and salary-transfer never auto-scrape — was
// therefore unasserted. It lives here now and is covered by
// tests/monitor/routing.test.ts.

import { readFileSync, readdirSync, existsSync } from "node:fs";

export const OFFERS_REGISTRY = "scripts/monitor/offers.registry.json";
export const SALARY_TRANSFER_REGISTRY =
  "scripts/monitor/salary-transfer.registry.json";

/**
 * Monitors whose changes justify re-running the deterministic scraper.
 *
 * Adding "offers" or "salary-transfer" here would put the scraper on a
 * path to typed editor fields, against the scrape merge contract: typed
 * fields (welcomeBonus, annualFeeWaiver, _features) are never written by
 * the scraper, and the whole salaryTransferOffers collection is typed
 * editor content. Both stay out; the test asserts it.
 */
export const AUTO_SCRAPE = new Set(["fee-docs", "product-pages"]);

/**
 * Monitors that belong to the news desks rather than the card pipeline.
 *
 * `programme-offers` is here rather than beside the bank `offers` monitor
 * because nothing it finds can reach cards.json: an Etihad Guest bonus or
 * a Hyatt points promotion is a story for the airline and hotel desks,
 * not a field on a card. Routing it to the card digest would put loyalty
 * promotions in front of the business-realestate editor and in no desk's
 * queue.
 */
export const NEWS = new Set([
  "press-rooms",
  "press-rooms-weekly",
  "programme-offers",
]);

// Press rooms — moved here from scripts/news-monitor/monitor.mjs, whose
// hand-rolled link-diffing once surfaced "Visit our Facebook page" as a
// headline. Firecrawl's own diff does this properly.
export const PRESS_PAGES = Object.freeze([
  "https://www.emirates.com/media-centre/",
  "https://www.etihad.com/en-ae/news",
  // flydubai, added 22 September 2026. It was missing from this list
  // although `flydubai` has always been in the news-monitor's own UAE
  // relevance regex, so the only flydubai signal the desks ever got came
  // from aggregators — which the sourcing ladder makes discovery, never a
  // citable fact. On 17 September an aggregator reported flydubai crossing
  // 100 aircraft and retrofitting 21 MAX with lie-flat business; the
  // airline's own newsroom carried no such release and its boilerplate
  // still read 98 aircraft, so the story could not be written. Note the
  // host: `media.flydubai.com` (in Part II's allowlist table) no longer
  // resolves at all — the newsroom is Prezly-hosted at news.flydubai.com.
  // news.flydubai.com and stories.hilton.com were removed on 26 September
  // 2026: both publish RSS that scripts/news-monitor/_feeds.mjs already
  // reads daily as a primary source at no credit cost, so paying Firecrawl
  // to diff the same index was duplicate spend.
  // The lower-case path returned a stable 404 in the 25 Dec press check.
  "https://www.qatarairways.com/press-releases/en-WW/",
  "https://news.marriott.com/",
  "https://press.accor.com/",
  "https://www.emiratesnbd.com/en/media-center",
  "https://www.adcb.com/en/about-us/media-centre/",
  "https://www.bankfab.com/en-ae/about-fab/group/in-the-media",
]);

// Loyalty-programme promotion indexes — added 23 September 2026.
//
// Until now the fleet watched twelve BANK offers pages and not one
// loyalty-programme promo page, which is where transfer bonuses, points
// sales, double-miles runs and status offers are actually announced. The
// desks were learning about them from aggregators they cannot cite.
//
// Every URL below was scraped through Firecrawl on 23 September 2026 and
// carried live, dated promotions. They are INDEX pages on purpose: an
// individual offer page expires and 404s; the index is where the next one
// appears. The candidates that failed are recorded here so they are not
// re-added on a guess:
//
//   marriott.com/loyalty/promotionCentral.mi  redirects to a SIGN-IN page.
//     A monitor there diffs a login form forever. offers.mi is public.
//   all.accor.com/…/promotions-offers.html    a noindex shell that renders
//     no offers to a scraper. Accor's MEAPAC promos exist only as
//     individual pages; no index found.
//   Qatar Privilege Club                      map returned no offers index.
//
// Weekly, not daily: a promotion runs for weeks, so a daily read buys
// nothing but cost. This monitor is alert-only and routes to the news
// desks (NEWS in _routing.mjs) — nothing it finds can reach cards.json.
export const PROMO_PAGES = Object.freeze([
  "https://www.emirates.com/ae/english/special-offers/", // Skywards bonus-miles offers live here
  "https://www.etihad.com/en/etihadguest/programme-offers",
  "https://www.marriott.com/offers.mi",
  "https://www.hilton.com/en/offers",
  "https://www.ihg.com/content/us/en/offers",
  "https://world.hyatt.com/content/gp/en/offers.html",
]);

// Second-tier newsrooms, weekly — added 23 September 2026. Low-volume
// issuers whose news is rarely same-day urgent; a daily read would cost
// six times as much for the same stories a few days sooner.
//
// Verified the same day. Two rejections worth knowing, because both
// passed a naive check:
//
//   airarabia.com/en/news and saudia.com/about-saudia/media-center both
//     answer HTTP 200 with a "404 / Not Found" page body — soft 404s. The
//     feed probe (discover-feeds.mjs) reported them as reachable on the
//     22nd. Status code alone cannot tell a real page from an error page.
//   saudia.com media centre and news pages render only site navigation to
//     a scraper; the release list is client-side JavaScript. A monitor
//     would watch an unchanging menu. Saudia is not covered.
export const TIER2_PRESS_PAGES = Object.freeze([
  "https://press.airarabia.com/", // Sharjah carrier; Presspage newsroom, feed blocked
  "https://www.ihgplc.com/en/news-and-media",
]);

/** Monitors routed to the salary-transfer digest rather than the card one. */
export const SALARY_TRANSFER = new Set(["salary-transfer"]);

/**
 * Which digest a monitor's findings belong in.
 * @returns {"news"|"salary-transfer"|"card"}
 */
export function digestFor(key) {
  if (NEWS.has(key)) return "news";
  if (SALARY_TRANSFER.has(key)) return "salary-transfer";
  return "card";
}

/** Whether a monitor's findings may dispatch a scrape run. */
export function autoScrapes(key) {
  return AUTO_SCRAPE.has(key);
}

/** Flatten a per-bank registry ({banks:[{bank,urls:[]}]}) to a URL list. */
export function readRegistryUrls(path) {
  if (!existsSync(path)) return [];
  const reg = JSON.parse(readFileSync(path, "utf8"));
  return (reg.banks ?? []).flatMap((b) => b.urls ?? []);
}

/** url → bank slug for a per-bank registry ({banks:[{bank,urls:[]}]}). */
export function registryUrlToBank(path) {
  const map = new Map();
  if (!existsSync(path)) return map;
  for (const b of JSON.parse(readFileSync(path, "utf8")).banks ?? []) {
    for (const u of b.urls ?? []) map.set(u, b.bank);
  }
  return map;
}

// ── check coverage ────────────────────────────────────────────────────
//
// A check is the unit the poller reads. Whether it reads one at all, and
// whether it read all of it, decides whether a change ever reaches a
// human — and a change the poller skips is not deferred, it is lost:
// the NEXT check diffs against this check's scrape, so the old value is
// already gone from the comparison and can never resurface.
//
// That is precisely how ADCB's Essential Cashback welcome bonus went
// from AED 300 to AED 250 unseen. The monitor did its job: the
// 6 September 2026 check flagged the page `changed` and the judge ruled
// it `meaningful: true` at high confidence, quoting the diff line for
// line. But one unrelated page in the same run errored, so the check
// came back `partial`, and the poller asked the API only for
// `status=completed`. The check was never listed, never read, never
// recorded as seen. By the 13 September run the page diffed against the
// 6 September scrape, whose text already said AED 250, so the cut showed
// up nowhere. It was found by hand.

/**
 * Check statuses that carry page results and must therefore be read.
 *
 * `partial` is the load-bearing entry. A partial check is a completed
 * check with a hole in it: every page that scraped still has its diff
 * and its judgment. Dropping the whole check to avoid the hole discards
 * the ~41 good pages to sidestep the 1 bad one, permanently.
 */
export const READABLE_CHECK_STATUSES = new Set(["completed", "partial"]);

/** Whether a check carries page results the poller must read. */
export function isReadableCheck(check) {
  return READABLE_CHECK_STATUSES.has(check?.status);
}

/**
 * The check-list requests needed to see every readable check.
 *
 * The API's `status` query parameter takes ONE value, and omitting it does
 * not mean "all": an unfiltered `GET /checks` returns completed checks and
 * leaves `partial` out. Verified on 15 September 2026 — the first attempt
 * at this fix simply dropped `?status=completed`, the poll came back
 * "[product-pages] no new checks", and the 6 September partial check stayed
 * invisible. So the poller asks for each status by name and merges; there
 * is no default to rely on.
 */
export function checkListQueries(limit = 10) {
  return [...READABLE_CHECK_STATUSES].map(
    (status) => `?status=${status}&limit=${limit}`,
  );
}

/**
 * Health is a separate view from readable results. The API accepts `failed`
 * as a filter, but can reject `skipped_no_credits`; discover skipped and
 * unknown statuses through the unfiltered list instead of inventing filters.
 * Keep the explicit readable queries above: unfiltered can omit partials.
 */
export function healthListQueries(limit = 100) {
  return [`?status=failed&limit=${limit}`, `?limit=${limit}`];
}

/**
 * Raw /checks supports offset, but returns no pagination metadata (verified
 * against distinct offset 0/1/2 results on 8 November 2026). A full page
 * therefore means read the next page, not a permanent saturation failure.
 * Preserve useful summaries on read failure, but never certify completion.
 */
export async function readCheckHistory(
  fetchPage,
  { limit = 100, maxChecks = 1000, status = null } = {},
) {
  const checks = [],
    seen = new Set();
  let requests = 0;
  try {
    if (
      !Number.isSafeInteger(limit) ||
      limit < 1 ||
      !Number.isSafeInteger(maxChecks) ||
      maxChecks < limit
    )
      throw new Error("Invalid history read bounds");
    for (let offset = 0; offset <= maxChecks; offset += limit) {
      const response = await fetchPage(limit, offset);
      requests += 1;
      if (response?.success === false)
        throw new Error("Unsuccessful check-list response");
      const page = response?.data ?? response?.checks;
      if (!Array.isArray(page) || page.length > limit)
        throw new Error("Malformed or oversized check-list page");
      if (
        page.some(
          (check) =>
            !check ||
            typeof check.id !== "string" ||
            !check.id ||
            typeof check.status !== "string" ||
            !check.status ||
            (status && check.status !== status),
        )
      )
        throw new Error("Malformed or status-mismatched check summary");
      if (
        page.some((check) => seen.has(check.id)) ||
        new Set(page.map((check) => check.id)).size !== page.length
      )
        throw new Error(
          "Repeated check ID; pagination may have shifted or offset was ignored",
        );
      if (checks.length + page.length > maxChecks)
        throw new Error(`History exceeds ${maxChecks}-check safety bound`);
      for (const check of page) {
        checks.push(check);
        seen.add(check.id);
      }
      if (page.length < limit)
        return { checks, complete: true, error: null, requests };
    }
    throw new Error(`History exceeds ${maxChecks}-check safety bound`);
  } catch (error) {
    return {
      checks,
      complete: false,
      error: String(error).slice(0, 200),
      requests,
    };
  }
}

/**
 * Detail reads (changed only, or all statuses) use the proven skip parameter.
 * Never fetch the provider's `next` URL: real responses contain an internal-service URL. Construct
 * each request against the caller's already trusted public API endpoint.
 */
export async function readCheckPages(
  fetchPage,
  { limit = 100, maxResults = 1000, expected = 0, mixedProducts = false } = {},
) {
  const pages = [],
    seen = new Set();
  let requests = 0;
  try {
    if (
      !Number.isSafeInteger(limit) ||
      limit < 1 ||
      !Number.isSafeInteger(maxResults) ||
      maxResults < limit
    )
      throw new Error("Invalid detail read bounds");
    for (let skip = 0; skip <= maxResults;) {
      const response = await fetchPage(limit, skip);
      requests += 1;
      if (response?.success === false)
        throw new Error("Unsuccessful check-detail response");
      const page = response?.data?.pages ?? response?.pages;
      if (
        !Array.isArray(page) ||
        page.length > limit ||
        page.some((item) => typeof item?.url !== "string" || !item.url)
      )
        throw new Error("Malformed or oversized check-page response");
      const ids = page.map((item) => item.id ?? item.url);
      if (ids.some((id) => seen.has(id)) || new Set(ids).size !== ids.length) {
        // Still stop pagination and reject the receipt. Keep the conflicting
        // chunk only for productReceipt to exclude BOTH sides of a duplicate
        // while retaining unrelated configured rows for human review.
        if (mixedProducts) {
          if (pages.length + page.length <= maxResults) pages.push(...page);
          else pages.length = 0;
        }
        throw new Error(
          "Repeated check-page identity; skip may have been ignored",
        );
      }
      if (pages.length + page.length > maxResults)
        throw new Error(`Detail exceeds ${maxResults}-page safety bound`);
      for (let index = 0; index < page.length; index += 1) {
        pages.push(page[index]);
        seen.add(ids[index]);
      }
      if (!page.length || (page.length < limit && pages.length >= expected))
        return { pages, complete: true, error: null, requests };
      skip += page.length;
    }
    throw new Error(`Detail exceeds ${maxResults}-page safety bound`);
  } catch (error) {
    return {
      pages,
      complete: false,
      error: String(error).slice(0, 200),
      requests,
    };
  }
}

export const readChangedPages = readCheckPages;

// Diagnostic only: the changed-only response does not identify failed pages.
// Never print provider-controlled URLs, title strings or error payloads.
export function productFailures(summary, detail, expected) {
  const reported = pageCount(summary?.error);
  const total = pageCount(summary?.totalPages);
  const failed = [];
  const known = new Set(expected);
  const seen = new Set();
  let complete = detail.complete && detail.pages.length === total && total === known.size;
  for (const page of detail.pages) {
    if (!known.has(page.url) || seen.has(page.url)) {
      complete = false;
      continue;
    }
    seen.add(page.url);
    if (page.status === "error" || page.error) {
      const status = pageCount(page.statusCode);
      failed.push({ url: page.url, reason: status >= 400 && status <= 599 ? "http-" + status : "collection-error" });
    } else if (!["same", "new", "changed", "removed"].includes(page.status)) {
      complete = false;
    }
  }
  return { reported, failed, complete: complete && failed.length === reported };
}

// Firecrawl can report a successful comparison of two blocked responses.
// Never use a provider's title or other untrusted text in a health digest.
export function pressPageGap(page) {
  if (page.error || !["same", "new", "changed"].includes(page.status))
    return "failed-or-removed";
  if (page.statusCode !== 200) return "unexpected-http-status";
  const title = page.metadata?.title;
  if (typeof title !== "string" || !title.trim()) return "missing-title";
  if (/access denied|forbidden|request (?:rejected|blocked)|just a moment|checking your browser|security check|attention required|verify (?:you are|that you are) human|captcha|page (?:not found|unavailable)|\b(?:403|404|5\d\d)\b/i.test(title))
    return "blocked-or-error-title";
  return null;
}

/** Evidence for one daily press check, not a verification of release body text. */
export function pressCoverage(check, detail) {
  const gaps = [];
  const baselines = [];
  let usable = 0;
  for (const url of PRESS_PAGES) {
    const rows = detail.pages.filter(page => page.url === url);
    const reason = rows.length !== 1
      ? (rows.length ? "duplicate-url" : "missing-url")
      : pressPageGap(rows[0]);
    if (reason) gaps.push({ url, reason });
    else {
      usable++;
      if (rows[0].status === "new") baselines.push(url);
    }
  }
  if (!detail.complete || detail.pages.length !== pageCount(check.summary?.totalPages))
    gaps.push({ reason: "incomplete-page-details" });
  else if (["changed", "new", "same", "removed", "error"].some(status =>
    check.summary[status] != null &&
    pageCount(check.summary[status]) !== detail.pages.filter(page => page.status === status).length))
    gaps.push({ reason: "page-status-count-mismatch" });
  return { expected: PRESS_PAGES.length, usable, baselines, gaps };
}

/** Prune expired IDs only after complete history enumeration, never by age/order. */
export function retainedAcknowledgements(seen, checks, complete) {
  if (!complete) return [...seen];
  const acknowledged = new Set(seen);
  return checks
    .filter((check) => acknowledged.has(check.id))
    .map((check) => check.id);
}

/** Only the live fleet's verified UTC cron shapes, not a general cron parser. */
export function latestDueSlot(schedule, asOf) {
  const now = Date.parse(asOf);
  if (!Number.isFinite(now))
    throw new Error("Invalid collection reference time");
  if (schedule?.timezone !== "UTC" || typeof schedule?.cron !== "string")
    throw new Error("Live UTC cron is unavailable");
  const fields = schedule.cron.trim().split(/\s+/);
  const [minute, hour, dom, month, dow] = fields;
  if (
    fields.length !== 5 ||
    !/^\d{1,2}$/.test(minute) ||
    !/^\d{1,2}$/.test(hour) ||
    Number(minute) > 59 ||
    Number(hour) > 23 ||
    month !== "*" ||
    !/^(?:\*|\d{1,2}(?:,\d{1,2})*)$/.test(dom) ||
    !/^(?:\*|[0-6](?:,[0-6])*)$/.test(dow) ||
    (dom !== "*" && dow !== "*")
  )
    throw new Error("Unsupported live UTC cron shape");
  const dates = dom === "*" ? null : dom.split(",").map(Number);
  if (dates?.some((day) => day < 1 || day > 31))
    throw new Error("Invalid cron month day");
  const weekdays = dow === "*" ? null : dow.split(",").map(Number);
  const midnight = new Date(now);
  midnight.setUTCHours(0, 0, 0, 0);
  for (let back = 0; back <= 366; back += 1) {
    const candidate = new Date(midnight.getTime() - back * 86400000);
    candidate.setUTCHours(Number(hour), Number(minute), 0, 0);
    if (
      candidate.getTime() <= now &&
      (!dates || dates.includes(candidate.getUTCDate())) &&
      (!weekdays || weekdays.includes(candidate.getUTCDay()))
    )
      return candidate.toISOString();
  }
  throw new Error("No due slot within supported one-year inspection");
}

// Accept non-negative integers and decimal strings, not truthy values.
// No changes alone is not evidence of a baseline.
function pageCount(value) {
  if (typeof value === "string" && /^\d+$/.test(value)) value = Number(value);
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

/** Collection freshness only; never field verification or a new timing SLA. */
export function collectionFreshness(definition, checks, asOf) {
  const base = {
    asOf,
    schedule: definition?.schedule ?? null,
    nextRunAt: definition?.nextRunAt ?? null,
    lastRunAt: definition?.lastRunAt ?? null,
    currentCheckId: definition?.currentCheckId ?? null,
    latestDueSlot: null,
  };
  try {
    const due = latestDueSlot(definition?.schedule, asOf);
    base.latestDueSlot = due;
    const now = Date.parse(asOf),
      slot = Date.parse(due);
    const latest = [...checks].sort(newestFirst)[0];
    if (!latest)
      return {
        ...base,
        state: "missed-slot",
        reason: "No check is visible for the latest scheduled slot",
      };
    const observed = checkTime(latest);
    if (!observed || observed > now)
      return {
        ...base,
        state: "schedule-unverifiable",
        reason:
          "Latest check has a missing, invalid or future scheduled timestamp",
      };
    if (observed < slot)
      return {
        ...base,
        state: "missed-slot",
        reason:
          "Latest observed check predates the latest due slot; no new collection is claimed",
      };
    if (IN_PROGRESS_CHECK_STATUSES.has(latest.status))
      return {
        ...base,
        state: "in-progress",
        reason: "The current scheduled check has not finished collecting",
      };
    if (isSuccessfulCollection(latest)) {
      const summary = latest.summary;
      const reportedPages = pageCount(summary.totalPages);
      const targetCount = liveTargetCount(definition);
      // Compare only the current slot with the current definition. Matching
      // counts are not proof of URL identity; unwatchedUrls checks that drift.
      const baseline = pageCount(summary.new) === reportedPages &&
        ["same", "changed", "removed"].every(
          (key) => summary[key] == null || pageCount(summary[key]) === 0,
        );
      const counts = { reportedPages, targetCount };
      if (reportedPages < targetCount)
        return {
          ...base,
          ...counts,
          state: "short-coverage",
          reason: `Check reports ${reportedPages} page(s) against ${targetCount} distinct live URLs. Full coverage is unconfirmed.` +
            (baseline ? " All reported pages are new; no comparison yet." : ""),
        };
      if (baseline)
        return {
          ...base,
          ...counts,
          state: "current-baseline",
          reason: "All pages are new. Collection succeeded, but there is no comparison yet. Confirm overlap on a later check.",
        };
      return {
        ...base,
        ...counts,
        state: "current-complete",
        reason:
          "A completed non-empty error-free check covers the latest due slot; not proof of comparison or whole-card verification",
      };
    }
    return {
      ...base,
      state: "failed",
      reason: `The latest due collection has status ${latest.status} or incomplete page coverage`,
    };
  } catch (error) {
    return {
      ...base,
      state: "schedule-unverifiable",
      reason: String(error).slice(0, 160),
    };
  }
}

export const IN_PROGRESS_CHECK_STATUSES = new Set([
  "pending",
  "queued",
  "running",
]);

/** A poll attempt (or even a completed empty check) is not collection. */
export function isSuccessfulCollection(check) {
  return (
    check?.status === "completed" &&
    pageCount(check?.summary?.totalPages) > 0 &&
    pageCount(check?.summary?.error ?? 0) === 0
  );
}

/**
 * Newest check first, by the time it was scheduled.
 *
 * The API returns Postgres-style stamps — "2026-09-06 00:00:00+00" — which
 * Date.parse rejects twice over: the space instead of a T, and the bare
 * two-digit offset where ISO 8601 wants "+00:00". Both have to be repaired
 * or every stamp comes back NaN, the comparator returns 0 for every pair,
 * and the sort silently becomes a no-op that looks like it worked.
 */
export function checkTime(check) {
  const raw = String(check?.scheduledFor ?? check?.createdAt ?? "");
  const iso = raw.replace(" ", "T").replace(/([+-])(\d{2})$/, "$1$2:00");
  return Date.parse(iso) || 0;
}

export function newestFirst(a, b) {
  return checkTime(b) - checkTime(a);
}

/**
 * How many changed pages to ask for.
 *
 * The API returns no pagination cursor, so the only defence against a
 * silent truncation is to ask for more than the check says changed and
 * then verify the count. The previous fixed `limit=50` sat under the
 * product-pages monitor's own 55 URLs and had already come within five
 * of truncating twice (45 changed on 16 and 23 August 2026).
 */
export function pageFetchLimit(check) {
  return Math.max(100, (check?.summary?.changed ?? 0) + 25);
}

/**
 * Coverage gaps in a check the poller has just read — pages the monitor
 * could not scrape, and pages the API did not hand back.
 *
 * These are reported to a human rather than swallowed, because in this
 * pipeline an unread page is an unseeable change, not a delayed one.
 *
 * @returns {Array<{kind:"errored"|"truncated", count:number, note:string}>}
 */
export function coverageGapsFor(check, pagesReturned) {
  const gaps = [];
  const errored = check?.summary?.error ?? 0;
  if (errored > 0) {
    gaps.push({
      kind: "errored",
      count: errored,
      note:
        `${errored} page(s) failed to scrape in this check, so any change on ` +
        `them is invisible to this run AND to the next one — the next check ` +
        `diffs against this check's scrape. Re-read those pages by hand.`,
    });
  }
  const expected = check?.summary?.changed ?? 0;
  const short = expected - pagesReturned;
  if (short > 0) {
    gaps.push({
      kind: "truncated",
      count: short,
      note:
        `the API reported ${expected} changed page(s) but returned ` +
        `${pagesReturned}; ${short} change(s) were not read.`,
    });
  }
  return gaps;
}

// ── monitor coverage drift ────────────────────────────────────────────
//
// The second way this pipeline loses a change silently: a page that is in
// the repo's config but was never provisioned onto the live monitor.
// setup.mjs is idempotent and PATCHes the URL list, so the fix is always
// just to re-run it — but until 15 September 2026 nothing said it was due,
// and two card product pages (liv-cashback-plus, wio-credit) had sat
// unwatched since they were added. A page nobody watches produces no
// check, no diff and no alert, so it looks exactly like a page that never
// changes.

/** Every card URL the scrapers know about, by monitor key. */
export function readCardUrls(banksDir = "scripts/scrape/banks") {
  const kfs = new Set();
  const product = new Set();
  for (const file of readdirSync(banksDir).filter((f) =>
    f.endsWith(".urls.json"),
  )) {
    for (const card of JSON.parse(
      readFileSync(`${banksDir}/${file}`, "utf8"),
    )) {
      const u = card?.urls ?? {};
      if (u.kfs) kfs.add(u.kfs);
      if (u.product) product.add(u.product);
    }
  }
  return { kfs: [...kfs], product: [...product] };
}

/** URLs a live monitor definition is actually watching. */
export function liveMonitorUrls(definition) {
  return (definition?.targets ?? []).flatMap((t) => t.urls ?? []);
}

export function liveTargetCount(definition) {
  const urls = liveMonitorUrls(definition).filter(
    (url) => typeof url === "string" && url.trim(),
  );
  return new Set(urls).size;
}

/**
 * Whether two URL lists name the same pages, ignoring order and repeats.
 *
 * setup.mjs uses this to decide whether an update may send `targets` at
 * all. Sending them — even an identical list — makes Firecrawl REPLACE the
 * monitor's target with a new one, and a new target has no scrape history,
 * so the monitor's next check reports every page as `new` and diffs
 * nothing. Found 23 September 2026: two routine provisioning runs had
 * reset every monitor's history, and that day's offers and press-rooms
 * checks came back `new: 12, changed: 0` and `new: 10, changed: 0`.
 *
 * @param {string[]} a
 * @param {string[]} b
 */
export function sameUrlSet(a, b) {
  const sa = new Set(a);
  const sb = new Set(b);
  if (sa.size !== sb.size) return false;
  for (const u of sa) if (!sb.has(u)) return false;
  return true;
}

/**
 * URLs the repo expects a monitor to watch but which it does not.
 *
 * One-directional on purpose: a URL live but not in the repo is usually a
 * page an editor retired, which is noise. A URL in the repo but not live
 * is a blind spot.
 */
export function unwatchedUrls(expected, definition) {
  const live = new Set(liveMonitorUrls(definition));
  return expected.filter((u) => !live.has(u));
}

/**
 * Page a "list monitors" endpoint to exhaustion.
 *
 * Takes the page fetcher rather than calling the API itself, so the paging
 * contract is testable without a network. `fetchPage(limit, offset)` must
 * resolve to that page's array.
 *
 * This exists because relying on one unpaged request cost real money on
 * 15 September 2026: the List Monitors endpoint defaults to limit=25, this
 * key carries 47 monitors, so setup.mjs's name lookup missed all five of
 * ours and POSTed five duplicates beside the originals. The duplicates had
 * no check history, the poller read them instead of the real monitors and
 * reported "no new checks" for a fleet that was still running, and both
 * sets billed — 5,330 credits/month against a 5,000/month plan.
 */
export async function pageAll(fetchPage, { limit = 100, hardCap = 5000 } = {}) {
  const all = [];
  for (let offset = 0; ; offset += limit) {
    const page = (await fetchPage(limit, offset)) ?? [];
    all.push(...page);
    if (page.length < limit) return all;
    if (all.length > hardCap) throw new Error("monitor list did not terminate");
  }
}

// ── Schedule: one batch per hour, never two at once ───────────────────
//
// Explicit cron, not the API's natural-language `text` field. The create
// endpoint takes "either `cron` or `text`", and cron is the half we can
// assert: "weekly" silently resolved to Sunday 00:00 UTC, which is how
// three of our five monitors ended up firing 88 URLs simultaneously
// without anyone choosing that.
//
// The constraint is CONCURRENCY, not credits, and the unit that matters
// is the size of a single batch. This API key carries 42 monitors and 37
// of them belong to an unrelated AI-governance project — but those are
// many small search jobs, already staggered across 02:00–03:00 UTC, and
// they were not the problem. Ours are a handful of very large page
// batches, and a 57-URL batch landing on top of their queue is what
// amplified a few minutes of their delay into Firecrawl's
// concurrent-browser limit on 16 September 2026.
//
// So every DubaiPoints batch gets its own hour, and all of them sit in
// 09:00–15:00 UTC where that fleet is silent. Sunday 00:00 UTC is
// specifically vacated: it held product-pages (57) + salary-transfer
// (19) + fee-docs (12) at the same instant.
//
// Times are UTC. Dubai is UTC+4, so 09:00 UTC is 13:00 local — well
// clear of the 06:00–08:00 local window the other fleet occupies.
export const MONITOR_CRONS = {
  // Cadence cut 26 September 2026, on the account owner's instruction to
  // keep usage tight after a credit top-up. Priced from the measured
  // per-check actuals in CLAUDE.md (16 September): the fleet drops from
  // ~2,100 to ~770 credits/month. What it buys back is paid for in
  // detection latency, and each line says how much.
  //
  // Day-of-month schedules deliberately leave day-of-week `*`: in standard
  // cron, restricting BOTH fields ORs them ("the 1st OR any Monday"), which
  // would quietly multiply the checks this cut exists to remove.
  "product-pages": "0 9 1,15 * *", //   57 URLs — 1st and 15th, 09:00 (was weekly; welcome-bonus changes now up to ~2 weeks late)
  "salary-transfer": "0 11 8,22 * *", // 19 URLs — 8th and 22nd, 11:00 (was weekly; campaigns run quarterly)
  "fee-docs": "0 12 1 * *", //           12 PDFs — 1st of the month, 12:00 (was weekly; ~110 credits a check, documents versioned quarterly)
  offers: "0 13 * * 1,4", //            12 URLs — Mon + Thu 13:00 (was daily)
  "press-rooms": "0 14 * * 1,3,5", //    8 URLs — Mon/Wed/Fri 14:00 (was daily; flydubai + Hilton moved to free RSS)
  // Weekly news-desk tier, added 23 September 2026. Mid-week on purpose:
  // the weekend is already the heavy end of the fleet, and 10:00 is an
  // hour no other monitor uses, so these cannot land on one.
  "programme-offers": "0 10 * * 3", // 6 URLs — Wednesday 10:00 UTC
  "press-rooms-weekly": "0 10 * * 4", // 2 URLs — Thursday 10:00 UTC
};

/**
 * Expand a monitor's cron into the set of (weekday, hour) slots it fires
 * in, so two schedules can be compared for collision. Supports the shapes
 * this fleet uses: a literal hour; day-of-week `*`, a digit, or a comma
 * list; and day-of-month `*` or a comma list. A day-of-month schedule can
 * land on any weekday, so it conservatively occupies its hour on all
 * seven — a monthly monitor must be clear of every weekly one.
 *
 * @param {string} cron
 * @returns {Set<string>} e.g. {"0:9"} for Sunday 09:00, or every day at 13
 */
export function cronSlots(cron) {
  const [, hour, dom, , dow] = cron.split(/\s+/);
  const days =
    dom !== "*" || dow === "*"
      ? [0, 1, 2, 3, 4, 5, 6]
      : dow.split(",").map(Number);
  return new Set(days.map((d) => `${d}:${Number(hour)}`));
}

/**
 * Checks a month for one of this fleet's crons — the multiplier in the
 * credit estimate setup.mjs guards on. Day-of-month list: one per entry.
 * Day-of-week `*`: 30. Day-of-week list: ~4.3 per listed day, rounded up.
 *
 * @param {string} cron
 */
export function checksPerMonth(cron) {
  const [, , dom, , dow] = cron.split(/\s+/);
  if (dom !== "*") return dom.split(",").length;
  if (dow === "*") return 30;
  return Math.ceil(dow.split(",").length * (30 / 7));
}

/**
 * Every pair of monitors that would fire in the same hour on the same
 * day. Empty is the invariant; anything else is a batch collision of the
 * kind that tripped the concurrency limit.
 *
 * @param {Record<string, string>} crons
 * @returns {Array<[string, string, string]>} [a, b, slot]
 */
export function scheduleCollisions(crons = MONITOR_CRONS) {
  const keys = Object.keys(crons);
  const out = [];
  for (let i = 0; i < keys.length; i += 1) {
    for (let j = i + 1; j < keys.length; j += 1) {
      const a = cronSlots(crons[keys[i]]);
      for (const slot of cronSlots(crons[keys[j]])) {
        if (a.has(slot)) out.push([keys[i], keys[j], slot]);
      }
    }
  }
  return out;
}
