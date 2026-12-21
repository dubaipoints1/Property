---
slug: adcb-qualification
convened-by: managing-editor
convened: 2026-12-22
topic: Show ADCB credit-limit routes separately from salary matches
participants: cardfollow, council_copy, council_tech, chairman21
deliverable-shape: full-implementation
chairman-status: approved
status: open
---

# Show ADCB credit-limit routes separately from salary matches

Mostafa requested remaining fixes following #702. Base 463bd14. No automatic release.

Show ten existing ADCB profiles with a separate credit-limit option when salary filtering is used, behind “Cards with a credit-limit route”. Link to the exact existing eligibility note on each review and its official product page. Do not treat another card’s limit as proof of approval. Exclude the separately restricted Betaqti product. No changes to classified eligibility, protected fields, ranking, Compare or tracking.

## Findings and decisions

Research compared the ten matching ADCB lines in src/lib/adcbQualification.ts with the issuer products; tests replay the salary and credit-limit text with the existing parsers. Source notes are not eligibility decisions. No new figures or verification-date changes. Limited to the pinned variants; no Betaqti or invitation-only cards. The label was changed before approval to avoid an unexplained abbreviation. The final build passed 43,093 internal links and 2,030 fragment checks; local mobile emulation checked all ten targets at 320, 390 and 844 px.

Ten official product-page lines rechecked using exact pins, with deterministic parser replay in tests. Focusable review destinations, scoped alternatives and filters checked independently. 39 targeted tests and Astro check passed. Hosted verification required before release.

## T3 review, 22 December 2026 Dubai

- council_copy: section, research, fact-check, standards and managing editor checks passed on corrected scope.
- council_tech: technical, UX, SEO and growth/analytics checks passed on corrected scope.
- chairman21: approved the final ADCB eligibility disclosure change after independent review, subject to hosted checks and separate release authorisation. No production or provider changes authorised by this record.
