import { isDealLiveAt } from "./dealWindow.mjs";

/**
 * Use the recorded review date, not editorial guesses from headline dates.
 * A review date is a warning, not evidence an event or an offer has ended.
 * Dates are inclusive through the recorded Dubai day.
 * @param {{ staleAfter?: Date, updatedAt?: Date, publishedAt: Date }} entry
 * @param {number} nowMs
 */
export function isNewsSourceReviewDue(entry, nowMs) {
  const review = entry.staleAfter?.getTime();
  if (review === undefined || !Number.isFinite(review) || !Number.isFinite(nowMs)) return false;
  const touched = (entry.updatedAt ?? entry.publishedAt).getTime();
  return Number.isFinite(touched) && touched < review
    && !isDealLiveAt({ expiresOn: entry.staleAfter }, nowMs);
}
