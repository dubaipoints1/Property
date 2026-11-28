export type CardIssuerReferenceFields = {
  publicIssuerReferences?: {
    mode: "text-only";
    documents: readonly { title: string; detail: string }[];
  };
  sources?: string[];
  applyUrl?: string;
  kfsUrl?: string;
  _fieldEvidence?: unknown;
  _scraped_freetext?: unknown;
};

/** Link restrictions apply to public copies, not the canonical source record. */
export function publicCardIssuerSourceFields<T extends CardIssuerReferenceFields>(card: T): T {
  if (card.publicIssuerReferences?.mode !== "text-only") return card;
  const out = { ...card, sources: [] };
  delete out.applyUrl;
  delete out.kfsUrl;
  delete out._fieldEvidence;
  delete out._scraped_freetext;
  return out;
}

export function publicCardIssuerTermUrl(card: CardIssuerReferenceFields): string | undefined {
  if (card.publicIssuerReferences?.mode === "text-only") return undefined;
  return card.kfsUrl ?? card.sources?.[0];
}

const verifiedAdcbProductAliases = new Set([
  "https://www.adcb.com/en/personal/cards/credit-cards/adcb-lulu-titanium-gold-credit-card",
  "https://www.adcb.com/en/personal/cards/credit-cards/touchpoint-ic",
  "https://www.adcb.com/en/personal/cards/credit-cards/touchpoint-platinum-cc",
]);

/** Update the reader's destination, not the URL of the original capture. */
export function currentVerifiedAdcbProductLink(sourceUrl: string): string {
  const candidate = sourceUrl.replace(/\.aspx$/, "");
  return verifiedAdcbProductAliases.has(candidate) ? candidate : sourceUrl;
}

export function publicCardArtworkCreditUrl(art: { page: string | null; url: string }): string {
  // The current product page can show a different image. For these verified
  // legacy page aliases, credit the exact issuer image already in the record.
  if (art.page && currentVerifiedAdcbProductLink(art.page) !== art.page) return art.url;
  return art.page ?? art.url;
}
