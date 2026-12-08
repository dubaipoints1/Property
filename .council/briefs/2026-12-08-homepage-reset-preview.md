# DubaiPoints homepage reset — design review, 8 December 2026

**Authority:** Mostafa asked for a complete redesign after rejecting the live homepage. This branch is for visual selection, not permission to replace production. It does not alter the existing `/` route, navigation, footer, tracking, card data, editorial entries, or the approved Journey Aperture video.

## Three directions

| Direction | Hierarchy | Trade-off |
|---|---|---|
| The Front Page | A short, site-specific opening beside one large credited image. Latest News & Guides is a flat editorial line, followed by four actions and an unboxed card rail. | The recommended balance: publication identity without burying news or making all offers compete for attention. |
| The City Edition | A single still image of Dubai under the existing short headline. News and the image-led feature sit just below the frame. | The strongest sense of place, using more of the first mobile viewport than the other directions but no scroll-scrub, autoplay or scroll lock. |
| The Decision Desk | Finder, Compare, Salary Tracker and Deals are the opening interaction. The photo and the desk stories sit alongside those choices on desktop and follow on a phone. | Best for returning tool users; less immersive as a publication front page. |

All three use existing Newsreader and Geist, light/dark tokens, actual story dates, genuine manifest-backed photography and the existing swipeable issuer-card component. Guides use their review dates and News its publication dates. A credited newcomer guide supplies the main image when no fresh News article has an appropriate one. It does not masquerade as breaking news. Current news remains visible without swiping. The carousel keeps existing unranked examples, visible issuer credits and links; it never auto-advances.

Composition references only: [21st Editorial Image Hero](https://21st.dev/@felipemenezes098/components/hero-07), [Split Hero With Image Cards](https://21st.dev/@felipemenezes098/components/hero-08), [Cover Bleed Hero](https://21st.dev/@kedhareswer/components/cover-bleed-hero) and [Carousel 08](https://21st.dev/@shadcnspace/components/carousel-08). Applied the image-led split and magazine proportions without copying code, demo media, flash effects or dependencies. Existing design context in `.21st/design.json` remains the authority; wait for owner choice before adding a durable design decision there.

## Preview versus release

The comparison URLs only render in development, a non-hosted opt-in review build, or the exact `codex/dec08-homepage-reset` Cloudflare preview branch. They are excluded from the sitemap (`/dev/`), carry noindex/nofollow/noarchive and excluded from Pagefind; do not add to production nav or install new dependencies. No production redirects or observability changes. Do not merge this preview PR. Once Mostafa selects an exact rendered direction, prepare a separate homepage-only release branch with one route and no comparison switcher; verify live targets/anchors, Lighthouse and bytes, keyboard and reduced motion, iPhone Safari and exact T3 Council/hosted release checks.
