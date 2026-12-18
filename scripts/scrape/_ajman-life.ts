import { createHash } from "node:crypto";
import { parseSourceAED, parseSourceNumber } from "./_lib.ts";

type Source = {
  id: string; url: string; firstLine: number; text: string; fixtureTextSha256: string;
  sourceBodySha256: string; sourceTextSha256: string; capturedAt: string;
  representation: "pdftotext-layout" | "http-decoded-response-body";
  sourceScope?: string; sourceStartByte?: number;
};
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const pinset = "bd3062488d4adc8a60fa98a36334465e84026e31b7b9a04855a09945c72ac850";
const normal = (s: Source) => s.text.replace(/\s+/g, " ").trim();

/** The common page and the application name both LIFE tiers. Never borrow
 * BRight's fees, or mistake the separate valet spend condition for a waiver. */
export function parseAjmanLife(sources: readonly Source[], slug: string) {
  const tier = slug === "ajman-bank-life-cashback-platinum" ? "Platinum"
    : slug === "ajman-bank-life-cashback-world" ? "World" : null;
  if (!tier || sha(JSON.stringify(sources)) !== pinset ||
      sources.some(s => sha(s.text) !== s.fixtureTextSha256)) return null;
  const [product, platinum, world, link, form, network, family, columns, annual,
    freeRow, paidRow, vat, tiers, primary, tax] = sources;
  if (product.text !== "<title>Ajman Bank LIFE Cashback Credit Card</title>" ||
      !link.text.includes('href="' + form.url + '"') || !normal(form).endsWith("LIFE PLATINUM LIFE WORLD") ||
      !network.text.includes("LIFE and BRight Mastercard " + tier + " Card:") ||
      !family.text.split("\n")[0].trim().endsWith("LIFE Credit Card") ||
      !family.text.split("\n")[1].trim().endsWith("LIFE Credit Card is structured as per the") ||
      !family.text.split("\n")[2].trim().endsWith("Islamic principles of Murabaha. Murabaha") ||
      normal(columns) !== "Primary Credit Card Supplementary Credit Card Card Type" ||
      annual.text !== "Annual Fee" || !normal(tiers).startsWith("Card Types LIFE Platinum LIFE World ") ||
      !normal(vat).includes("exclusive of Value Added") || !normal(vat).includes("Tax (VAT).") ||
      !normal(vat).includes("each anniversary except free Cards") ||
      !/^All fees are exclusive of [\d.]+% VAT$/.test(normal(tax))) return null;
  // The KFS supplies AED; Poppler reads the tariff's new dirham symbol as D.
  const tariff = normal(primary).match(/^Primary Card annual fee Free D ([\d,]+)$/);
  const kfs = normal(paidRow).match(/^(AED [\d,]+) LIFE World$/);
  const offer = normal(world).replace(/<img [^>]*alt="AED">/g, "AED")
    .match(/^LIFE world card - Annual Membership fee of (AED [\d,]+) waived if retail spend of (AED [\d,]+) within (\d+) days from the card issuance date\.$/);
  if (!tariff || !kfs || !offer || normal(freeRow) !== "Free for Life LIFE Platinum" ||
      !platinum.text.includes("LIFE platinum free for life. No Annual Membership.")) return null;
  const paid = parseSourceAED(kfs[1]), spend = parseSourceAED(offer[2]), days = parseSourceNumber(offer[3]);
  if (!paid || !spend || !days || paid !== parseSourceNumber(tariff[1]) || paid !== parseSourceAED(offer[1])) return null;
  const kfsRate = normal(vat).match(/Tax \(VAT\)\. A VAT of ([\d.]+)% shall be applicable/);
  const tariffRate = normal(tax).match(/^All fees are exclusive of ([\d.]+)% VAT$/);
  if (!kfsRate || !tariffRate) return null;
  const rate = parseSourceNumber(kfsRate[1]);
  if (!rate || rate !== parseSourceNumber(tariffRate[1])) return null;
  // Both documents quote net fees. Add VAT once, rounding to the nearest fils.
  const gross = Math.round(paid * (100 + rate)) / 100;
  const name = "Ajman Bank LIFE Cashback " + tier + " Credit Card";
  const isWorld = tier === "World";
  function pin(s: Source, unit: string, vatTreatment: "exclusive" | "not-applicable" = "not-applicable") {
    return {
      parserId: "ajman-bank/life-primary-annual/v1", productScope: name, unit, vatTreatment,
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
    name, fee: isWorld ? gross : 0, network: "Mastercard" as const, sharia: true,
    vatPolicy: "inclusive" as const, capturedDate: product.capturedAt.slice(0, 10),
    sources: [product.url, freeRow.url, primary.url, network.url, form.url],
    waiver: isWorld ? "The bank advertises a waiver for AED " + spend.toLocaleString("en-US")
      + " in retail spend within " + days + " days of card issuance. Do not assume it repeats at renewal." : undefined,
    evidence: {
      name: [pin(product, "LIFE Cashback product"), pin(link, "Linked primary application"), pin(form, "Distinct LIFE tier")],
      network: [pin(network, "Mastercard cross-check only, not a benefits claim")],
      sharia: [pin(family, "LIFE Murabaha structure")],
      vatPolicy: [pin(vat, "KFS VAT added once to fee", "exclusive"), pin(tax, "Tariff VAT cross-check", "exclusive")],
      annualFee: [
        pin(columns, "KFS primary column"), pin(annual, "KFS fee period"),
        pin(isWorld ? paidRow : freeRow, "KFS primary annual fee, AED", "exclusive"),
        pin(vat, "VAT basis and billing period", "exclusive"), pin(tiers, "Tariff LIFE column order"),
        pin(primary, "Tariff primary annual fee, AED", "exclusive"), pin(tax, "Tariff VAT basis", "exclusive"),
        pin(isWorld ? world : platinum, "Advertised annual membership terms", "exclusive"),
      ],
      ...(isWorld ? { annualFeeWaiver: [pin(world, "AED retail spend and days from issuance")] } : {}),
    },
  };
}
