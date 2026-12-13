# Responsive News and homepage reporting — 2026-12-13

**Status: separate local T3 preview, not approved for release.** Scope: homepage reporting and the four News indexes. Do not change the masthead, tools, card carousel, tracking, articles or publication workflow.

## Problem and design decision

The supplied iPhone views showed duplicate search controls, an introduction before the headlines, and an old photo-led homepage story above newer reports. A fixed grid reserved a slot after its offer fell out of the eligible set. Replace that slot with a dated, full-row guide and recent headlines. Prefer publication order over availability of a photograph; give topic navigation immediate prominence. Editorial patterns compared: [The Points Guy](https://thepointsguy.com/news) for topic links and [One Mile at a Time](https://onemileatatime.com/news/) for chronology. No third-party code or artwork imported.

## Editorial and media checks

- Use build-time dates, never refresh a publication date on render. Retain seven-day promotion window, no future items, no promoting stories past their review date. A due recheck is not proof of expiry. Keep original dates and existing review labels in the browsable archive.
- News and guides are separate streams. A text-only story does not need a fake cover. Show a separately dated, illustrated guide where available. On quiet weeks a labelled programme may cover the homepage; never repeat it in the programme shelf.
- File photos only where specifically mapped in `src/lib/editionPhotos.ts`. Etihad 787: Jeffry Surianto, Pexels 12355308, existing `news-etihad-miles-rate-holds-2-94-fils-second-sale`. Emirates A380: existing `news-skywards-miles-expiry-birthday-month-rule-ends-2027`. Not flight, meal or redemption evidence. No new asset, rights claim or article image. Keep visible, separately actionable credits.
- Preserve composed collection schema, desk RSS links, native archive and real topic routes. No new scripts, analytics changes, auto-publication or timer. Story and guide changes appear on the next site build, not by an RSS client in the browser.

## Gates

Check home, News, Banking, Airlines and Hotels at mobile widths, landscape, desktop and dark mode. Exercise keyboard and no-script archive navigation, back navigation, tap destinations, image decode, responsive asset sizes and no duplicate story destinations. Recheck eligibility on the exact release build. Full specialist review, Chairman acceptance on the exact iPhone preview, hosted budgets and verified CI remain required; no sign-off is claimed here.
