# Homepage Editorial Utility — 30 November 2026

Status: **preview authorised; production not authorised.** Mostafa selected Editorial Utility in the private design reference and asked to make the changes in the scoped homepage recommendation. Stage 7 remains pending for any production release. Baseline: **6e64fd32cf3fbe24acdd5196ad671a2f99e621db**.

## Reader goals

- Show Latest Reporting immediately after the existing hero and abbreviated proof without flattening the hero or changing its controls, video, poster or assets.
- Present one lead and up to four dated headlines with clear native links. Use published site material only; future entries and duplicate lead links are excluded. The Hatta pin is for this dated preview and is tested at build time only. Refresh/remove it before approving a later production release. It cannot change an already deployed static page on its own.
- Keep the four Starting Points and existing Live Offers. Show three editorial examples for different card needs, with UAE fees/salary only where sourced, honest qualifications, genuine or explicitly unavailable art, and links to the existing decision tools. Do not rotate, rank or change any bank terms. Preserve the existing lower-page strategy tool rules and separate dated Guides.
- Keep colours/tokens, shared header, Card Finder/Compare, feed inputs, publisher, tracking and backgrounds outside this scope unchanged. Keep reading and native links immediately available with keyboard, reduced motion and no JS.

## Reference and review

- [21st Split Image Blog List](https://21st.dev/@ziegfiroyt/components/blog25) is a composition reference for one lead plus compact entries. Implement natively in Astro, not copied source, styles or demo art. This first edition remains text-led because the pinned story has no cleared photo; no decorative image substitutes.
- [21st Responsive Basis](https://21st.dev/@sean0205/components/c-carousel-4) was reviewed and intentionally not used: all three homepage examples should be visible. No 21st packages, generation, paid services or new dependencies.
- Compare the exact built baseline and candidate: mobile light/dark/narrow, desktop, keyboard, anchor offsets, loading and accessibility controls, reduced-motion toggle and no-JS. Preserve hero identity and avoid initial video or card-image transfer. Measure the first headline distance and page-weight change; distinguish lab Chrome and any browser-engine emulation from physical iPhone Safari. Share immutable preview before requesting Safari and production direction.
