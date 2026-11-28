// Exact measured guide routes whose editorial comparison artwork was
// transferred before its table came into view. Do not widen by prefix.
export const GUIDE_COMPARISON_ART_ROUTES = Object.freeze([
  "/guides/best-cashback-cards-uae-2026/",
  "/guides/best-dining-cards-uae-2026/",
  "/guides/best-entry-level-cards-2026/",
  "/guides/best-fuel-cards-uae-2026/",
  "/guides/best-lounge-access-cards-uae-2026/",
  "/guides/best-no-annual-fee-cards-uae-2026/",
  "/guides/best-skywards-cards-uae-2026/",
]);

export function guideComparisonArtworkEnabled(path) {
  return GUIDE_COMPARISON_ART_ROUTES.includes(path);
}
