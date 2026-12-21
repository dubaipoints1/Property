import { getStockEntry } from "./stockManifest";
import { hasPhoto, listingPhoto } from "./editionPhotos";
import { canLead, currentReporting, editionGuide, NEWS_EDITION_SIZE } from "./homeNews";

// This press photograph identifies the property, not the state of the pool.
// Do not opt other editorial assets (including card art) into photo slots.
export const palmPressSlug = "press-anantara-the-palm-dubai-aerial";
export function homePhoto(id: string) {
  if (id === "anantara-palm-year-end-sale-resident-rate-december-2026"
      && getStockEntry(palmPressSlug)?.source === "editorial") {
    return { slug: palmPressSlug, caption: "File photo · Main pool closed for works" };
  }
  return listingPhoto(id);
}

type Story = { id: string; data: { publishedAt: Date; staleAfter?: Date } };
type Guide = Story & { data: { updatedAt: Date } };
type Picture = { slug: string; caption?: string } | undefined;

export function guidePlacementStop(guide: Guide, lead = false) {
  const until = Math.min(guide.data.staleAfter?.getTime() ?? Infinity,
    guide.id === "dubai-shopping-festival-2026" ? Date.parse("2027-01-17T00:00:00+04:00") : Infinity,
    lead ? guide.data.updatedAt.getTime() + 30 * 86400000 + 1 : Infinity);
  return until === Infinity ? undefined : until;
}

export function frontEdition<N extends Story, G extends Guide>(
  news: readonly N[], guides: readonly G[], now: Date,
  picture: (id: string) => Picture = homePhoto,
  illustrated: (guide: G) => boolean = g => hasPhoto(`guide-${g.id}`),
) {
  // The homepage cover requires a photograph, but only within the selected
  // edition. The first remaining report gets the first row, with or without art.
  const current = currentReporting(news, now).slice(0, NEWS_EDITION_SIZE);
  const featured = current.find(n => canLead(n, now) && picture(n.id));
  const secondary = current.find(n => n !== featured);

  const eligible = guides.filter(g => g.data.publishedAt <= now && g.data.updatedAt <= now
    && +now < (guidePlacementStop(g) ?? Infinity));
  const latest = editionGuide(eligible, now, () => false);
  const dated = eligible.filter(g => illustrated(g)
    && now.getTime() - g.data.updatedAt.getTime() <= 30 * 86400000);
  const visual = editionGuide(dated, now, illustrated);
  const guideLead = featured ? undefined : visual;
  const rows = [visual, latest].filter((g, i, all): g is G =>
    !!g && g.id !== guideLead?.id && all.findIndex(x => x?.id === g.id) === i);
  return { featured, guideLead, secondary, rows,
    extra: current.filter(n => n !== featured && n !== secondary).slice(0, 2 - rows.length) };
}
