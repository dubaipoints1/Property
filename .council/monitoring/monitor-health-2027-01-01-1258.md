# Monitor health — 2027-01-01T12:58:14.955Z

Collection reference time: 2027-01-01T12:58:14.955Z. Poll attempt time remains 2027-01-01T12:58:14.955Z.

Health warning, not a new collection or verified card update. Reading existing check results is free.
No monitor was created, executed, activated or reconfigured by this poll.

## Failures and limits

- **product-pages** · `01a2d07f-8afc-7778-b44c-0f824f56563f` · collection_failed — The latest due collection has status partial or incomplete page coverage
- **product-pages** · `01a2d07f-8afc-7778-b44c-0f824f56563f` · latest_collection_incomplete — Latest observed collection is partial or contains failed pages; historical success is not current freshness.
- **product-pages** · `01a2d07f-8afc-7778-b44c-0f824f56563f` · errored — 7 page(s) failed to scrape in this check, so any change on them is invisible to this run AND to the next one — the next check diffs against this check's scrape. Re-read those pages by hand.
- **press-rooms** · `01a2c743-b3ff-74b9-afe4-bb0417caffac` · press_coverage — 7/8 usable page receipts. missing-title: https://www.qatarairways.com/press-releases/en-WW/.
- **press-rooms** · `01a2c743-b3ff-74b9-afe4-bb0417caffac` · collection_incomplete_press — Not every expected press URL returned usable evidence of a comparison.
- **press-rooms** · `(poll)` · no_successful_collection — No completed, error-free collection meeting the current target count is visible in the inspected history or acknowledged state.

## Latest observations

- **fee-docs**: latest observed completed (2027-01-01 12:00:00+00); latest known successful collection 2027-01-01 12:00:00+00 (12 pages).
  Collection state: current-complete; latest due slot 2027-01-01T12:00:00.000Z; next scheduled run 2027-02-01 12:00:00+00. No new grace period or field-verification promise is implied.
- **product-pages**: latest observed partial (2027-01-01 09:00:00+00); latest known successful collection 2026-12-24 10:22:53.54283+00 (57 pages).
  Collection state: failed; latest due slot 2027-01-01T09:00:00.000Z; next scheduled run 2027-01-15 09:00:00+00. No new grace period or field-verification promise is implied.
- **salary-transfer**: latest observed completed (2026-12-22 11:00:00+00); latest known successful collection 2026-12-22 11:00:00+00 (21 pages).
  Collection state: current-complete; latest due slot 2026-12-22T11:00:00.000Z; next scheduled run 2027-01-08 11:00:00+00. No new grace period or field-verification promise is implied.
- **press-rooms**: latest observed completed (2026-12-30 14:00:00+00); latest known successful collection unavailable.
  Collection state: incomplete-press; latest due slot 2026-12-30T14:00:00.000Z; next scheduled run 2027-01-01 14:00:00+00. No new grace period or field-verification promise is implied.
- **offers**: latest observed completed (2026-12-31 13:00:00+00); latest known successful collection 2026-12-31 13:00:00+00 (12 pages).
  Collection state: current-complete; latest due slot 2026-12-31T13:00:00.000Z; next scheduled run 2027-01-04 13:00:00+00. No new grace period or field-verification promise is implied.
- **programme-offers**: latest observed completed (2026-12-30 10:00:00+00); latest known successful collection 2026-12-30 10:00:00+00 (6 pages).
  Collection state: current-complete; latest due slot 2026-12-30T10:00:00.000Z; next scheduled run 2027-01-06 10:00:00+00. No new grace period or field-verification promise is implied.
- **press-rooms-weekly**: latest observed completed (2026-12-31 10:00:00+00); latest known successful collection 2026-12-31 10:00:00+00 (2 pages).
  Collection state: current-complete; latest due slot 2026-12-31T10:00:00.000Z; next scheduled run 2027-01-07 10:00:00+00. No new grace period or field-verification promise is implied.

## Press rooms: manual discovery only

Open the official indexes and compare dated releases with the last complete check. A blocked or empty index is a gap, not a quiet day.
Do not mark recovery on a credit skip, a manual read or a replacement target’s first baseline. Verify the next overlapping collection.

- <https://www.emirates.com/media-centre/>
- <https://www.etihad.com/en-ae/news>
- <https://www.qatarairways.com/press-releases/en-WW/>
- <https://news.marriott.com/>
- <https://press.accor.com/>
- <https://www.emiratesnbd.com/en/media-center>
- <https://www.adcb.com/en/about-us/media-centre/>
- <https://www.bankfab.com/en-ae/about-fab/group/in-the-media>

Historical success is not current freshness. Status history uses verified offset pagination (100 per request, 1000 per query); detail uses verified skip pagination (1000 changed pages per check). Missing pages, repeated identities or safety-cap exhaustion are explicit recovery gaps. Provider next URLs are never fetched.

Owner: technical-lead; source/credit recovery requires explicit review. A credit warning is a historical check result, not the current account balance.
