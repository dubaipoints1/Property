import { createHash } from "node:crypto";
import { parseSourceNumber, SOURCE_NUMBER } from "./_lib.ts";

type Source = {
  id: string; url: string; capturedAt: string; captureRun: string; text: string;
  fixtureTextSha256: string; sourceBodySha256: string; sourceTextSha256: string;
  firstLine: number; sourceStartByte: number; sourceRepresentation: string;
};

// The active KFS is followed by an obsolete commented-out matrix. Pin the whole
// reviewed excerpt set (including URLs, bodies, offsets and scope), not a page search.
const snapshot = "a6e0a4acdd60f9253bfb8e6c682266f02029f2f026f2b156de75d47778f9ebc6";
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const plain = (s: string) => s.replace(/<[^>]+>/g, " ").replace(/&nbsp;|\s+/g, " ").trim();
const cells = (s: Source) => [...s.text.matchAll(/<(td|th)\b[^>]*>([\s\S]*?)<\/\1>/g)]
  .map(match => plain(match[2]));

const aed = "AED (" + SOURCE_NUMBER + ")";
const annual = new RegExp("^(" + SOURCE_NUMBER + ")\\*$");
const components = new RegExp("^\\*Card Maintenance Fee " + aed + " and Gold Tier Fee " + aed + "\\.$");
const options = new RegExp("^With fast track to Gold tier - " + aed +
  " \\(" + aed + " charged on card issuance \\+ " + aed + " charged on Skywards Gold tier qualification\\)" +
  " Without fast track to Gold tier - " + aed + "$");

function reconcile(columns: Source, fees: Source, footnote: Source, tariff: Source) {
  const names = cells(columns), values = cells(fees), row = cells(tariff);
  const tier = "Skywards Black";
  const index = names.indexOf(tier);
  if (names[0] !== "Product Name" || values[0] !== "Annual Fee" ||
      index < 1 || names.lastIndexOf(tier) !== index || names.length !== values.length ||
      row.length !== 3 || row[0] !== tier) return null;

  const listed = values[index].match(annual);
  const breakdown = plain(footnote.text).match(components);
  const choices = row[2].match(options);
  if (!listed || !breakdown || !choices) return null;

  const [total, onIssuance, onQualification, withoutFastTrack] = choices.slice(1).map(parseSourceNumber);
  if (!onIssuance || !onQualification || !total || !withoutFastTrack ||
      total !== parseSourceNumber(listed[1]) || onIssuance !== parseSourceNumber(breakdown[1]) ||
      onQualification !== parseSourceNumber(breakdown[2]) ||
      total !== onIssuance + onQualification || onIssuance !== withoutFastTrack) return null;
  return { withoutFastTrack, withFastTrack: { onIssuance, onQualification, total } };
}

const name = "Emirates Islamic Skywards Black Credit Card (without Gold fast track)";
function pin(s: Source, unit: string, vatTreatment: "inclusive" | "not-applicable" = "not-applicable") {
  return {
    parserId: "emirates-islamic/skywards-black-membership/v1", productScope: name, unit, vatTreatment,
    sourceUrl: s.url, capturedAt: s.capturedAt, sourceBodySha256: s.sourceBodySha256,
    sourceTextSha256: s.sourceTextSha256, sourceRepresentation: s.sourceRepresentation,
    sourceExtraction: "http-decoded-html-excerpt", captureMethod: "public-http-reader",
    sourceStartByte: s.sourceStartByte, sourceEndByte: s.sourceStartByte + Buffer.byteLength(s.text),
    firstLine: s.firstLine, lastLine: s.firstLine + s.text.split("\n").length - 1,
    rawText: s.text, rawTextSha256: s.fixtureTextSha256,
  };
}

// The scalar is ONLY for the option without fast track. The Gold qualification
// amount is not an extra joining fee. No salary, FX, approval or timing inference.
export function parseEiBlack(input: readonly Source[], slug: string) {
  if (slug !== "emirates-islamic-skywards-black" || !Array.isArray(input) ||
      sha(JSON.stringify(input)) !== snapshot || input.some(s => sha(s.text) !== s.fixtureTextSha256)) return null;
  const { product, invitation, network, kfsVat, columns, fees, components: note,
    tariffVat, scope, header, options: choice, boundary } = Object.fromEntries(input.map(s => [s.id, s]));

  if (plain(product.text) !== "Skywards Black Credit Card | Emirates Islamic" ||
      !invitation.text.includes('data-ctaregion="skywards black card"') || plain(invitation.text) !== "Apply Now" ||
      !plain(network.text).startsWith("Your Skywards Black Credit Card connects you to Visa Infinite’s global network ")) return null;
  if (plain(kfsVat.text) !== "All charges are inclusive of Value Added Tax (VAT) in AED currency." ||
      plain(tariffVat.text) !== "All charges, commissions and fees are inclusive of Value Added Tax or any other similar sales tax (VAT)." ||
      plain(scope.text) !== "Profit based Cards" || plain(boundary.text) !== "Fee based Cards" ||
      !(scope.firstLine < header.firstLine && header.firstLine < choice.firstLine && choice.firstLine < boundary.firstLine) ||
      cells(header).join("|") !== "Credit Card Type|Monthly Profit Rate|Annual Membership Fee") return null;
  const pricing = reconcile(columns, fees, note, choice);
  if (!pricing) return null;
  return {
    name, network: "Visa" as const, fee: pricing.withoutFastTrack, pricing, vatPolicy: "inclusive" as const,
    standardFeeConditions: "standard-only" as const,
    capturedDate: product.capturedAt.slice(0, 10), ids: input.map(s => s.id),
    sources: [product.url, columns.url, choice.url],
    evidence: {
      name: [pin(product, "Exact product and issuer"), pin(invitation, "Application invitation only")],
      network: [pin(network, "Issuer identifies Skywards Black as Visa Infinite")],
      annualFee: [
        pin(choice, "AED without Gold fast track; separate issuance and qualification amounts with fast track", "inclusive"),
        pin(scope, "Profit-based tariff"), pin(header, "Annual membership column"), pin(boundary, "Exclude fee-based cards"),
        pin(tariffVat, "Tariff VAT treatment", "inclusive"), pin(columns, "KFS product columns"),
        pin(fees, "AED total including Gold tier component", "inclusive"),
        pin(note, "AED maintenance and Gold tier components", "inclusive"), pin(kfsVat, "KFS VAT treatment", "inclusive"),
      ],
    },
  };
}
