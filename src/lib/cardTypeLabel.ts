// Display only. A short excerpt from the product name, never a tier
// inferred from pricing, issuer, eligibility or network.
export function cardTypeLabel(name: string): string {
  return name.match(/\b(?:World Elite|Platinum Elite|Cashback Plus|Super Saver|Flex Elite|Smiles|Barça|Ameera|Saqer|Emarati|Solitaire|RTA|Skywards|Blue|Signature|Platinum|Titanium|World|Gold|Infinite|Classic)\b/u)?.[0]
    ?? name.match(/\bCashback\b/u)?.[0]
    ?? "Card";
}
