---
chairman-status: approved
chairman-approved-on: 2026-11-30
---

# Four photo-led homepage sections — 30 November 2026

Status: **owner approved the scoped rollout, subject to Council and release checks**. Mostafa directed: “Ok, get Council sign-off and roll out the four-section homepage once the checks pass. Keep the hero and tracking unchanged.” Reviewed [four-section preview](https://832d04f3.dubaipoints.pages.dev/) `2053b2a1546b5eaa3841893cf168bf8a38d5e87d`; live base `c42af3c036ab6b9c2f5ebb7b5c6dd3793e1ff6da`.

Mostafa asked for more photos, less copy and four large sections. Below the unchanged hero and proof, use Latest News, Guides, Salary Tracker and Credit Cards, 2×2 on wider displays and one reading column on phones. Each has a clear native link to its full section.

- News: newest suitable published photo feature (no stale or future pin), with one dated supporting headline.
- Guides: a recently updated guide with matching cleared photography where available, otherwise the clearly labelled UAE expat starter guide. Add at most one newer guide link, without repeating the feature. Guide update dates are separate from news publication dates.
- Salary Tracker: contextual calculator photograph from the manifest, one sentence and a tracker link; eligibility, payouts and conditions are on the tracker as before, not summarised as promotional amounts.
- Cards: three existing verified issuer images with direct review links; keep the sourced fees, salary thresholds, VAT/other qualifiers and links to Finder and Compare together in the native optional details. No ranking or carousel.
- Keep the four starting paths and Deals in a short native-link block. The existing strategy and directory remain in an expandable section; no change to their algorithms, terms, live data, tracking or other pages.

Use the [two-by-two feature grid pattern](https://preview.21st.dev/@ln-dev7/components/bento-01) for visual hierarchy and [split image plus headlines](https://21st.dev/@ziegfiroyt/components/blog25) for the small News section, implemented with existing Astro and site tokens. No imported demo code, dependencies, new image rows or paid calls. Use existing credited photography and issuer art; do not download the pictures at the opening hero's expense.

Before release: check the exact hosted build and mobile budget, independent Council reviewers, and the executed PR gates. Reverify the production deployment and public homepage after merging. The preview checks cover browser-emulated phones, not a fresh physical iPhone test.

Separate build prerequisite `751df624`: the known archived deal heading selects an existing shared upright font if and only if the audited route and other display copy match. The active route guard, deal body, terms, dates and offer logic are preserved. Review separately as a build gate within this PR; no wider deal change is authorised.
