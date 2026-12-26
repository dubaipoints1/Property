import { inEdition } from "../data/retiredNews";
import { newsBriefs, newsPicks } from "../data/newsEdition";
import { newsRecheckFor } from "../data/newsRechecks";
import { dealDeadlineMs } from "./dealWindow.mjs";
import { editorialJourney } from "./editorialJourneys";
import { isNewsSourceReviewDue } from "./newsSourceReview.mjs";

// Original publication dates order the archive; review dates never re-date it.
type PublishedEntry = { id: string; data: { publishedAt: Date } };
type UpdatedEntry = { id: string; data: { updatedAt: Date } };

export const HOME_NEWS_LIMIT = 6;
export const HOME_GUIDE_LIMIT = 3;
export const NEWS_EDITION_SIZE = 8;
export const NEWS_EARLIER_PREVIEW_SIZE = 3;

function orderedUnique<T extends { id: string }>(entries: readonly T[], date: (entry: T) => Date): T[] {
  const times = new Map<T, number>();
  for (const entry of entries) {
    const time = date(entry).getTime();
    if (!Number.isFinite(time)) throw new Error(`Invalid editorial date: ${entry.id}`);
    times.set(entry, time);
  }
  const ordered = [...entries].sort((a, b) => times.get(b)! - times.get(a)! || a.id.localeCompare(b.id, "en"));
  const seen = new Set<string>();
  return ordered.filter(entry => {
    if (seen.has(entry.id)) return false;
    seen.add(entry.id);
    return true;
  });
}

export function orderNews<T extends PublishedEntry>(entries: readonly T[]): T[] {
  return orderedUnique(entries, entry => entry.data.publishedAt);
}

export function selectHomeNews<T extends PublishedEntry>(entries: readonly T[]): T[] {
  return orderNews(entries).slice(0, HOME_NEWS_LIMIT);
}

export function selectHomeGuides<T extends UpdatedEntry>(entries: readonly T[]): T[] {
  return orderedUnique(entries, entry => entry.data.updatedAt).slice(0, HOME_GUIDE_LIMIT);
}

type NewsItem = PublishedEntry & { data: {
  staleAfter?: Date; updatedAt?: Date; beat?: string; category?: string;
  relatedBanks?: readonly unknown[]; relatedCards?: readonly unknown[]; relatedPrograms?: readonly unknown[];
} };

const FEATURE_MAX_AGE_MS = 7 * 86400000;
const EDITION_MAX_AGE_MS = 14 * 86400000;
const coreCategories = new Set(["programme-change", "card-launch", "salary-transfer", "regulation"]);
const pickOrder = new Map(newsPicks.map((slug, rank) => [slug, rank]));

// A desk alone doesn't tell us whether a travel story concerns miles or
// a market inside an airport. A title or a photograph never decides this.
function priority({ id, data }: NewsItem) {
  if (isNewsBrief(id)) return newsPicks.length + 1;
  const rank = pickOrder.get(id);
  if (rank !== undefined) return rank;
  if (data.category && coreCategories.has(data.category)) return 0;
  if (data.beat === "banking" || data.relatedBanks?.length || data.relatedCards?.length
    || data.relatedPrograms?.length) return newsPicks.length;
  return undefined;
}

export function isNewsBrief(id: string) {
  return newsBriefs.includes(id);
}

export function withinFeatureWindow(publishedAt: Date, at: Date) {
  const age = at.getTime() - publishedAt.getTime();
  return age >= 0 && age <= FEATURE_MAX_AGE_MS;
}

export function canLead(post: NewsItem, at: Date) {
  return !isNewsBrief(post.id) && withinFeatureWindow(post.data.publishedAt, at);
}

// Only an individual editorial review can label a booking closed or an
// offer ended. An overdue check without a finding gets a neutral warning.
export function newsListingNotice(post: NewsItem, now: number) {
  return newsRecheckFor(post.id, post.data, now) ?? (isNewsSourceReviewDue(post.data, now)
    ? { label: "Check dates", note: "Check the original source for current terms and availability." }
    : undefined);
}

// YAML date-only values land at UTC midnight, not 04:00 Dubai cut-offs.
// Match the newsroom's inclusive Dubai day, but retain exclusive stops
// for explicit timestamps (including an earlier booking cut-off).
export function placementStop(post: NewsItem, lead = false) {
  const { staleAfter, publishedAt } = post.data;
  const stop = editorialJourney("news", post.id)?.hideFromHubAt;
  const review = staleAfter?.getTime();
  const until = review === undefined ? Infinity
    : review % 86_400_000 === 0 ? dealDeadlineMs(staleAfter!) + 1 : review;
  return Math.min(until, stop ? Date.parse(stop) : Infinity,
    publishedAt.getTime() + (lead ? FEATURE_MAX_AGE_MS : EDITION_MAX_AGE_MS) + 1);
}

// Select stories before looking up any photos. A passed review date stops
// promotion; it does not prove the offer ended or remove the original story.
function rankedReports<T extends NewsItem>(ordered: readonly T[], at: Date) {
  const now = at.getTime();
  if (!Number.isFinite(now)) throw new Error("Invalid edition date");
  const ranked: { post: T; rank: number; lead: boolean }[] = [];
  for (const post of ordered) {
    if (!inEdition(post, at)) continue;
    const { publishedAt, staleAfter, category } = post.data;
    const age = now - publishedAt.getTime();
    if (age < 0 || !(now < placementStop(post))) continue;
    if (category === "deal-update" && !staleAfter) continue;
    const rank = priority(post);
    if (rank !== undefined) ranked.push({ post, rank, lead: canLead(post, at) });
  }
  // Current lead candidates precede second-week picks. Stable sort keeps
  // publication chronology within each editorial rank.
  return ranked.sort((a, b) => Number(b.lead) - Number(a.lead) || a.rank - b.rank).map(item => item.post);
}

export function currentReporting<T extends NewsItem>(entries: readonly T[], at: Date) {
  return rankedReports(orderNews(entries), at);
}

export function editionGuide<T extends PublishedEntry & UpdatedEntry>(
  entries: readonly T[], at: Date, illustrated: (entry: T) => boolean,
) {
  const recent = selectHomeGuides(entries.filter(({ data }) => data.publishedAt <= at && data.updatedAt <= at));
  return recent.find(illustrated) ?? recent[0];
}

export function partitionNewsEdition<T extends NewsItem>(entries: readonly T[], at: Date) {
  const ordered = orderNews(entries).filter(post => inEdition(post, at) && post.data.publishedAt <= at);
  const current = rankedReports(ordered, at).slice(0, NEWS_EDITION_SIZE);
  const remaining = ordered.filter(post => !current.includes(post));
  const first = current[0];
  const featured = first && canLead(first, at) ? first : undefined;
  const rest = current.filter(post => post !== featured && !isNewsBrief(post.id));
  const latest = orderNews(featured ? rest.slice(0, 3) : rest);
  const more = [...rest.slice(latest.length), ...current.filter(post => isNewsBrief(post.id))];
  return {
    current, featured, latest, more,
    earlier: remaining.slice(0, NEWS_EARLIER_PREVIEW_SIZE),
    archive: remaining.slice(NEWS_EARLIER_PREVIEW_SIZE),
    total: ordered.length,
  };
}

export function newsDeskLabel(beat?: string): string {
  switch (beat) {
    case "banking": return "Banking";
    case "airline": return "Airlines";
    case "hotel": return "Hotels";
    default: return "Newsroom";
  }
}

export function newsCategoryLabel(category: string): string {
  return category.split("-").map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
}
