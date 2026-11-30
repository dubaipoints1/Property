import { orderNews } from "./homeNews";

type ReportingEntry = { id: string; data: { publishedAt: Date } };
export type HomeReportingPin = { id: string; until: string };

// An explicit editorial choice for this review candidate, not a popularity
// score. 15:00Z is 19:00 Dubai on the final published camp day. Evaluated
// ONLY during a build: an already deployed static page cannot unpin itself.
// Remove the pin before a production release, or rebuild at or after the boundary.
export const HOME_REPORTING_PIN: HomeReportingPin = {
  id: "hatta-art-creator-camp-december-family-sessions",
  until: "2026-12-03T15:00:00Z",
};

export function selectHomeReporting<T extends ReportingEntry>(
  entries: readonly T[],
  buildAt: Date,
  pin: HomeReportingPin | null = HOME_REPORTING_PIN,
) {
  const buildTime = buildAt.getTime();
  if (!Number.isFinite(buildTime)) throw new Error("Invalid homepage reporting build date");

  // Retain publication dates and the existing deterministic tie-break. Future
  // posts cannot become a lead or headline before their publication time.
  const ordered = orderNews(entries).filter(entry => entry.data.publishedAt.getTime() <= buildTime);
  const pinUntil = pin ? Date.parse(pin.until) : NaN;
  const pinned = pin && Number.isFinite(pinUntil) && buildTime < pinUntil
    ? ordered.find(entry => entry.id === pin.id)
    : undefined;
  const lead = pinned ?? ordered[0];
  const headlines = ordered.filter(entry => entry.id !== lead?.id).slice(0, 4);
  return { lead, headlines };
}
