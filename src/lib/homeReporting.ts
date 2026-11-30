import { orderNews } from "./homeNews";

type ReportingEntry = { id: string; data: { publishedAt: Date } };

export function selectHomeReporting<T extends ReportingEntry>(
  entries: readonly T[],
  buildAt: Date,
) {
  const buildTime = buildAt.getTime();
  if (!Number.isFinite(buildTime)) throw new Error("Invalid homepage reporting build date");

  // Retain publication dates and the existing deterministic tie-break. Future
  // posts cannot become a lead or headline before their publication time.
  const ordered = orderNews(entries).filter(entry => entry.data.publishedAt.getTime() <= buildTime);
  const [lead, ...headlines] = ordered.slice(0, 5);
  return { lead, headlines };
}
