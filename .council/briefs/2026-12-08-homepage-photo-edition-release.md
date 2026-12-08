---
slug: homepage-photo-edition-release
vertical: cross-section
assigned-editor: managing-editor
tier: T3
research-status: pending-council-review
seo-status: pending-exact-head
draft-status: production-candidate
factcheck-status: pending-council-review
tech-status: pending-hosted
chairman-status: approved
target-publish: 2026-12-08
---

# Release: The Photo Edition homepage

## Authority and boundary

Mostafa instructed us to merge the homepage and the news, selected The Photo
Edition, and confirmed both physical iPhone Safari checks on the exact
[private Photo Edition](https://c20100b1.dubaipoints.pages.dev/preview/dev/home-reset/front-page/).
The Chairman's direction approves that appearance and the conditional
release. It does not approve the other directions or certify an untested
production revision. Preview #671 is evidence, not a merge candidate; this
T3 release promotes only the selected design onto the root route.

## Scope

- A static, photograph-led News & Guides front page, followed by Quick tools,
  the existing three unranked credit card picks and airline/hotel programmes.
  Existing editorial photographs have visible file-photo disclosure and
  credits where relevant. Only the above-fold lead is eager.
- Preserve same-origin canonical metadata, structured graph, header/footer,
  the News, Guides and tool destinations, and the existing
  `#latest`, `#tools`, `#home-guides` and `#home-card-picks` fragments.
- Apply the preview's existing Runway palette while retaining compact root CSS,
  the normal root font subset and a single fingerprinted stylesheet. Keep the
  accepted manual carousel with native swipe and browse controls. No video,
  autoplay, placeholder card art inserted, preview comparisons or preview routes.
- Leave tracking, data, site-wide workflows and all other routes unchanged.
  The editorial release is a separate PR.

## Editorial freshness

The first edition keeps the approved Dubai Metro file photo and original
GITEX headline as its cover only while the article passes publication,
feature age and `staleAfter` checks at build time. Fresh stories with
manifest-backed photographs then compete by publication order; if none
qualifies, a clearly labelled programme guide provides the cover instead.
The news list is date-ordered and excludes duplicate displayed stories.
Time-limited items on this static homepage do not expire by browser clock:
use the next normal publication/rebuild and confirm the GITEX and invited
U By Emaar items are no longer featured when their 11 December build-time
expiry passes. No schedule or publication automation is authorised here.

## Release gates

| Role | Status at brief creation | Scope |
|---|---|---|
| Head of Research | Pending | Existing imagery and live editorial destinations |
| SEO Strategist | Pending | Root metadata, indexability, internal links |
| Fact-Checker | Pending | Story dates, credits, exclusions and copy |
| Standards Editor | Pending | Labels, programme copy and file-photo disclosure |
| Head of UX | Pending | Exact-head parity, appearance and accessibility |
| Technical Lead | Pending | Exact-head CI/build, hosted mobile 95+ and under 200 KiB, device/test evidence |
| Growth-Analytics Lead | Pending | Unchanged tracking configuration and script timing |
| Relevant Section Editor | Pending | Approved homepage and editorial sequence |
| Managing Editor | Pending | Separate release, currency check and evidence coordination |
| Chairman | Approved | Exact direction selected and preview confirmed; conditional merge only |

Promotion requires actual specialist findings and current exact-head hosted
checks. CI status is not sign-off. Verify production and the live root after
a normal merge. This brief does not claim a merge or deployment.
