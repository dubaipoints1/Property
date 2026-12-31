---
slug: compact-utility
convened-by: chairman
topic: "Editorial Utility: comparison-led home, compact lower page and shared navigation"
convened: 2026-12-31
participants: head-of-research, fact-checker, section-editor, seo-strategist, standards-editor, growth-analytics-lead, head-of-ux, technical-lead, managing-editor, chairman
deliverable-shape: brief-plus-proof
status: open
chairman-status: pending
---

# Compact Editorial Utility — T3 review brief

## Why convened
Owner requested a branch preview of the cross-site redesign, specifically a smaller footer and a clearer middle and lower homepage. The public release is a separate decision.

## Scope
Compare the branch against 0db255b456432336308de5f1c17cce18c52ca926. Verify the starter pairs and display-only income labels, navigation, news and guides, directory, card journeys, calculators and tracker. Inspect both themes, keyboard, small screens and real deployment evidence.

## Out of scope
No changes to tracking, terms, selection logic, sources, accounts, monitoring, articles or production. No claims of measured engagement uplift.

## Agent assignments
- Research, Fact-Checker and Section: confirm provenance, examples and conditions across the affected desks.
- Standards, SEO and Growth: reader language, discovery, destinations and measurement parity.
- UX and Technical: mobile layout and interactions, progressive enhancement, build and delivery evidence.

## Synthesis owner
Managing Editor reconciles findings for the independent Chairman gate. Record verdicts against the exact preview revision in the PR.

## Decision questions
Scope locked by owner: Cloudflare preview only; keep tracking unchanged. Does the hosted version pass on iPhone Safari? Does the owner want to release this exact design after review and protected checks? Neither is assumed.

## 2026-12-31 — release review (supersedes the preview-only remit)
Mostafa passed the physical iPhone Safari check on c0f60d61 (comparison, Back, swipe, directory and orientation). He subsequently requested the income recheck, first-tap repair and a merge only after actual Council approval and successful tests. No measurement changes. The earlier design-only decision is not approval to release. The PR body records the decisions for the release head.

### Source evidence and limits
- Of 38 independent income floors, three carry 18 December field pins. Of the other 35, 34 matched official bank terms. Withhold Mashreq Solitaire: the original page could not be read and a different applicant category is not interchangeable.
- src/data/card-income-checks.json joins each original income pin to the recheck. For HTML, offsets are zero-based UTF-8 bytes; lines are one-based. ADIB uses rendered text. DIB and Journey use hashed official page excerpts, dated conservatively by retrieval age. PDF checks compare source bytes and replay product columns. For Liv Platinum both the January product document and the changed February general document agree on Platinum, not World.
- The date gate applies on static rebuild. After 30 Dubai days, recheck or suppress. No broad card verification dates, salary qualification, typed terms, or scoring changes. A matchup stamp uses the earlier card date. Compare starts with named examples, not a ranking.
- Reproduce: run tests/cards/compare-published-income.test.ts, tests/scrape/liv-tamayaz-platinum.test.ts and tests/reader-followup/tracker-first-tap.test.ts. On a cold Tracker open, delay the island script, activate a band and follow the calculator before and after it loads. Check switching, clearing, restoring and keyboard use. Only the public band is forwarded before hydration.
