// The one measured over-budget editorial comparison. No matchup copy,
// assets, calculations, client code or CSS declarations are changed.
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { inlineExactRouteStyles, STYLE_IDENTITY_TOKEN } from "./programme-style-delivery.mjs";
import { transformManualCardStyles } from "./home-style-delivery.mjs";

export const CARD_MATCHUP_STYLE_ROUTE = "/cards/compare/emirates-nbd-noon-one-vs-mashreq-cashback/";

export function inlineCardMatchupStyle(distDir) {
  const tag = new RegExp(STYLE_IDENTITY_TOKEN.source + "|<a\\b[^>]*>|<table\\b[^>]*>", "gi");
  return inlineExactRouteStyles(distDir, {
    routes: [CARD_MATCHUP_STYLE_ROUTE],
    label: "Card matchup",
    transform: transformManualCardStyles,
    isExpectedBody(body) {
      const tokens = [...body.matchAll(tag)].map(m => m[0]);
      return tokens.filter(t => /^<article\b/.test(t) && /\sclass="dp-article dp-matchup-reader"/.test(t)).length === 1
        && tokens.filter(t => /^<table\b/.test(t) && /\sclass="dp-card-comparison"/.test(t)).length === 1
        && ["/cards/emirates-nbd-noon-one/", "/cards/mashreq-cashback/"].every(href => tokens.some(t =>
          t.startsWith("<a ") && t.includes(` href="${href}"`)));
    },
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  inlineCardMatchupStyle(process.argv[2] ?? path.join(root, "dist"))
    .then(([item]) => console.log(`[card-matchup-style-delivery] ${item.route} ${item.inlinedCount} exact styles`))
    .catch(error => { console.error("[card-matchup-style-delivery]", error.message); process.exitCode = 1; });
}
