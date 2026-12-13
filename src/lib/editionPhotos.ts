import { getStockEntry } from "./stockManifest";

// Listing-only associations: the file photo identifies a subject, not a
// particular departure, seat, meal or offer. Never borrow by desk alone.
const emirates = {
  slug: "news-skywards-miles-expiry-birthday-month-rule-ends-2027",
  caption: "File photo: Emirates A380",
};
const files = new Map([
  ["etihad-december-promo-seats", {
    slug: "news-etihad-miles-rate-holds-2-94-fils-second-sale",
    caption: "File photo: Etihad 787",
  }],
  ["emirates-family-check-in", emirates],
  ["emirates-christmas-festive-menu-check-your-flight-2026", emirates],
  ["gitex-dubai-summit-expo-venues-metro-2026", {
    slug: "card-emirates-nbd-go4it-gold",
    caption: "File photo: Dubai Metro interior",
  }],
]);

export function hasPhoto(slug: string) {
  const entry = getStockEntry(slug);
  return entry?.source === "pexels" || entry?.source === "unsplash";
}

export function listingPhoto(id: string) {
  const slug = `news-${id}`;
  if (hasPhoto(slug)) return { slug, caption: undefined };
  const file = files.get(id);
  return file && hasPhoto(file.slug) ? file : undefined;
}
