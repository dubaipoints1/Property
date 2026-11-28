# Poland airport guide: keep regional typography within the mobile budget (T3)

## Scope and evidence

Only `/guides/air-arabia-poland-choose-your-airport/`. The measured live baseline was 270,323 B (264.0 KiB), mobile 94, accessibility 100 and CLS 0. The trace requested three large fonts for this guide: Newsreader Latin italic, Newsreader Latin-ext italic and Geist Latin-ext normal (114,194 B of initial transfer altogether). There was no art request in that trace. Original words, links, attribution, images, SEO, search text, analytics and the whole article body are out of scope for changes.

## Delivery change

- Reuse the existing exact CSS inliner for the seven linked stylesheets, preserving the cascade and both normal Latin preload identities. Do not purge selectors, fetch new origins or alter scripts.
- Append three same-family variable faces for this exact document. They come from the **three exact originally served WOFF2s**, not a synthetic or merged Latin face. The Latin-ext declarations retain the same ownership for `ę`, `ł` and `ń` (Gdańsk, Wałęsa); the original Latin region still owns `ó` (Kraków). The selector cascade and full original regional fallbacks remain, so unsupported or later text is not stripped or silently assigned to a different source face. Existing OFL-1.1 notices are still served unchanged.
- Original binaries: 52,572 + 39,684 + 16,512 B. Exact scoped outputs: 34,324 + 2,304 + 2,236 B. Saving: 69,904 B; this is a raw font comparison, not a Lighthouse result.

## Local proof and release gates

- Pinned report and real compiled HTML: full body (including JS-off behaviour markup), canonicals, title, scripts, JSON-LD and unchanged head styles identical; the seven original CSS hashes/order match after inlining; same two preloads; replay is a no-op. Source hashes, licence, route/canonical, article identity and font regions fail closed on drift. Focused tests pass 2/2, including non-target routes.
- Reproduced the source-region outlines, variable advances, line metrics and coherent cmap at their recorded weights. HarfBuzz comparisons: 5,873 normal contextual/feature cases plus 16 explicit `pl` cases (400/600), with the same glyphs, clusters, offsets, extents and advances.
- Model applying the exact real CSS/HTML diff to the observed wire receipt: 179,572–183,270 B (175.4–179.0 KiB) at local Brotli strengths 11 to 5. This assumes the original other requests/headers and only the intended font files transfer; it is not an observed hosted result or a ≥95 claim.
- On the exact hosted commit, run at least three cold mobile samples (initial strictly below 204,800 B and performance ≥95); inspect that the original Latin-ext files do not redundantly transfer and no pre-LCP regression appears; compare visual Polish text, keyboard/links and no-JS at mobile/desktop. Confirm unchanged search artifacts and tracking. Council approval and post-release live verification remain mandatory.
