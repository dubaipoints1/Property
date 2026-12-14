import { createHash } from "node:crypto";
import { parseSourceNumber, SOURCE_NUMBER } from "./_lib.ts";

type Excerpt = {
  id: string; url: string; text: string; firstLine: number; sourceStartByte?: number;
  sourceRepresentation: string; capturedAt: string; sourceScope?: string;
  sourceBodySha256: string; sourceTextSha256: string; fixtureTextSha256: string;
};

const tiers = {
  "al-masraf-mastercard-platinum-covered": { name: "Platinum", row: 4, section: "12.1.3" },
  "al-masraf-mastercard-world-covered": { name: "World", row: 3, section: "12.1.2" },
} as const;
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
// Bind the dated excerpt set (including issuer host, path, source hashes, lines
// and offsets). A new capture requires a fresh layout review, not a date edit.
const receipt = "0e7823daeb97059903f132ae192d8946b401384d7f0ff216f08a4dd02f7b4a18";
const clean = (s: string) => s.replace(/[^\x20-\x7e]/g, " ").replace(/ +/g, " ").trim();
function standardFee(source: Excerpt, tier: typeof tiers[keyof typeof tiers]) {
  const rows = source.text.split("\n").map(clean);
  if (rows.length !== 6 || rows[0] !== "12 Covered Cards 12" || rows[1] !== "12.1 Annual Fee 12.1"
      || !rows[2].startsWith("12.1.1 World Elite Covered Card Up to ")
      || !rows[5].startsWith("12.2 Supplementary Annual Fees ")) return null;
  const id = tier.section.replaceAll(".", "\\.");
  // Both the English and Arabic columns print the same figure; reject a cap,
  // range, differing amount, wrong tier or a supplementary fee.
  const match = new RegExp("^" + id + " " + tier.name + " Covered Card (" + SOURCE_NUMBER + ") \\1 " + id + "$").exec(rows[tier.row]);
  return match && parseSourceNumber(match[1]);
}

export function parseAlMasrafCovered(input: readonly Excerpt[], slug: string) {
  if (!Object.hasOwn(tiers, slug) || sha(JSON.stringify(input)) !== receipt) return null;
  const tier = tiers[slug as keyof typeof tiers];
  const [family, apply, world, platinum, kfsIndex, tariffIndex, names, referral, tax, schedule, otherTax, otherSchedule] = input;
  const identity = tier.name === "Platinum" ? platinum : world;
  const label = "Al Masraf Mastercard " + tier.name;
  if (clean(identity.text.replace(/<[^>]+>/g, " ")) !== label || !family.text.includes("Islamic Covered cards")
      || !names.text.trim().split(/\s{2,}/).includes(label)
      || !apply.text.includes('href="https://www.almasraf.ae/en/apply-now"')
      || !kfsIndex.text.includes(new URL(names.url).pathname)
      || !tariffIndex.text.includes(new URL(schedule.url).pathname)
      || !referral.text.includes("Islamic_Banking_Personal.pdf")
      || ![tax, otherTax].every(x => clean(x.text).includes("Additional 5% VAT will be charged on all the tariff"))) return null;
  const fee = standardFee(schedule, tier);
  if (fee === null || fee <= 0 || fee !== standardFee(otherSchedule, tier)) return null;
  const name = label + " Covered Card";
  const pin = (s: Excerpt, unit: string, vatTreatment = "not-applicable") => ({
    parserId: "al-masraf/islamic-primary-annual/v1", productScope: name, unit, vatTreatment,
    sourceUrl: s.url, capturedAt: s.capturedAt, sourceTextSha256: s.sourceTextSha256, sourceBodySha256: s.sourceBodySha256,
    sourceRepresentation: s.sourceRepresentation, captureMethod: "public-http-reader",
    ...(s.sourceStartByte === undefined ? { sourceScope: s.sourceScope, sourceExtraction: "pdftotext-layout" }
      : { sourceStartByte: s.sourceStartByte, sourceEndByte: s.sourceStartByte + Buffer.byteLength(s.text), sourceExtraction: "http-decoded-html-excerpt" }),
    firstLine: s.firstLine, lastLine: s.firstLine + s.text.split("\n").length - 1,
    rawText: s.text, rawTextSha256: s.fixtureTextSha256,
  });
  const unit = "AED standard annual fee before VAT, " + tier.section + " only";
  return {
    name, fee, network: "Mastercard", vatPolicy: "exclusive", capturedDate: schedule.capturedAt.slice(0, 10),
    sources: [family.url, names.url, schedule.url, otherSchedule.url, kfsIndex.url, tariffIndex.url],
    ids: input.map(s => s.id),
    evidence: {
      annualFee: [pin(schedule, unit, "exclusive"), pin(otherSchedule, unit, "exclusive"), pin(referral, "Covered card fee basis")],
      vatPolicy: [tax, otherTax].map(s => pin(s, "VAT is additional", "exclusive")),
      network: [pin(identity, "Exact network and tier"), pin(names, "KFS tier match")],
      sharia: [pin(family, "Islamic covered card family")],
    },
  };
}
