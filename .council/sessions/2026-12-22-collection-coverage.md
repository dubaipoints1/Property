---
slug: collection-coverage
convened-by: managing-editor
convened: 2026-12-22
topic: Flag short monitor runs and distinguish baselines from comparisons
participants: monitorfollow, council_copy, council_tech, chairman21
deliverable-shape: full-implementation
chairman-status: approved
status: open
---

# Flag short monitor runs and distinguish baselines from comparisons

Mostafa requested remaining fixes following #702. Base 463bd14. No automatic release.

Refs #532. Keep the last full receipt if the monitor definition is missing, empty or the result falls short. Distinguish all-new pages from compared pages. Reuse the existing six programme and two weekly press targets in health checks without adding any provider requests or changing schedules. No changes to scraping permissions, card data or analytics. Counts alone do not prove URL identity or page-by-page comparison. Keep #532 open pending real recovery.

## Findings and decisions

A failed definition read must not let a shorter check replace a good receipt. Tests include missing, malformed and empty target definitions and a later credit skip. Production receipt evidence is separate. The 15 December product run was skipped and two press targets were absent. No changes to provider definitions or spend.

92 offline monitor, routing and delivery tests passed. Tested with local fixtures, not a live collection. The product credit skip and two missing daily press targets remain open.

## T3 review, 22 December 2026 Dubai

- council_copy: section, research, fact-check, standards and managing editor checks passed on corrected scope.
- council_tech: technical, UX, SEO and growth/analytics checks passed on corrected scope.
- chairman21: approved the final monitor reporting change after independent review, subject to hosted checks and separate release authorisation. No production or provider changes authorised by this record.
