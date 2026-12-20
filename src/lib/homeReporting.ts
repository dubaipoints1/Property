import { orderNews, withinFeatureWindow } from "./homeNews";
export { withinFeatureWindow };

type ReportingEntry = { id: string; data: { publishedAt: Date; staleAfter?: Date } };

export function selectHomeReporting<T extends ReportingEntry>(
  entries: readonly T[],
  buildAt: Date,
  hasPhoto: (entry: T) => boolean = () => false,
) {
  const buildTime = buildAt.getTime();
  if (!Number.isFinite(buildTime)) throw new Error("Invalid homepage reporting build date");

  // Retain publication dates and the existing deterministic tie-break. Future
  // posts cannot become a lead or headline before their publication time.
  const ordered = orderNews(entries).filter(entry => entry.data.publishedAt.getTime() <= buildTime);
  // An illustrated feature may lead the shelf, not the publication order.
  // Never promote an old or expired article just to show a photograph.
  const featured = ordered.find(entry => withinFeatureWindow(entry.data.publishedAt, buildAt)
    && (!entry.data.staleAfter || buildTime < entry.data.staleAfter.getTime())
    && hasPhoto(entry));
  const lead = featured ?? ordered[0];
  const headlines = ordered.filter(entry => entry.id !== lead?.id).slice(0, 3);
  return { lead, headlines, featured: Boolean(featured) };
}
