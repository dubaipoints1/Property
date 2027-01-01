# 2027-01-01 — Bank and press checks

[Run 53141706099](https://github.com/dubaipoints1/Property/actions/runs/53141706099), health reference 12:58 UTC.

- Native product check `01a2d07f-8afc-7778-b44c-0f824f56563f`: partial. Seven failures reported. The saved health record lists the count, not the identities. Do not assign these to the independent 403s.
- Independent static products: 57 attempted, 29 changed fingerprints, 16 matching, 12 ongoing HTTP 403 responses (eleven ADCB, CBD One). A successful job means the observations were recorded, not that all sources were read. No retry, identity substitution or access workaround.
- Native press: 7/8 usable. [Qatar Airways](https://www.qatarairways.com/press-releases/en-WW/) returned no title in the saved comparison. A public web snapshot showed a newsroom and release links, but a separate direct request failed at transport. Neither is evidence of a healthy comparison. Independent Emirates NBD and FAB static press checks both matched.

Public web review on 2027-01-01 checked identity, not card terms: ten of the eleven configured ADCB product pages were identifiable, including [Shukran](https://www.adcb.com/en/personal/cards/credit-cards/shukran-credit-card) and [LuLu Titanium](https://www.adcb.com/en/personal/cards/credit-cards/adcb-lulu-titanium-gold-credit-card). The configured [TouchPoints .aspx URL](https://www.adcb.com/en/personal/cards/credit-cards/touchpoint-tg-cc.aspx) did not open; the [official extensionless product page](https://www.adcb.com/en/personal/cards/credit-cards/touchpoint-tg-cc) was readable. [CBD One](https://www.cbd.ae/personal/cards/credit-cards/cbd-one) appeared in an older search result only. Do not replace configured targets or reset baselines on this evidence.

For the next fresh partial product check, the poller requests all statuses in its existing paginated detail read. Failure identities are matched only against configured URLs, not inferred from bank signals; incomplete matching is labelled. Only changed rows continue to the existing hand-off. A static page read after a gap now distinguishes a first baseline from a comparison to an older read. No missed interval is backfilled.

Next owner: technical lead. Confirm receipt completeness against the next hosted check and manual sources. No new monitoring or provider execution, no coverage closure, and no product-data or tracking changes. Local fixture suite: 140 monitor tests passed.
