---
slug: editorial-utility-2026-12-06-preview
assigned-editor: managing-editor
tier: T2
chairman-status: pending
status: owner-review-candidate
---

# Editorial Utility homepage refinement — 6 December 2026

Owner direction, 6 December: “the home page still needs working on UX”. Implement for preview only, in the existing one-section News & Guides direction. This changes the existing homepage presentation, not a new homepage section or template. It does not carry the approval from the previous release forward to this candidate.

- Show the newest actually published item first, with its date. Keep one separate photo feature only when an eligible cleared image exists. Do not duplicate the newest item if it is also the featured item. Keep one dated guide, visible credit and both archive links. The photo opens its story; its attribution is a separate link.
- Group Card Finder, Compare cards and Salary Tracker first in Quick tools. Keep all six destinations, the native anchor and all existing routes. Label the lower directory’s salary count as comparable offers; it is a subset, not the tracker total.
- Keep the Journey Aperture hero, its media and controller, existing analytics, datasets, and the separate unboxed manual carousel with the same genuine issuer art and terms. No new dependencies, image assets, effects, auto-advance or paid calls.

Inspiration only: [21st manual rails](https://21st.dev/blog/react-carousel-components), [USWDS compact dated links](https://designsystem.digital.gov/components/collection/) and [W3C carousel navigation](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/). No imported component code or new design tokens.

## Local verification

Baseline: protected main `c1f0f373f2b8fe5a91ee88d92a13a5483621c231`. Node 22.20.0 static build passed, including 36,981 internal links. Astro reported zero errors and warnings, with seven existing hints. All 1,558 tests passed in two runs: 1,517 normal and 41 local fixture tests using explicit loopback access.

Loopback Chromium, with all third-party requests blocked: 390 px light/dark, 320 px light, 844 px landscape dark, desktop light/dark and mobile without JavaScript. Exercised the real hero anchor jump, first dated headline, photo navigation and independent attribution, missing-photo state, all six 44 px or taller tool links, and native swipe/buttons with no automatic advance. No document overflow in tested viewports. The 390 px news section measured 545 px versus 588 px in the live read-only comparison. This is not physical iPhone Safari, a hosted performance retest, independent Council sign-off or production QA.

Next: show the exact rendered candidate to Mostafa, verify on iPhone Safari and obtain independent Standards, UX and Section reviews and Chairman approval. Run the appropriate exact-head hosted checks before any release. Nothing in this brief authorises a merge or deployment.
