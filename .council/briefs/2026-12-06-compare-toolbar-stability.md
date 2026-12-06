---
slug: 2026-12-06-compare-toolbar-stability
assigned-editor: managing-editor
tier: T2
chairman-status: pending
status: review-candidate
---

# Compare toolbar stability

Mostafa approved preparing a Compare-only fix after a read-only mobile trace. In cold mobile Chromium, the previous toolbar appeared after first paint and moved the table. This is a visible shift, not the historic request/response timing or the deferred analytics payload.

- Render the existing all-facts explanation from the first paint. Reserve the native button's actual size while it is hidden and disabled; reveal it only after the existing differences controller is working. A sizing row also accommodates the initial single-card status without moving the grid. The existing no-JavaScript notice and static comparison remain when scripting is off.
- No custom controls, new dependencies, copied code, analytics changes, card-value changes, ranking changes, routes or changes to the Finder/Compare journey. The chooser, known-identical rule, unknown terms and existing compare links stay unchanged.
- Local gates: static build, general tests and the existing reader-flow audit, now with deterministic slow Compare module tests at 320 and 390 px, verifying the grid before and after initialisation plus native keyboard operation and no-JavaScript fallback. Record actual outcomes in the PR. Test an exact hosted preview before any release.

This is a T2 layout candidate. See the final PR for Standards, Head of UX, Section editor and Chairman status; no automatic merge. Analytics settings and production are out of scope for this candidate.
