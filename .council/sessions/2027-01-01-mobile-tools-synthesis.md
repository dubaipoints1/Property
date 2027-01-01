# Council session synthesis: phone-first Cards and tools

2027-01-01 · T3 · PR #729 · e6a5095d7181689ab11c392ddd4289d74b070eee vs d78ffab · preview only

## What each agent recommended

- UX and Standards: pass for preview. Scope the selected-state colour to the studio options; keep Explore legible. Use consistent 10:7 frames and centre the uncropped card art, including portrait products. Both the compiled visual and edge checks now pass. The Finder shortlist qualification is visible before opening the methodology.
- Research and Fact-Checker: preserve all 168 approved fee labels (including 64 qualifications and five pending amounts), 128 matching art entries and 40 text-only states. All 15 records older than the site threshold show “Recheck due”. This was a presentation check, not re-verification.
- Business, Travel, Lifestyle, Airline and Hotel sections: pass for preview. Scope, dates, reward ceilings, eligibility and source references retained. No change to articles or offers.
- Technical, Growth and SEO: existing review targets and Compare matches, navigation and structured data retained. Search is local. No changes to tracking, consent or settings. Route changes can still create ordinary page views.
- Managing Editor and independent Chairman review: pass for preview, not release. Hosted verification, physical Safari testing and the owner's release decision remain distinct.

## Trade-offs explicit

The mobile catalogue prioritises imagery, names, annual fee and Compare. The list view restores the detail; Explore keeps the full tools and coverage context. Frames have the same proportions while the actual bank artwork keeps its natural orientation. No invented cards or detached financial estimates. Desktop detail stays available.

Local evidence: 1,750 tests passed; Astro check 0 errors and warnings; production build, 45,695 internal links and 2,486 fragment links passed. WebKit and Chrome: 64 page/width scenarios across the seven surfaces, including responsive layouts and a separate no-JavaScript check. Physical iPhone status not inferred. Hosted evidence belongs in the PR.

## Decision questions for the user

1. On the final Cloudflare revision, do selection, Compare, Back, the first Salary tap and the homepage swipe controls work on iPhone Safari in both orientations?
2. Are the shorter layouts and aligned artwork accepted for release subject to hosted checks and final sign-off?

At preview handoff, Stage 7 was pending. See the subsequent release instruction below.

## Hosted proof · 2027-01-01

Cloudflare Pages linked [the Cards preview](https://4845e9fa.dubaipoints.pages.dev/cards/) to the exact revision above. Seven direct 200/noindex responses; 23 WebKit page/width interaction checks passed. Cards, Finder and Compare passed image-bounds checks at 320, 390 and 440 CSS px. The first supporting News photo loads when scrolled into view. These runs do not represent a physical iPhone test, a Lighthouse score or production approval.

## Release follow-up · 2027-01-01

Owner accepted the iPhone preview and directed merge of #729 subject to final review. Six hosted mobile pages scored 97–99, but Cards scored 79 (layout shift 0.375; 209,950 bytes). Do not ship that revision. The technical fix reserves the grid and controls before scripts arrive and separates selection from the unused route and reward dependencies. The no-script list and settled design remain; no change to copy, offers, assets or tracking. A separate question on accent colours is not part of this PR.

Repeat hosted checks on the corrected SHA. Record final release decisions and measurements in #729, not by pushing an untested documentation commit after sign-off.
