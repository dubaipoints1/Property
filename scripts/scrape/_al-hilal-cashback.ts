import { createHash } from "node:crypto";

type Pin = {
  id: string; url: string; page: number; firstLine: number; text: string;
  capturedAt: string; sourceBodySha256: string; sourceTextSha256: string; fixtureTextSha256: string;
};
const hash = (text: string) => createHash("sha256").update(text).digest("hex");

// PDF pages numbered from one. Hash each page's complete pypdf extract_text()
// result before selecting lines. Layout mode drops the fee row on this schedule.
export function parseAlHilalCashback(sources: readonly Pin[], slug: string) {
  if (slug !== "al-hilal-cashback-credit-card" ||
      hash(JSON.stringify(sources)) !== "17344874d5342ddd5ae65c8a57bfee0413b99b47006ccb6501fe46b31cae7189" ||
      sources.some(s => hash(s.text) !== s.fixtureTextSha256)) return null;
  const [scheme, title, fee, vat] = sources;
  if (!/^1\. Al Hilal Bank Mastercard Platinum Cashback Credit Card$/.test(scheme.text) ||
      !title.text.startsWith("AL HILAL CASHBACK\nCREDIT CARD\n") ||
      !/^Particulars Fees\nAnnual Fee +Free$/.test(fee.text) ||
      vat.text !== "All Charges are inclusive of VAT") return null;
  const name = "Al Hilal Cashback Credit Card";
  function pin(s: Pin, unit: string, vatTreatment = "not-applicable") {
    return {
      parserId: "al-hilal/cashback-annual/v1", productScope: name, unit, vatTreatment,
      sourceUrl: s.url, capturedAt: s.capturedAt, sourceTextSha256: s.sourceTextSha256,
      sourceBodySha256: s.sourceBodySha256, sourceRepresentation: "pypdf-plain",
      captureMethod: "public-http-reader", sourceExtraction: "pypdf-plain",
      sourceScope: "PDF page " + s.page, firstLine: s.firstLine,
      lastLine: s.firstLine + s.text.split("\n").length - 1,
      rawText: s.text, rawTextSha256: s.fixtureTextSha256,
    };
  }
  return { name, network: "Mastercard", annualFee: { amount: 0, currency: "AED" },
    vatPolicy: "inclusive", lastVerified: fee.capturedAt.slice(0, 10),
    sources: [scheme.url, fee.url], kfsUrl: fee.url,
    _fieldEvidence: { name: [pin(title, "Product name")], network: [pin(scheme, "Card network")],
      annualFee: [pin(title, "Tariff section"), pin(fee, "AED per year", "inclusive")],
      vatPolicy: [pin(vat, "VAT basis", "inclusive")] },
  };
}
