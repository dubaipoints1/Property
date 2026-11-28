# Exact supporting-media delivery for 14 measured Guides

28 November 2026 — delivery only. House typography, terms, source links,
lead/first-viewport images, photos, card marks, disclosures, reader journey,
credits, dates and tracking remain unchanged. No rights or content changes.

The 412×823 at 1.75× live mobile baseline captured 14 separate Guides
outside the seven comparison guides and their two photo variants, the
text-only guide cohort, Polish glyph case and first-card score-repeat.
The initial 12 count omitted two independently measured leaves: the
release scope is 14 (13 supporting art placements, seven related card
marks across two pages and four authoritatively matched comparison
marks on eligibility). The exact route and receipt values are in
`scripts/build/guide-viewport-media-routes.json`.

| Measured guide | Original transfer | Measured early art | Existing position / treatment |
| --- | ---: | ---: | --- |
| Best Grocery | 368.6 KiB | 158.6 KiB | Supporting photo at y=10,500 |
| Best Premium | 245.1 KiB | 33.0 KiB | Supporting photo at y=12,669 |
| UAE Cards for Hotel Points | 230.4 KiB | 21.2 KiB | Supporting photo at y=7,783 |
| UAE Points Programmes for Premium Cabins | 259.8 KiB | 50.2 KiB | Supporting photo at y=8,709 |
| Expat Banking Basics | 296.8 KiB | 89.4 KiB | Supporting photo at y=5,549 |
| Expat Car Costs | 366.4 KiB | 156.8 KiB | Supporting photo at y=8,365 |
| Expat Points 101 | 246.3 KiB | 38.8 KiB | Supporting photo at y=4,965 |
| Expat Starter | 291.1 KiB | 93.8 KiB | Supporting photo at y=10,620, not an eager lead |
| Golden Visa Cards | 279.5 KiB | 71.8 KiB | Supporting photo at y=6,914 |
| Salary Transfer Mechanics | 235.1 KiB | 24.7 KiB | Supporting photo at y=10,390 |
| Skywards Business Class Redemptions | 229.8 KiB | 23.6 KiB | Supporting photo y=3,073 and related mark y=3,437 |
| UAE Corporate Tax Overview | 254.8 KiB | 46.3 KiB | Supporting photo at y=8,282 |
| UAE Credit Card Eligibility | 259.1 KiB | 48.0 KiB | Four measured comparison marks at y=1,930/2,770; unrequested supporting photo is outside this change |
| UAE Transfer Ratios | 315.8 KiB | 109.2 KiB | Supporting illustration y=2,939, with its existing AI disclosure, and six related marks y=3,240 |

The requests fired before observed first contentful paint despite their
document positions. Only those existing image tags get viewport and
no-script delivery; Pagefind and the internal link audit consume the
unmodified art first. Supporting boxes retain the existing intrinsic
aspect ratios and 440px height clamp, and existing card box geometry
does not change. Source links, captions and AI or publisher credits
stay on the original page outside the inert image copy. Positive
intersection starts the original request, and card links also reveal
on keyboard focus. Scripting-disabled browsers see the original image;
unsupported IntersectionObserver gets immediate normal output.

The 13 linked-CSS routes still model at 206.2–212.1 KiB before module
overhead if only their measured image requests disappear. Expat Starter
models 197.3 KiB before overhead and already has inlined CSS; it may
still need a distinct source-equivalent italic subset and repeated
score verification. Expat Points 101 and Eligibility also recorded
94 mobile scores. These are estimates, not release claims. Check the
exact combined preview and live release against <200 KiB and 95+
mobile, JS-off art and attribution, portrait/landscape geometry, no
horizontal overflow, swipe and keyboard table/related controls, no
above-the-fold art delay, local parity and independent Council gates.

## Independent typography margin follow-up

The 13 linked-CSS Guide leaves preserve the complete verified stylesheet
bodies in order and keep both original normal font hints. Expat Starter
already uses exact inline CSS, so this pass only appends the same-source
italic declaration and does not reread or rewrite any prior CSS.
The single external italic subset is 26,744 B with the original
Newsreader variable axis and ordered fallback faces retained. The
current 14-guide deck/emphasis proof covers 24 source strings, the
zero-width fixture and 825 equal HarfBuzz cases; no source-unsupported
glyph was observed in this corpus. Live traces did not request a
Latin-extended italic or UI supplement for these routes. The separate
Polish-glyph guide is not in this scope. Same font-source/OFL notices
remain, and the output reproduces byte-for-byte using
`scripts/fonts/subset-guide-media-italic.py --check`.

In-memory exact HTML comparison preserves every body byte during
the typography pass and is idempotent on all 14. Media and CSS/font
timing are modelled jointly at 166.4–174.6 KiB (Brotli q5 and gzip,
including a 2,200-byte allowance for the new module and 1,760-byte
allowance for font transport). This is not a hosted transfer or
Lighthouse result. The earlier 94 scores still need an exact hosted
recheck and a production read-back.
