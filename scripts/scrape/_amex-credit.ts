import { createHash } from "node:crypto";

type Row = {
  id: string; text: string; fixtureTextSha256: string; url: string; href?: string;
  capturedAt: string; firstLine: number; sourceTextSha256: string; sourceSnapshotSha256?: string;
  sourceScope: string; representation: string; captureMethod: string; sourceBodySha256: string | null;
};
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

// Only the two revolving UAE products. Never read a charge-card fee,
// supplementary price or FeeBack refund as the annual cost.
export function parseAmexCredit(rows: readonly Row[], slug: string) {
  const key = /^american-express-(gold|platinum)-credit-card$/.exec(slug)?.[1];
  if (!key || sha(JSON.stringify(rows)) !== "491668712ab23149d9d3f5e15094e4f9eb16be8e8e27d125a48f3c72c5c4823c" ||
      rows.some(r => sha(r.text) !== r.fixtureTextSha256)) return null;
  const group = rows.filter(r => r.id.startsWith(key));
  const get = (suffix: string) => group.find(r => r.id === key + suffix)!;
  const gold = key === "gold";
  const tier = gold ? "Gold" : "Platinum";
  const name = get("Name").text;
  if (name !== "The American Express® " + tier + " Credit Card" ||
      get("Doc").href !== get("Pdf").url || get("Doc").text !== "Schedule of Fees and Charges") return null;
  const pdf = get("Pdf").text.replace(/\s/g, "");
  if (!pdf.startsWith("CardmemberAdditionalInformationTheAmericanExpress®" + tier + "CreditCardAnnualCardmembershipFee:UAE(UAEDirhams)")) return null;
  const fees = get("Price").text.split("\n");
  if (fees[0] !== (gold ? "Annual Membership Fee" : "Annual Card Membership Fee")) return null;
  function price(line: string, pattern: RegExp) {
    const a = /^\uEADF(\d+) \(\uEADF(\d+(?:\.\d{2})?) inclusive of VAT\)$/.exec(line.trim());
    const b = pattern.exec(pdf);
    if (!a || !b || a[1] !== b[1] || a[2] !== b[2]) return null;
    return Number(a[2]);
  }
  const fee = price(fees[1], /Basic:(?:AED)?(\d+)\((?:AED)?(\d+(?:\.\d{2})?)inclusiveofVAT\)/);
  if (!fee) return null;
  if (gold && (fees[2] !== "Membership Rewards® Annual Fees" ||
      !price(fees[3], /MembershipRewards®Fee(\d+)\*\((\d+\.\d{2})inclusiveofVAT\)/) ||
      !get("Enrol").text.replace(/\s/g, "").includes("subjecttoenrolment"))) return null;
  if (!gold && !get("Credit").text.includes("first year of Cardmembership")) return null;
  function pin(id: string, unit: string) {
    const r = get(id);
    return {
      parserId: "amex-uae/credit-membership/v1", productScope: name, unit,
      vatTreatment: id === "Price" ? "inclusive" : "not-applicable",
      sourceUrl: r.url, capturedAt: r.capturedAt, sourceTextSha256: r.sourceTextSha256,
      sourceBodySha256: r.sourceBodySha256, sourceRepresentation: r.representation,
      captureMethod: r.captureMethod, sourceSnapshotSha256: r.sourceSnapshotSha256,
      sourceScope: r.sourceScope, firstLine: r.firstLine,
      lastLine: r.firstLine + r.text.split("\n").length - 1,
      rawText: r.text, rawTextSha256: r.fixtureTextSha256,
    };
  }
  const annual = pin("Price", "AED per year, basic card");
  return { name, fee, network: "Amex", vatPolicy: "inclusive",
    productUrl: get("Name").url, kfsUrl: get("Pdf").url,
    sources: [...new Set(group.map(x => x.url))],
    capturedDate: get("Price").capturedAt.slice(0, 10),
    evidence: {
      name: [pin("Name", "Product name")], network: [pin("Name", "American Express")],
      vatPolicy: [annual], annualFee: [annual, pin("Doc", "Schedule link"),
        ...(gold ? [] : [pin("Credit", "Conditional credit, not deducted")])],
    } };
}
