# 28 November: text-led Guides mobile delivery (T3)

## Scope and decision

Optimise only the 29 measured transfer misses listed in `scripts/build/guide-text-speed-routes.json`. There were two observations of the same cause in the site census: 19 text guides and 10 additional text guides. The baseline cold initial transfer range was 207,917–215,796 bytes (203.0–210.7 KiB); mobile performance was 93–99. Three of these pages also missed 95: AECB credit report (94), Emirates NBD first-card statement (94), and UAE airport lounge access (93). The separate first-credit-card score-only check, seven comparison routes, image-led guides, and index are out of scope for this change.

Use the existing guarded style delivery helper: inline each route's seven existing CSS assets byte for byte at its stylesheet position and place the two unchanged normal font preloads immediately before those styles. Add one authorisation-pinned italic subset limited to these 29 routes. No runtime script, security or analytics setting, guide copy, article date, author, rights or image changes. The original Newsreader italic remains a fallback for glyphs outside the pinned subset. Do not generalise the allowlist from template or URL patterns.

## Completed local evidence

- Verified real previous compiled HTML for all 29 routes: byte-identical complete body and same ordered scripts, metadata (including canonicals and JSON-LD), head styles and font preload identities; each of the seven existing stylesheet hashes and their cascade order match; one scoped same-family italic rule is added; second application is a no-op.
- Pinned licensed Newsreader Italic WOFF2: 27,044 bytes, SHA-256 `1898f38b09de602358dc9ee93881ad948df626de7ca5dc8f84b080df7273aa6c`. A deterministic build of the existing Latin font passed original outlines/metrics/axes, 43 reviewed strings (including the layout zero probe), and 1,452 HarfBuzz comparisons across variable weights and optical sizes. There was no required corpus codepoint absent from the original Latin face.
- The isolated delivery and existing comparison tests passed 5/5: non-allowlisted Guide index, first-card guide and seven comparison files are untouched, font identity/deck drift rejects, and native art behaviour on the separate seven remains covered.

## Release checks still required

Verify exact built and hosted identity against the final reviewed commit. Compare the exact deployed public-route inventory, SEO/search data and unaffected pages. Check cold 412px mobile `<204800` bytes and `≥95` on all 29; repeat the three existing score misses and other near-threshold results on the same host. Compare light/dark below/above-the-fold reader layout and font fallback/CLS, and inspect JS-off reading/navigation. Leave the existing tracking intact; record late optional requests separately as the existing audit does. Do not merge or make live without Council sign-off and executed hosted checks; verify production afterwards.
