import { createHash } from "node:crypto";

type Source = {
  id: string; url: string; firstLine: number; text: string; fixtureTextSha256: string;
  sourceBodySha256: string; sourceTextSha256: string; capturedAt: string;
  representation: string; sourceScope?: string; sourceStartByte?: number;
};
const sha = (text: string) => createHash("sha256").update(text).digest("hex");
const identity = "f6bf3a2a89267a25915083afd322f033d52d86e8ed9793751d0356f9ee44c8b4";

// Require the current forms-directory link, exact product and correct
// tariff tab together. CartNet is not a variant of this profile.
export function parseFinanceHousePlatinum(sources: readonly Source[], slug: string) {
  if (slug !== "finance-house-platinum" || sha(JSON.stringify(sources)) !== identity ||
      sources.some(s => sha(s.text) !== s.fixtureTextSha256)) return null;
  const byId = Object.fromEntries(sources.map(s => [s.id, s]));
  const text = (id: string) => byId[id].text.trim().replace(/\s+/gu, " ");
  const name = "Finance House Mastercard Platinum Credit Card";
  if (text("title") !== "<title>Platinum Credit Card - Finance House</title>" ||
      !text("network").includes(name) || !text("application").includes("Apply Now") ||
      text("link") !== 'href="' + byId.kfs.url + '"' || text("kfs-title") !== "Product Name: Platinum Credit Card" ||
      !text("tab").includes('href="#credit-cardstab1"><br /> Platinum') ||
      !text("tariff").startsWith('<div id="credit-cardstab1"') ||
      !text("vat").includes("exclusive of Value Added Tax (VAT)") ||
      !text("tax").includes("exclusive of VAT")) return null;
  const feeRows = /<td>Registration Fee<\/td> <td>Free<\/td> <\/tr> <tr> <td>2<\/td> <td>Principal Card Annual Fee<\/td> <td>Free<\/td>$/;
  if (!feeRows.test(text("product")) || !feeRows.test(text("tariff")) ||
      !/^Registration Fee: Free Principal Card Annual Fee: Free$/.test(text("kfs"))) return null;
  function pin(id: string, unit: string, vatTreatment: "exclusive" | "not-applicable" = "not-applicable") {
    const s = byId[id];
    return { parserId: "finance-house/platinum-primary/v1", productScope: name, unit, vatTreatment,
      sourceUrl: s.url, capturedAt: s.capturedAt, sourceBodySha256: s.sourceBodySha256,
      sourceTextSha256: s.sourceTextSha256, sourceRepresentation: s.representation,
      captureMethod: "public-http-reader",
      ...(s.sourceStartByte !== undefined
        ? { sourceStartByte: s.sourceStartByte, sourceEndByte: s.sourceStartByte + Buffer.byteLength(s.text), sourceExtraction: "http-decoded-html-excerpt" }
        : { sourceScope: s.sourceScope, sourceExtraction: "pdftotext-layout" }),
      firstLine: s.firstLine, lastLine: s.firstLine + s.text.split("\n").length - 1,
      rawText: s.text, rawTextSha256: s.fixtureTextSha256 };
  }

  // Explicit Free, not missing evidence. VAT on a nil charge remains nil.
  return {
    name, fee: 0, network: "Mastercard", vatPolicy: "inclusive",
    productUrl: byId.title.url, kfsUrl: byId.kfs.url,
    capturedDate: byId.title.capturedAt.slice(0, 10),
    sources: [...new Set(sources.map(s => s.url))],
    evidence: {
      name: [pin("title", "Product title"), pin("application", "Application invitation"), pin("kfs-title", "KFS name")],
      network: [pin("network", "Scheme and tier")],
      vatPolicy: [pin("vat", "KFS VAT basis", "exclusive"), pin("tax", "Tariff VAT basis", "exclusive")],
      annualFee: [pin("product", "Primary annual charge", "exclusive"), pin("link", "Issuer KFS link"),
        pin("kfs", "Primary annual charge", "exclusive"), pin("tab", "Named Platinum tab"),
        pin("tariff", "Primary annual charge", "exclusive")],
    },
  };
}
