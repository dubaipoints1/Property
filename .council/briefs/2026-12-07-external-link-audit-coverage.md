# External-link audit: prevent a timeout from discarding the report

T3 workflow repair, 7 December 2026. Council and hosted verification remain separate from implementation.

## Failure evidence

[7 December audit](https://github.com/dubaipoints1/Property/actions/runs/47816068175): build and fragment checks succeeded. The external check progressed to 943 of 950 URLs before the 30-minute job cancelled it. The upload succeeded but contained only one file; no external Markdown/JSON or desk report was produced. This was not evidence that all 950 URLs were healthy or broken.

The old worker pool held global slots while waiting behind a per-host queue or retry delay. Its HEAD/GET and retry limits applied to individual operations, with no audit deadline before the job's own timeout.

## Repair and limits

- Dispatch ready hosts without occupying global slots for a blocked host or a deferred retry. Keep existing global and per-host concurrency and the per-host start delay. Allow a slow HEAD five seconds before the existing full GET fallback window.
- End network collection before the external step limit and write Markdown and JSON. Keep completed HTTP errors and reachability failures. List interrupted/unstarted URLs separately, with earlier completed observations where present. No partial or missing report may be called clean.
- Preserve the cron, redirect and bot-wall handling, source inputs and cron-only desk notification for completed broken findings. Manual validation does not create or update an issue. No provider, analytics, article, card-data or homepage changes.

## Release evidence still required

Run both exact hosted code validators and the manual `link-audit` workflow on the review branch after push. Confirm the artifact contains paired Markdown and JSON, reconcile selected/checked/incomplete totals and source-specific outcomes, and distinguish any remaining transport refusal from a confirmed HTTP error. The manual audit uses ordinary public HTTP without paid providers or issue writes. Do not close #526 merely because the workflow repair passes; the issue's reader links require separate evidence.

## First hosted receipt and bounded adjustment — 7 December 2026

[Manual run 47898189711](https://github.com/dubaipoints1/Property/actions/runs/47898189711), exact commit `f296aeae2ec67c48846e5562bb178fe32b42016a`, used an 18-minute network budget and a 20-minute external step. It retained [artifact 16097370015](https://github.com/dubaipoints1/Property/actions/runs/47898189711/artifacts/16097370015) with all three files and correctly failed the health gate rather than reporting clean coverage. The desk-issue step was skipped. Results: 965 attempted, 949 completed, 16 incomplete. The 907 non-Emirates links all completed their probe policy; that does not mean all were reachable.

All 16 unfinished rows were on `www.emirates.com`. All 58 of that host's URLs had an observed first GET timeout; 42 completed the retry with a timeout, 14 awaited retry and two retries were interrupted. No HTTP response or reachability claim is supported for those 58. Completed Emirates rows occupied the entire tail: the last 20 finished in 200.011 seconds under the two-slot host limit, projecting another ~160 seconds for the 16 unfinished rows if that same rate held.

The revised CLI and hosted network budget is **22 minutes** (`1320000` ms), external step ceiling **24 minutes**, overall job ceiling **30 minutes**, with the original schedule and host limits unchanged. The extra headroom covers that observed tail without changing retry, reachability classification or partial-report behaviour; this is a testable adjustment, not proof of full coverage. Fresh hosted evidence on the revised exact tree remains pending.
