import { createHash } from "node:crypto";
import { parseSourceAED, parseSourceNumber } from "./_lib.ts";

type Source = {
  id: string; url: string; firstLine: number; text: string; fixtureTextSha256: string;
  sourceBodySha256: string; sourceTextSha256: string; capturedAt: string;
  representation: string; sourceScope?: string; sourceStartByte?: number;
};
const sha = (text: string) => createHash("sha256").update(text).digest("hex");
const identity = "cfef3afc902f3e8271a18130b7607f9017d96235d920e23db4f5b8dd0c3b8218";
// Independent statutory rate pin; not a bank source or a product term.
const standardRate = {
  "id": "uae-rate",
  "url": "https://mof.gov.ae/en/public-finance/tax/value-added-tax-vat/",
  "firstLine": 1566,
  "text": "standard rate of 5%",
  "fixtureTextSha256": "afc4f6c0c9d98b0d663333b8c6e3401975180255b80904cf55446f42315f4d01",
  "sourceBodySha256": "acb6c096760fd2499e40818ad9ea2656bb1b02170af1970ae4a3a9bbbd332065",
  "sourceTextSha256": "acb6c096760fd2499e40818ad9ea2656bb1b02170af1970ae4a3a9bbbd332065",
  "capturedAt": "2026-12-24T10:06:56.351Z",
  "representation": "http-decoded-response-body",
  "sourceStartByte": 154910
};

// Recheck both KFS editions and the public tariff together if any pin changes.
// Only the FAQ and HTML tariff explicitly describe the tax basis.
export function parseLivWorld(sources: readonly Source[], slug: string) {
  if (slug !== "liv-tamayaz-world" || sha(JSON.stringify(sources)) !== identity ||
      sources.some(s => sha(s.text) !== s.fixtureTextSha256)) return null;
  const byId = Object.fromEntries(sources.map(s => [s.id, s]));
  const text = (id: string) => byId[id].text.replace(/<[^>]+>/g, " ").replace(/\s+/gu, " ").trim();
  const name = "Liv Tamayaz World Credit Card";
  if (text("title") !== "Tamayaz World Credit Card" ||
      !text("columns").includes("Liv Tamayaz World Mastercard Credit Card") ||
      !text("points").includes("Tamayaz Points") || !text("points").includes("Union Coop store or online") ||
      !text("joining-period").includes("first-year fee") || !text("renewal-period").includes("second year onwards")) return null;
  const faq = text("faq").match(/^The Liv Tamayaz World Card has a first year Joining Fee of (AED [\d,]+) and an Annual Maintenance Fee of (AED [\d,]+)\. These charges are exclusive of VAT\.$/);
  const joining = text("joining").match(/^Joining Fee NA (AED [\d,]+) AED [\d,]+$/);
  const annual = text("annual").match(/Tamayaz world Annual Fee Free .&nbsp; ([\d,]+)$/u);
  if (!faq || !joining || !annual || !text("vat").includes("exclusive of Value Added Tax")) return null;
  const joiningFee = parseSourceAED(faq[1]), annualFee = parseSourceAED(faq[2]);
  if (!joiningFee || !annualFee || joiningFee !== parseSourceAED(joining[1]) ||
      annualFee !== parseSourceAED("AED " + annual[1])) return null;
  // Cross-check the World column, excluding World Elite. Neither PDF
  // labels this row's VAT basis. Never feed their conflicting salaries into Finder.
  // MoF's standard rate is used only as a consistency check, not as
  // authority to represent the KFS amounts as explicitly inclusive.
  const rate = parseSourceNumber(standardRate.text.match(/^standard rate of ([\d.]+)%$/)?.[1] ?? "");
  if (!rate || sha(standardRate.text) !== standardRate.fixtureTextSha256) return null;
  const cell = (id: string) => byId[id].text.trim().split(/\s{2,}/)[4];
  for (const edition of ["63", "68"]) {
    if (cell("cols" + edition) !== "Tamayaz World" ||
        !text("max" + edition).includes("ongoing Liv Max subscription before you apply")) return null;
    for (const row of ["first", "later"]) {
      const amount = parseSourceAED(cell(row + edition));
      const base = row === "first" ? joiningFee : annualFee;
      if (!amount || amount !== Math.round(base * (100 + rate)) / 100) return null;
    }
  }
  function pin(id: string, unit: string, vatTreatment: "exclusive" | "not-applicable" = "not-applicable") {
    const s = byId[id];
    return { parserId: "liv/tamayaz-world/v1", productScope: name, unit, vatTreatment,
      sourceUrl: s.url, capturedAt: s.capturedAt, sourceBodySha256: s.sourceBodySha256,
      sourceTextSha256: s.sourceTextSha256, sourceRepresentation: s.representation,
      captureMethod: "public-http-reader",
      ...(s.sourceStartByte !== undefined
        ? { sourceStartByte: s.sourceStartByte, sourceEndByte: s.sourceStartByte + Buffer.byteLength(s.text), sourceExtraction: "http-decoded-html-excerpt" }
        : { sourceScope: s.sourceScope, sourceExtraction: "pdftotext-layout" }),
      firstLine: s.firstLine, lastLine: s.firstLine + s.text.split("\n").length - 1,
      rawText: s.text, rawTextSha256: s.fixtureTextSha256 };
  }
  return { name, annualFee, joiningFee, network: "Mastercard", loyaltyProgram: "Tamayaz Points",
    date: byId.title.capturedAt.slice(0, 10), sources: [...new Set(sources.map(s => s.url))],
    evidence: {
      name: [pin("title", "Card name"), pin("apply", "Family application"), pin("kfs", "Product document")],
      network: [pin("columns", "World network")],
      loyaltyProgram: [pin("points", "Union Coop redemption")],
      vatPolicy: [pin("faq", "Fee basis", "exclusive"), pin("vat", "Schedule basis", "exclusive")],
      annualFee: [pin("faq", "Annual AED", "exclusive"), pin("annual", "Annual AED", "exclusive"), pin("renewal-period", "Renewal timing")],
      joiningFee: [pin("faq", "Joining AED", "exclusive"), pin("columns", "Fee tiers"), pin("joining", "Joining AED", "exclusive"),
        pin("joining-period", "Year one"), pin("max63", "Joining exemption"), pin("max68", "Joining exemption")],
    } };
}
