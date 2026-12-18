import { getStockEntry } from "./stockManifest";
import { hasPhoto, listingPhoto } from "./editionPhotos";
import { currentReporting, editionGuide } from "./homeNews";
import { withinFeatureWindow } from "./homeReporting";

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

export function frontEdition<N extends Story, G extends Guide>(
  news: readonly N[], guides: readonly G[], now: Date,
  picture: (id: string) => Picture = homePhoto,
  illustrated: (guide: G) => boolean = g => hasPhoto(`guide-${g.id}`),
) {
  const current = currentReporting(news, now);
  const stories = current.filter(n => withinFeatureWindow(n.data.publishedAt, now));
  const featured = stories.find(n => picture(n.id));
  // If the lead is not today's first report, give that report the first row.
  const leadSlug = featured && picture(featured.id)?.slug;
  const otherPhoto = stories.find(n => {
    const slug = picture(n.id)?.slug;
    return slug && slug !== leadSlug;
  });
  const secondary = featured && featured === current[0] ? otherPhoto ?? current[1] : current[0];

  const eligible = guides.filter(g => g.data.publishedAt <= now && g.data.updatedAt <= now
    && (!g.data.staleAfter || now < g.data.staleAfter)
    && (g.id !== "dubai-shopping-festival-2026" || now < new Date("2027-01-17T00:00:00+04:00")));
  const latest = editionGuide(eligible, now, () => false);
  const dated = eligible.filter(g => illustrated(g)
    && now.getTime() - g.data.updatedAt.getTime() <= 30 * 86400000);
  // The festival guide is a seasonal pick, never a permanent front-page fixture.
  const festival = dated.find(g => g.id === "dubai-shopping-festival-2026");
  const visual = festival ?? editionGuide(dated, now, illustrated);
  const guideLead = featured ? undefined : visual;
  const rows = [visual, latest].filter((g, i, all): g is G =>
    !!g && g.id !== guideLead?.id && all.findIndex(x => x?.id === g.id) === i);
  return { featured, guideLead, secondary, rows,
    extra: current.filter(n => n !== featured && n !== secondary).slice(0, 2 - rows.length) };
}
