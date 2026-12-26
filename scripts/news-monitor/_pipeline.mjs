// Deterministic intake only: no article fetch, LLM, typed financial data or
// publication. Public feed metadata is untrusted data, never instructions.
import { isIP } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { scanMetadata, relevanceFor, suggestedDesk } from "./_feeds.mjs";

export const LIMITS = Object.freeze({ bytes: 4 * 1024 * 1024, timeoutMs: 20_000, redirects: 3, seen: 300, url: 4096, title: 500 });
const TRACKING = /^(?:utm_.+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid)$/i;

export function plainText(value, limit = LIMITS.title) {
  return String(value ?? "").replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, " ")
    .replace(/\s+/g, " ").trim().slice(0, limit);
}

export function markdownText(value) {
  return plainText(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/([\\`*_{}\[\]|#])/g, "\\$1").replace(/@/g, "@\u200b");
}

export function canonicalUrl(value) {
  if (typeof value !== "string" || value.length > LIMITS.url || /[\u0000-\u0020\u007f<>"`\\]/.test(value)) return null;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443") ||
      isIP(host.replace(/^\[|\]$/g, "")) || !host.includes(".") ||
      /(?:^|\.)(?:localhost|local|internal|test|invalid|example)$/.test(host)) return null;
    for (const key of [...url.searchParams.keys()]) if (TRACKING.test(key)) url.searchParams.delete(key);
    return url.href;
  } catch { return null; }
}

// Safe GitHub Markdown destination, preserving the URL's identity. No raw
// feed URL can break out of its link or become an issue/team mention.
export function markdownUrl(url) {
  return url.replace(/[()\[\]<>@]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
}

// IHG syndicates legacy HTTP article identifiers. Upgrade only this known
// path. Never expand the feed fetch or redirect allowlist.
function articleUrl(feed, value) {
  if (feed.id === "ihg-emeaa-newsroom" &&
      /^http:\/\/www\.ihgplc\.com\/en\/news-and-media\/news-releases\/\d{4}\/[a-z0-9][a-z0-9-]*\/?$/i.test(value))
    return canonicalUrl(value.replace(/^http:/i, "https:"));
  return canonicalUrl(value);
}

export function feedShape(xml) {
  return scanMetadata(xml, { maxItems: 0 }).status;
}

export async function fetchFeed(feed, fetchImpl = fetch, limits = LIMITS) {
  const initial = canonicalUrl(feed.url);
  if (!initial) throw new Error("invalid configured HTTPS feed URL");
  let url = initial;
  const signal = AbortSignal.timeout(limits.timeoutMs);
  for (let redirects = 0; redirects <= limits.redirects; redirects++) {
    const response = await fetchImpl(url, {
      headers: { "user-agent": "dubaipoints-news-monitor/1.1 (+https://dubaipoints.ae)" },
      redirect: "manual", signal,
    });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      await response.body?.cancel();
      const location = response.headers.get("location");
      const next = location && canonicalUrl(new URL(location, url).href);
      // Only the declared host (or its www alias) is trusted for redirects.
      if (!next || new URL(next).hostname.replace(/^www\./, "") !== new URL(initial).hostname.replace(/^www\./, "")) throw new Error("unexpected feed redirect; verify destination before accepting it");
      url = next;
      continue;
    }
    if (!response.ok) {
      await response.body?.cancel();
      const error = new Error(`HTTP ${response.status}`);
      if (response.status === 429) error.retryAfter = response.headers.get("retry-after");
      throw error;
    }
    if (response.status !== 200) { await response.body?.cancel(); throw new Error(`incomplete/unexpected HTTP ${response.status}`); }
    const announced = Number(response.headers.get("content-length"));
    if (announced > limits.bytes) { await response.body?.cancel(); throw new Error("feed exceeds response-byte limit"); }
    if (!response.body) throw new Error("empty response body");
    const chunks = [];
    let bytes = 0;
    const reader = response.body.getReader();
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > limits.bytes) throw new Error("feed exceeds response-byte limit");
        chunks.push(value);
      }
    } catch (error) { await reader.cancel(); throw error; }
    return { xml: Buffer.concat(chunks).toString("utf8"), bytes, finalUrl: url };
  }
  throw new Error("feed redirect limit exceeded");
}

// Publisher-scoped secondary discovery only. Never fetch an item link.
const backups = new Map([
  ["https://www.alkhaleej.ae/rssFeed/158/7", "https://news.google.com/rss/search?q=site%3Aalkhaleej.ae%20%28%D8%B7%D9%8A%D8%B1%D8%A7%D9%86%20OR%20%D8%B3%D9%8A%D8%A7%D8%AD%D8%A9%29&hl=ar&gl=AE&ceid=AE:ar"],
  ["https://www.timeoutdubai.com/feed", "https://news.google.com/rss/search?q=site%3Atimeoutdubai.com&hl=en-AE&gl=AE&ceid=AE:en"],
]);

// Only the two existing publisher-restricted secondary feeds get one
// bounded retry. Never retry a publisher block or switch identity/host.
async function readBackup(url, fetchImpl, limits, result, wait) {
  try { return await fetchFeed({ url }, fetchImpl, limits); }
  catch (error) {
    if (error.message !== "HTTP 429") throw error;
    const hint = error.retryAfter;
    const ms = hint === null ? 10_000 : /^\d+$/.test(hint) ? Number(hint) * 1000 :
      /^[A-Z][a-z]{2}, \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} GMT$/.test(hint) ? Date.parse(hint) - Date.now() : NaN;
    // A longer or invalid instruction is a gap, not permission to retry early.
    if (!Number.isFinite(ms) || ms > 20_000) throw error;
    result.backupRetryMs = Math.max(5_000, ms);
    await wait(result.backupRetryMs);
    return fetchFeed({ url }, fetchImpl, limits);
  }
}

export async function discover({ feeds, state, now, fetchImpl = fetch, limits = LIMITS, wait = delay }) {
  if (!state || typeof state.seen !== "object" || state.seen === null || Array.isArray(state.seen) ||
    Object.values(state.seen).some((keys) => !Array.isArray(keys) || keys.some((key) => typeof key !== "string"))) throw new Error("Invalid existing news state; refusing to reset deduplication history");
  const sightings = new Map();
  const results = [];
  // Bound simultaneous bodies; consume results in registry order for stable provenance.
  for (let start = 0; start < feeds.length; start += 5) {
    const batch = feeds.slice(start, start + 5);
    const reads = await Promise.allSettled(batch.map(feed => fetchFeed(feed, fetchImpl, limits)));
    for (const [index, feed] of batch.entries()) {
      const result = { sourceId: feed.id, source: plainText(feed.name), feedUrl: feed.url, tier: feed.tier,
        status: "failed", parsed: 0, inspected: 0, usable: 0, relevant: 0, newSightings: 0, alreadySeen: 0, passedOver: 0, rejected: 0, undated: 0, bytes: 0 };
      try {
        const read = reads[index];
        const fallback = read.status === "rejected" && /^HTTP (403|405)$/.test(read.reason?.message) && backups.get(feed.url);
        if (read.status === "rejected" && !fallback) throw read.reason;
        const key = fallback ? feed.id + ":google-news" : feed.id;
        if (fallback) {
          result.directFailure = read.reason.message;
          result.feedUrl = fallback;
          result.source += " via Google News";
        }
        const { xml, bytes } = fallback ? await readBackup(fallback, fetchImpl, limits, result, wait) : read.value;
        result.bytes = bytes;
        const scanned = scanMetadata(xml, { maxBytes: limits.bytes });
        const shape = scanned.status;
        if (shape !== "items") {
          result.status = shape;
          result.reason = shape === "empty" ? "Feed envelope has no items; coverage unconfirmed, not a no-new result." : "Body is not a supported complete RSS/Atom feed.";
          continue;
        }
        const parsed = scanned.items;
        result.parsed = scanned.count;
        const seen = new Set((state.seen[key] ?? []).map(canonicalUrl).filter(Boolean));
        const initial = (fallback || feed.baselineOnJoin) && !Object.hasOwn(state.seen, key);
        const current = new Set();
        for (const item of parsed) {
          result.inspected++;
          const title = fallback ? plainText(item.title).replace(/\s+-\s+Time Out Dubai$/i, "") : plainText(item.title);
          const link = articleUrl(feed, item.link);
          if (!title || !link) { result.rejected++; continue; }
          if (fallback) {
            const date = Date.parse(item.date);
            if (item.publisher !== new URL(feed.url).origin ||
                !/^https:\/\/news\.google\.com\/rss\/articles\/[\w-]+(?:\?oc=5)?$/.test(link) ||
                !Number.isFinite(date) || date > now.getTime() || now.getTime() - date > 10 * 86400000) {
              result.rejected++; continue;
            }
          }
          result.usable++;
          const relevance = relevanceFor(feed, title, link);
          if (!relevance.keep) { if (relevance.reason.startsWith("Passed over")) result.passedOver++; continue; }
          result.relevant++;
          const date = plainText(item.date, 120);
          const parsedDate = Date.parse(date);
          const publishedAt = Number.isFinite(parsedDate) ? new Date(parsedDate).toISOString() : null;
          if (!publishedAt) result.undated++;
          current.add(link);
          if (initial) continue;
          const isNew = !seen.has(link);
          if (isNew) {
            seen.add(link);
            result.newSightings++;
          } else result.alreadySeen++;
          let lead = sightings.get(link);
          if (!lead) {
            lead = { status: "discovered-unread", verified: false, discoveredAt: now.toISOString(), desk: suggestedDesk(title),
              title, link, publishedAt, reportedDate: date || null, relevanceReason: relevance.reason, sources: [], newThisRun: false };
            sightings.set(link, lead);
          }
          lead.newThisRun ||= isNew;
          if (!lead.sources.some((source) => source.sourceId === key)) lead.sources.push({ sourceId: key, source: result.source,
            tier: feed.tier, feedUrl: result.feedUrl, reportedLink: item.link, reportedDate: date || null, publishedAt });
        }
        if (result.usable) {
          // Never evict the tail of a still-present feed, even above 300 entries.
          const recent = [...seen].filter(key => !current.has(key));
          const retain = Math.max(0, limits.seen - current.size);
          state.seen[key] = [...recent.slice(Math.max(0, recent.length - retain)), ...current];
          if (initial) result.baseline = true;
        }
        result.status = result.usable ? (result.rejected || result.undated ? "degraded" : "ok") : "invalid";
        if (!result.usable) result.reason = "No usable title/public HTTPS article links in the inspected window.";
        else if (result.rejected || result.undated) result.reason = "Some metadata was unsafe, incomplete or undated; inspect coverage before relying on this source.";
        if (fallback && result.usable) {
          result.status = "degraded";
          result.reason = result.directFailure + " direct; Google News only, incomplete coverage. Check for duplicates." + (initial ? " Baseline only." : "");
        }
      } catch (error) {
        // Never persist raw exception text, which can include an untrusted URL.
        result.reason = /^(HTTP \d+|incomplete\/unexpected HTTP \d+|feed exceeds response-byte limit|empty response body|unexpected feed redirect; verify destination before accepting it|feed redirect limit exceeded|invalid configured HTTPS feed URL)$/.test(error.message)
          ? error.message : error.name === "TimeoutError" || error.name === "AbortError" ? "Feed request timed out." : "Feed transport/read failed; check source availability from the runner.";
      } finally {
        if (result.directFailure && !result.usable) {
          result.reason = result.directFailure + " direct; Google News: " + result.reason +
            (result.backupRetryMs ? " (one retry)." : "");
        }
        results.push(result);
      }
    }
  }
  const items = [...sightings.values()].filter((lead) => lead.newThisRun).map(({ newThisRun, ...lead }) => lead);
  const usableFeeds = results.filter((result) => result.status === "ok" || result.status === "degraded").length;
  const coverageGaps = results.filter((result) => result.status !== "ok");
  return { state, health: { schemaVersion: 1, checkedAt: now.toISOString(), status: usableFeeds === 0 ? "failed" : coverageGaps.length ? "degraded" : "ok", usableFeeds, configuredFeeds: feeds.length,
    newLeads: items.length, baselines: results.filter(row => row.baseline).length, inspectedWindowPerFeed: null, results }, triage: { schemaVersion: 1, checkedAt: now.toISOString(), status: "discovered-unread", verified: false,
    note: "Latest-run snapshot only, not a managed backlog. Read full sources, resolve UAE eligibility and desk/currency ownership, fact-check and obtain existing Council approval before drafting/publishing. No newsletter.", items },
    exitCode: usableFeeds === 0 ? 1 : 0 };
}

export function renderDigest({ health, triage }) {
  const lines = [`# News discovery — ${health.checkedAt}`, "", `Coverage: ${health.status.toUpperCase()} · ${health.usableFeeds}/${health.configuredFeeds} feeds usable · ${health.newLeads} new unread leads.`, "",
    `Mode: ${health.mode ?? "test"} · run: ${markdownText(health.runId ?? "local")} · state basis: ${markdownText(health.stateBasis ?? "test fixture")}.`, "",
    "All items are DISCOVERED / UNREAD / NOT VERIFIED. A primary feed is source provenance, not a verified story. Secondary news may be cited only after reading, with named inline attribution under the 27 September 2026 amendment. Primary first when readable; original wording; state what remains unconfirmed.", "",
    "The Chairman removed numerical weekly news ceilings on 7 November 2026. Publish only useful, original, source-checked stories; no volume quota. Existing Fact-Checker/Council/Chairman publication gates and incident/safety/security exclusion remain. No automatic article, publication, paid activation or newsletter.", "", "## Feed health", "",
    "| Feed | Outcome | Parsed / inspected | Relevant / new sightings | Coverage note |", "|---|---|---|---|---|"];
  for (const row of health.results) lines.push(`| ${markdownText(row.source)} | ${row.status} | ${row.parsed} / ${row.inspected} | ${row.relevant} / ${row.newSightings} | ${markdownText(row.reason ?? (row.baseline ? "Initial baseline only; not fresh leads." : "Healthy read; zero new sightings means no new lead, not a failure."))} |`);
  lines.push("", `All entries returned in complete, byte-bounded feeds are inspected. Publisher history outside the feed is not covered. Initial baselines: ${health.baselines ?? 0}. Rejected metadata, missing dates and passed-over incident candidates are counted in latest-health.json.`, "");
  if (health.status !== "ok") lines.push("## Coverage gaps — action required", "", "Check the affected public feed from the runner; distinguish transport/blocked access from a dead source. Do not reset state, provision a monitor, retry a paid route or substitute a guessed URL. Zero usable feeds makes this run fail after saving diagnostics.", "");
  for (const item of triage.items) {
    lines.push(`## ${markdownText(item.title)}`, "", `Suggested desk: ${item.desk} · state: discovered-unread · NOT VERIFIED`, "",
      `[Open source article](${markdownUrl(item.link)})`, "", `Reported date: ${markdownText(item.reportedDate ?? "unknown")} (feed metadata; not independently confirmed).`, "",
      markdownText(item.relevanceReason), "", "Provenance:");
    for (const source of item.sources) lines.push(`- ${markdownText(source.source)} (${source.tier}; ${markdownText(source.sourceId)}) · ${markdownText(source.reportedDate ?? "date unknown")}`);
    lines.push("");
  }
  if (!triage.items.length) lines.push("No new unread leads in the inspected windows. This does not mean no relevant news exists.", "");
  return `${lines.join("\n")}\n`;
}
