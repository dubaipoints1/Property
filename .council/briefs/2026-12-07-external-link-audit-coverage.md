# External-link audit: prevent a timeout from discarding the report

T3 workflow repair, 7 December 2026. Council and hosted verification remain separate from implementation.

## Failure evidence

[7 December audit](https://github.com/dubaipoints1/Property/actions/runs/47816068175): build and fragment checks succeeded. The external check progressed to 943 of 950 URLs before the 30-minute job cancelled it. The upload succeeded but contained only one file; no external Markdown/JSON or desk report was produced. This was not evidence that all 950 URLs were healthy or broken.

The old worker pool held global slots while waiting behind a per-host queue or retry delay. Its HEAD/GET and retry limits applied to individual operations, with no audit deadline before the job's own timeout.

## Repair and limits

- Dispatch ready hosts without occupying global slots for a blocked host or a deferred retry. Keep existing global and per-host concurrency and the per-host start delay. Allow a slow HEAD five seconds before the existing full GET fallback window.
- End network collection after 18 minutes and write Markdown and JSON before the job's 20-minute external step limit. Keep completed HTTP errors and reachability failures. List interrupted/unstarted URLs separately, with earlier completed observations where present. No partial or missing report may be called clean.
- Preserve the cron, redirect and bot-wall handling, source inputs and cron-only desk notification for completed broken findings. Manual validation does not create or update an issue. No provider, analytics, article, card-data or homepage changes.

## Release evidence still required

Run both exact hosted code validators and the manual `link-audit` workflow on the review branch after push. Confirm the artifact contains paired Markdown and JSON, reconcile selected/checked/incomplete totals and source-specific outcomes, and distinguish any remaining transport refusal from a confirmed HTTP error. The manual audit uses ordinary public HTTP without paid providers or issue writes. Do not close #526 merely because the workflow repair passes; the issue's reader links require separate evidence.
