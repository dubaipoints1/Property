# Monitor health — 2026-12-16T00:32:53.776Z

Collection reference time: 2026-12-16T00:32:53.776Z. Poll attempt time remains 2026-12-16T00:32:53.776Z.

Health warning, not a new collection or verified card update. Reading existing check results is free.
No monitor was created, executed, activated or reconfigured by this poll.

## Failures and limits

- **product-pages** · `01a278f3-cc1c-750d-af6c-d7b411ae5bd5` · collection_failed — The latest due collection has status skipped_no_credits or incomplete page coverage
- **product-pages** · `01a278f3-cc1c-750d-af6c-d7b411ae5bd5` · latest_check_unhealthy — Latest observed check has status skipped_no_credits; polling it did not collect pages.
- **product-pages** · `01a278f3-cc1c-750d-af6c-d7b411ae5bd5` · check_failed — Check status skipped_no_credits: Monitor check skipped: insufficient credits.
- **press-rooms** · `(poll)` · unwatched — 2 expected URL(s) are absent from the live definition.
- **press-rooms** · `01a274de-787b-75d8-9512-efa21e0fa4c9` · collection_failed — The latest due collection has status skipped_no_credits or incomplete page coverage
- **press-rooms** · `01a274de-787b-75d8-9512-efa21e0fa4c9` · latest_check_unhealthy — Latest observed check has status skipped_no_credits; polling it did not collect pages.
- **offers** · `01a274a5-9665-7637-abf1-83c7b4cd1626` · collection_failed — The latest due collection has status skipped_no_credits or incomplete page coverage
- **offers** · `01a274a5-9665-7637-abf1-83c7b4cd1626` · latest_check_unhealthy — Latest observed check has status skipped_no_credits; polling it did not collect pages.

## Latest observations

- **fee-docs**: latest observed completed (2026-12-01 12:00:00+00); latest known successful collection 2026-12-01 12:00:00+00 (12 pages).
  Collection state: current-complete; latest due slot 2026-12-01T12:00:00.000Z; next scheduled run 2027-01-01 12:00:00+00. No new grace period or field-verification promise is implied.
- **product-pages**: latest observed skipped_no_credits (2026-12-15 09:00:00+00); latest known successful collection 2026-12-01 09:00:00+00 (57 pages).
  Collection state: failed; latest due slot 2026-12-15T09:00:00.000Z; next scheduled run 2027-01-01 09:00:00+00. No new grace period or field-verification promise is implied.
- **salary-transfer**: latest observed completed (2026-12-08 11:00:00+00); latest known successful collection 2026-12-08 11:00:00+00 (21 pages).
  Collection state: current-complete; latest due slot 2026-12-08T11:00:00.000Z; next scheduled run 2026-12-22 11:00:00+00. No new grace period or field-verification promise is implied.
- **press-rooms**: latest observed skipped_no_credits (2026-12-14 14:00:00+00); latest known successful collection 2026-12-09 14:00:00+00 (8 pages).
  Collection state: failed; latest due slot 2026-12-14T14:00:00.000Z; next scheduled run 2026-12-16 14:00:00+00. No new grace period or field-verification promise is implied.
- **offers**: latest observed skipped_no_credits (2026-12-14 13:00:00+00); latest known successful collection 2026-12-10 13:00:00+00 (12 pages).
  Collection state: failed; latest due slot 2026-12-14T13:00:00.000Z; next scheduled run 2026-12-17 13:00:00+00. No new grace period or field-verification promise is implied.
- **programme-offers**: latest observed completed (2026-12-09 10:00:00+00); latest known successful collection 2026-12-09 10:00:00+00 (6 pages).
  Collection state: current-complete; latest due slot 2026-12-09T10:00:00.000Z; next scheduled run 2026-12-16 10:00:00+00. No new grace period or field-verification promise is implied.
- **press-rooms-weekly**: latest observed completed (2026-12-10 10:00:00+00); latest known successful collection 2026-12-10 10:00:00+00 (2 pages).
  Collection state: current-complete; latest due slot 2026-12-10T10:00:00.000Z; next scheduled run 2026-12-17 10:00:00+00. No new grace period or field-verification promise is implied.

## Press rooms: manual discovery only

Open the official indexes and compare dated releases with the last complete check. A blocked or empty index is a gap, not a quiet day.
Do not mark recovery on a credit skip, a manual read or a replacement target’s first baseline. Verify the next overlapping collection.

- <https://www.emirates.com/media-centre/>
- <https://www.etihad.com/en-ae/news>
- <https://www.qatarairways.com/press-releases/en-ww>
- <https://news.marriott.com/>
- <https://press.accor.com/>
- <https://www.emiratesnbd.com/en/media-center>
- <https://www.adcb.com/en/about-us/media-centre/>
- <https://www.bankfab.com/en-ae/about-fab/group/in-the-media>

Historical success is not current freshness. Status history uses verified offset pagination (100 per request, 1000 per query); detail uses verified skip pagination (1000 changed pages per check). Missing pages, repeated identities or safety-cap exhaustion are explicit recovery gaps. Provider next URLs are never fetched.

Owner: technical-lead; source/credit recovery requires explicit review. A credit warning is a historical check result, not the current account balance.
