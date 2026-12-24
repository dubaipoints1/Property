import { createHash } from "node:crypto";
import { parseSourceNumber } from "./_lib.ts";

type Source = {
  id: string; url: string; firstLine: number; text: string; fixtureTextSha256: string;
  sourceBodySha256: string; sourceTextSha256: string; capturedAt: string;
  representation: string; sourceScope?: string; sourceStartByte?: number;
};
const sha = (text: string) => createHash("sha256").update(text).digest("hex");
const identity = "49da77585f953f2a4feac5be001ce8af66ed9c14de54904ad146dbd958a8d1bf";
const products: Record<string, string> = {
  "arab-bank-visa-classic": "Classic", "arab-bank-visa-platinum": "Platinum",
  "aafaq-titanium": "Titanium", "aafaq-platinum": "Platinum", "aafaq-world-elite": "World Elite",
};

// Re-capture and review both publications together if any page, table,
// footnote, document position or tier identity changes.
export function parseArabAafaq(sources: readonly Source[], slug: string) {
  if (!Object.hasOwn(products, slug) || sha(JSON.stringify(sources)) !== identity ||
      sources.some(s => sha(s.text) !== s.fixtureTextSha256)) return null;
  const tier = products[slug], key = tier.toLowerCase().replace(" ", "-");
  const arab = slug.startsWith("arab-bank-");
  const name = (arab ? "Arab Bank Visa " : "Aafaq ") + tier + " Credit Card";
  const byId = Object.fromEntries(sources.map(s => [s.id, s]));
  const text = (id: string) => byId[id].text.trim().replace(/\s+/gu, " ");
  const title = arab ? key + "-title" : "aafaq-" + key;
  const apply = key + (arab ? "-apply" : "-app");
  const kfs = arab ? "arab-kfs" : "annual";
  const tariff = arab ? "arab-tariff" : "fees";
  const tax = arab ? "arab-tax" : "tax";
  const vat = arab ? "arab-vat" : "vat";
  const rate = parseSourceNumber(text(tax).match(/(?:exclusive of|VAT of) ([\d.]+)%/)?.[1] ?? "");
  if (!rate || rate !== parseSourceNumber(text(vat).match(/([\d.]+)% VAT/)?.[1] ?? "")) return null;
  const gross = (net: number) => Math.round(net * (100 + rate)) / 100;
  let fee: number;
  let waiver: string | { year_one_waived: true; ongoing_threshold_aed: number; threshold_period: "annual"; notes: string } | undefined;
  let conditions: "waiver-terms" | "renewal-waiver" | undefined;
  const terms: string[] = [];
  if (arab) {
    if (!text(title).includes("Visa " + tier + " Credit Card") || !text(apply).includes("Apply for an Arab Bank Visa " + tier)) return null;
    const price = text(kfs).match(/^Issuance\/Annual Fee – Visa Classic \(Primary\) Free for life Issuance\/Annual Fee – Visa Platinum \(Primary\) AED ([\d,]+) \(Free for Elite & Premium\)$/);
    const other = text(tariff).match(/^Issuance and annual fee Primary Visa Classic card Free for life Issuance and annual fee Primary Visa Platinum card ([\d,]+) \(Free for life for Elite & Premium customers\)$/);
    if (!price || !other) return null;
    const platinum = parseSourceNumber(price[1]);
    if (!platinum || platinum !== parseSourceNumber(other[1])) return null;
    fee = tier === "Classic" ? 0 : gross(platinum);
    if (tier === "Platinum") {
      waiver = "Arab Bank lists no primary issuance or annual fee for Elite and Premium customers. Confirm your banking segment before relying on the exemption.";
      conditions = "waiver-terms";
      terms.push(kfs, tariff);
    }
  } else {
    if (!text(title).includes(tier + " Credit Card") || !text(apply).includes("Apply Now") ||
        !text(key + "-terms").includes(byId.network.url) || !text("network").includes("each Aafaq MasterCard credit card") ||
        !text("covered").includes("compliant with Islamic Sharia principles") ||
        text("tiers") !== "Aafaq Titanium Card Aafaq Platinum Card World Elite Card" ||
        !text("columns").startsWith("Titanium Card Platinum Card World Elite Card Business Card ") ||
        !text(tax).includes("UAE Dirhams")) return null;
    // KFS footnotes 1 and 3 touch the amounts in Poppler's text. The
    // separate tariff has space-delimited markers 1 and 2 and a business column.
    const grid = text(kfs).match(/^Annual Fees (\d+)1 Free (\d+)3$/);
    const other = text(tariff).match(/^Annual Fees (\d+) 1 Free (\d+) 2 \d+ /);
    if (!grid || !other) return null;
    const titanium = parseSourceNumber(grid[1]), world = parseSourceNumber(grid[2]);
    if (!titanium || !world || titanium !== parseSourceNumber(other[1]) || world !== parseSourceNumber(other[2])) return null;
    fee = tier === "Platinum" ? 0 : gross(tier === "Titanium" ? titanium : world);
    if (tier === "Titanium") {
      const note = text("titanium-note").match(/after card activation in the first card statement and will be reversed if customer spends d ([\d,]+) within (\d+) months of card issuance\. Thereafter the fee will be billed annually every year on card renewal\./);
      if (!note) return null;
      const spend = parseSourceNumber(note[1]), months = parseSourceNumber(note[2]);
      if (!spend || !months) return null;
      waiver = "Aafaq bills the fee after activation on the first statement, then reverses it for AED " + spend.toLocaleString("en-US") + " spent within " + months + " months of issue. The annual fee applies at renewal.";
      terms.push("titanium-note", tax);
      conditions = "waiver-terms";
    }
    if (tier === "World Elite") {
      const note = text("world-note").match(/first year free, waived from year 2 onwards subject to meeting minimum spend criteria of AED ([\d,]+) per annum\./);
      const offer = text("world-waiver").match(/Annual Fee Year 1 Free .*annual waiver D ([\d,]+) Annual Fee – if not meeting the minimum spend criteria D ([\d,]+)$/);
      if (!note || !offer || !text("retail").includes("based solely on retail spends")) return null;
      const spend = parseSourceNumber(note[1]);
      if (!spend || spend !== parseSourceNumber(offer[1]) || fee !== parseSourceNumber(offer[2])) return null;
      waiver = { year_one_waived: true, ongoing_threshold_aed: spend, threshold_period: "annual", notes: "Only eligible retail spending counts. Check exclusions before renewal." };
      conditions = "renewal-waiver";
      terms.push("world-note", "world-waiver", "retail");
    }
  }
  function pin(id: string, unit: string, vatTreatment: "exclusive" | "not-applicable" = "not-applicable") {
    const s = byId[id];
    return { parserId: "uae/arab-aafaq-primary/v1", productScope: name, unit, vatTreatment,
      sourceUrl: s.url, capturedAt: s.capturedAt, sourceBodySha256: s.sourceBodySha256,
      sourceTextSha256: s.sourceTextSha256, sourceRepresentation: s.representation,
      captureMethod: "public-http-reader",
      ...(s.sourceStartByte !== undefined
        ? { sourceStartByte: s.sourceStartByte, sourceEndByte: s.sourceStartByte + Buffer.byteLength(s.text), sourceExtraction: "http-decoded-html-excerpt" }
        : { sourceScope: s.sourceScope, sourceExtraction: "pdftotext-layout" }),
      firstLine: s.firstLine, lastLine: s.firstLine + s.text.split("\n").length - 1,
      rawText: s.text, rawTextSha256: s.fixtureTextSha256 };
  }
  const sourceIds = [...new Set([title, apply, kfs, tariff, tax, vat,
    ...arab ? [] : [key + "-terms", "network", "covered", "tiers", "columns"], ...terms])];
  return { name, fee, waiver, conditions, network: arab ? "Visa" : "Mastercard", sourceIds,
    productUrl: byId[title].url, kfsUrl: byId[kfs].url, capturedDate: byId[title].capturedAt.slice(0,10),
    sources: [...new Set(sourceIds.map(id => byId[id].url))],
    evidence: {
      name: [pin(title, "Named credit card"), pin(apply, "Application invitation, not approval")],
      network: arab ? [pin(title, "Visa tier")] : [pin(key + "-terms", "Linked terms"), pin("network", "Covered card scheme")],
      ...arab ? {} : { sharia: [pin("covered", "Covered card structure")] },
      vatPolicy: [pin(tax, "VAT basis", "exclusive"), pin(vat, "VAT rate", "exclusive")],
      annualFee: [...arab ? [] : [pin("tiers", "KFS columns"), pin("columns", "Schedule columns")],
        pin(kfs, "KFS primary annual fee in AED", "exclusive"), pin(tariff, "Tariff annual fee in AED", "exclusive"),
        pin(tax, "VAT added once", "exclusive")],
      ...waiver ? { annualFeeWaiver: terms.map(id => pin(id, "Fee conditions: " + id)) } : {},
    } };
}
