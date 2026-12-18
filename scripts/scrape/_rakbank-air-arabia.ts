import { createHash } from "node:crypto";
import { parseSourceNumber } from "./_lib.ts";

type Source = {
  id: string; url: string; firstLine: number; text: string; fixtureTextSha256: string;
  sourceBodySha256: string; sourceTextSha256: string; capturedAt: string;
  representation: "pdftotext-layout" | "http-decoded-response-body";
  sourceScope?: string; sourceStartByte?: number;
};
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const pinset = "c7efad5a1e288b6d7b1b35b089cbc1bbc553fdc1e2de132a7fbb731c669bae29";
// The KFS is bilingual. Read the English column; do not parse neighbouring Arabic numerals.
const english = (s: Source) => s.text.split("\n").map(l =>
  l.replace(/[\u202a-\u202e]/g, "").trim().split(/\s{3,}/)[0]).join(" ");
const amount = (match: RegExpMatchArray | null) => match ? parseSourceNumber(match[1]) : null;

export function parseAirArabia(sources: readonly Source[], slug: string) {
  if (slug !== "rakbank-air-arabia-platinum" || sha(JSON.stringify(sources)) !== pinset
    || sources.some(s => sha(s.text) !== s.fixtureTextSha256)) return null;
  const [product, campaign, link, price, tier, qualification, standard, vat, renewal, tariff, row, note] = sources;
  const origin = "https://www.rakbank.ae";
  if (!product.text.startsWith("<title>Air Arabia Platinum Credit Card With ")
    || !campaign.text.endsWith("No joining fees")
    || tier.url !== origin + link.text || tariff.url !== origin + price.text
    || english(tier) !== "Air Arabia Platinum Mastercard Credit Card"
    || !english(vat).includes("inclusive of the VAT")
    || !english(tariff).includes("Price Guide (Including VAT)")) return null;
  const fee = amount(english(standard).match(/primary cardholder – D ([\d,]+)\.$/));
  const spend = amount(english(renewal).match(/second year onwards, if the retail spend criteria of D ([\d,]+), is achieved in the previous year\.$/));
  const salary = amount(english(qualification).match(/employed individual with a minimum salary of D ([\d,]+) per month/));
  // Page 1 ends the Air Arabia fee cell with a superscript. Poppler joins that 3
  // to the amount. Match it to note 3 on page 2, then cross-check BOTH values.
  const footnote = note.text.replace(/\s+/g, " ").trim();
  const tableFee = amount(row.text.trim().match(/^Air Arabia\s+([\d,]+)3\s+[\d.]+%$/));
  if (!fee || !salary || !spend || fee !== tableFee || !footnote.startsWith("3. An amount of D ")
    || amount(footnote.match(/annual Fee of D ([\d,]+) at the beginning of the second year/)) !== fee
    || amount(footnote.match(/retail spends of D ([\d,]+) is achieved in the previous year/)) !== spend
    || !footnote.includes("excluded from the spend criterion")) return null;
  const name = "RAKBANK " + english(tier);
  function pin(s: Source, unit: string, vatTreatment: "inclusive" | "not-applicable" = "not-applicable") {
    return {
      parserId: "rakbank/air-arabia-annual/v1", productScope: name, unit, vatTreatment,
      sourceUrl: s.url, capturedAt: s.capturedAt, sourceBodySha256: s.sourceBodySha256,
      sourceTextSha256: s.sourceTextSha256, sourceRepresentation: s.representation,
      captureMethod: "public-http-reader" as const,
      ...(s.sourceStartByte !== undefined
        ? { sourceStartByte: s.sourceStartByte, sourceEndByte: s.sourceStartByte + Buffer.byteLength(s.text),
          sourceExtraction: "http-decoded-html-excerpt" as const }
        : { sourceScope: s.sourceScope, sourceExtraction: "pdftotext-layout" as const }),
      firstLine: s.firstLine, lastLine: s.firstLine + s.text.split("\n").length - 1,
      rawText: s.text, rawTextSha256: s.fixtureTextSha256,
    };
  }
  return {
    name, network: "Mastercard" as const, fee, salary, spend,
    capturedDate: product.capturedAt.slice(0, 10),
    sources: [product.url, tier.url, tariff.url],
    evidence: {
      network: [pin(tier, "Exact Mastercard tier")],
      annualFee: [pin(standard, "AED standard primary annual charge", "inclusive"),
        pin(vat, "Key Fact Statement VAT basis", "inclusive"), pin(tariff, "Price guide VAT basis", "inclusive"),
        pin(row, "Air Arabia joining/annual row with superscript 3", "inclusive"),
        pin(note, "Note 3: renewal and excluded transactions", "inclusive")],
      annualFeeWaiver: [pin(renewal, "Previous year's retail spend in AED"), pin(note, "Spend exclusions")],
      "eligibility.publishedMinMonthlyIncome": [pin(qualification, "Employed applicants only, AED per month")],
    },
  };
}
