# 9 December 2026 — #526 link repair and separately accepted Emaar correction

Scope: recheck all 15 HTTP-error audit rows from [#526](https://github.com/dubaipoints1/Property/issues/526) and the retained 985-URL [#668 audit](https://github.com/dubaipoints1/Property/pull/668), repair independently confirmed nonfunctional destinations in six existing articles. Keep publication dates, routes, numbers, protected card data, layouts and analytics unchanged. Not a site-wide rerun.

## Seven nonfunctional links (14 outgoing occurrences)

| Original evidence URL (not an active link) | Disposition |
|---|---|
| `https://www.fairmont.com/en/hotels/dubai/fairmont-dubai/offers/Fairmont-Dubai-Black-Friday.html` | Remove the retired campaign URL and keep the original terms in archived reporting. |
| `https://www.frankfurt-airport.com/en/transport-and-parking/to-from-the-airport/travel-by-train.html` | Replace inline and source URLs with RMV’s Frankfurt Airport rail station directory. |
| `https://www.legoland.com/dubai/legoland-hotel/hotel-offers/uae-national-day-hotel-offer/` | Remove the retired campaign URL and keep the original terms in archived reporting. |
| `https://www.motn.ae/ar/homepagealain26` | Retain historical venue hours; use the already-listed organiser schedule/FAQ rather than retired tickets. |
| `https://www.motn.ae/homepagealdhafra26` | Retain historical venue hours; use the already-listed organiser schedule/FAQ rather than retired tickets. |
| `https://www.skywardsmilesmall.com/earn/en/BlackFriday2026.html?countryID%5B%5D=215` | Remove the retired campaign URL and keep the original terms in archived reporting. |
| `https://www.wbworldabudhabi.com/en/tickets/1-day-any-2-parks` | Remove the soft-failing same-day ticket link; make sales status unverified and retain the separate dated 2 Park terms. |

Frankfurt: [Rhein-Main-Verkehrsverbund Frankfurt Airport station directory](https://www.rmv.de/c/de/fahrplan/linien-netze/bahnhoefe-haltestellen/stationsbeschreibungen/frankfurt-flughafen), exact independent HTTP 200 and readable, identifies separate Fernbahnhof and Regionalbahnhof. Both past MOTN editions/hours appear on the [organiser’s FAQ and schedule](https://www.motn.ae/about26), lines 51–66; the Corniche event remains separate.

Six prior 404s are nonfunctional in the current checks. Warner Bros. World’s seventh URL returned a 200 error body in one direct check, and no usable sale page could be verified; a sibling campaign with expired terms is not a replacement. The official dated 2 Park terms still support the two-visit alternative; no new ticket inventory checked. Other expired campaign terms remain deliberately historical and are not replaced with live offers.

The two exact Singapore Airlines URLs initially returned maintenance HTML on multiple transports, but a later, independent ordinary reader-style unauthenticated GET read both official bodies successfully. The [fee table](https://www.singaporeair.com/en_UK/sg/ppsclub-krisflyer/forms-and-fees/service-fees/) and [programme notice](https://www.singaporeair.com/en_UK/sg/ppsclub-krisflyer/programme-updates-2027/) still confirm the published fee timing, amount and waivers. Retain both; do not infer the policy has changed or guarantee transport reliability.

## Six original HTTP 403 rows

Priority Pass conditions and Ticketmaster MOTN series returned readable HTTP 200 on current unauthenticated GET. Four other original access uncertainties remain: Ticketmaster product event (401), both Radisson URLs and Global Village tribute (403 access restriction). No content alteration or deletion based on access restriction alone. The 16 prior Emirates audit timeouts are not classified as broken and this work does not clear the whole ticket.

## Separately accepted Emirates NBD exact sentence

Mostafa approved this exact correction in-session on 9 December: “Supplementary cards are excluded, and the terms rule out combining this promotion with another offer on Emirates NBD U By Emaar credit cards.” [Bank campaign PDF](https://cdn.emiratesnbd.com/enbd/files/pdf/ube-emaar-gift-card-digital-journey-tc.pdf), English p.2 lines 88–95 and Arabic equivalent. Authorised change is one sentence, not new eligibility, fees, dates or re-dating.

## Expiry recheck, no homepage design change

Dawahi dates (10–29 December), venue and 4–10pm festival hours reconfirmed by [Sharjah Government](https://sgmb.ae/en/government-agenda-events) and the [organising committee’s WAM announcement](https://www.wam.ae/en/article/c3c1pwp-dawahi-festival-returns-sharjah-with-family). [GITEX](https://www.gitex.com/plan-your-visit-test) lists Expo through 11 December at 5pm Dubai; Emirates NBD lists applications through 11 December without an exact closing hour. The existing static build hides both cards on the first rebuild from 04:00 Dubai on 11 December (date marker 00:00 UTC), not automatically as the clock passes the marker. The marker is not the issuer/organiser deadline. No new scheduling, dynamic tile or change to homepage markup.
