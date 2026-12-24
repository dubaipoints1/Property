import { createHash } from "node:crypto";
import { parseSourceNumber, SOURCE_NUMBER } from "./_lib.ts";

type Source = {
  id: string; url: string; capturedAt: string; text: string;
  fixtureTextSha256: string; sourceBodySha256: string; sourceTextSha256: string;
  firstLine: number; sourceStartByte: number; sourceRepresentation: string;
};
const sha = (text: string) => createHash("sha256").update(text).digest("hex");
const snapshot = "9ae5bc797c669135f87c4500deac7e0bfc4ef04a0ae9fde901920e81c4da1892";
const tiers: Record<string,string> = {
  "emirates-islamic-etihad-guest-saqer": "Etihad Guest Saqer",
  "emirates-islamic-etihad-guest-ameera": "Etihad Guest Ameera",
  "emirates-islamic-etihad-guest-platinum": "Etihad Guest Platinum",
  "emirates-islamic-emarati": "Emarati",
};
const clean = (raw: string) => raw.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const cells = (s: Source) => [...s.text.matchAll(/<(td|th)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map(match => clean(match[2]));
const amount = new RegExp("^(" + SOURCE_NUMBER + ")$");

// Re-capture as one reviewed set. A product, label, position, price or
// footnote change requires fresh review, even if the fragment is rehashed.
export function parseEiMembership(input: readonly Source[], slug: string) {
  if (!Object.hasOwn(tiers, slug) || sha(JSON.stringify(input)) !== snapshot ||
      input.some(s => s.fixtureTextSha256 !== sha(s.text))) return null;
  const tier = tiers[slug], name = "Emirates Islamic " + tier + " Credit Card";
  const local = tier === "Emarati";
  const common = ["vat","scope","header","boundary","kvat","columns","amounts"];
  const ids = [...common, slug + "-title", slug + "-network", slug + "-fee"];
  if (!local) ids.push(slug + "-apply");
  const sources = Object.fromEntries(input.map(s => [s.id, s]));
  const {vat,scope,header,boundary,kvat,columns,amounts} = sources;
  const title = sources[slug + "-title"], network = sources[slug + "-network"];
  const apply = local ? title : sources[slug + "-apply"];
  const price = sources[slug + "-fee"];
  if (!(local ? title.text.includes('data-ctaslidetitle="Banner  - Emarati Credit Card"') :
      clean(title.text) === tier + " Card") || !apply.text.includes('title="Apply Now"') ||
      !network.text.includes(local ? "Emarati Visa Signature" :
        tier.endsWith("Platinum") ? "Etihad Guest Visa Platinum" : "Etihad Guest Visa Signature")) return null;
  if (clean(vat.text) !== "All charges, commissions and fees are inclusive of Value Added Tax or any other similar sales tax (VAT)." ||
      clean(kvat.text) !== "All charges are inclusive of Value Added Tax (VAT) in AED currency." ||
      clean(scope.text) !== "Profit based Cards" || clean(boundary.text) !== "Fee based Cards" ||
      !(scope.firstLine < header.firstLine && header.firstLine < price.firstLine && price.firstLine < boundary.firstLine) ||
      cells(header).join("|") !== "Credit Card Type|Monthly Profit Rate|Annual Membership Fee") return null;
  const names = cells(columns), values = cells(amounts), row = cells(price);
  const column = tier.replace("Guest ", "");
  const ix = names.indexOf(column);
  if (row.length !== 3 || row[0] !== tier || ix < 1 || names.lastIndexOf(column) !== ix ||
      names[0] !== "Product Name" || values[0] !== "Annual Fee" || names.length !== values.length) return null;
  const listed = parseSourceNumber(values[ix].match(amount)?.[1] ?? "");
  const tariff = parseSourceNumber(row[2].replace(/^AED /, "").match(amount)?.[1] ?? "");
  const fee = local && row[2] === "No Annual Membership Fee" && values[ix] === "NA" ? 0 :
    listed && listed > 0 && listed === tariff && row[2].startsWith("AED ") ? listed : null;
  if (fee === null) return null;
  function pin(s: Source, unit: string, vatTreatment = "not-applicable") {
    return { parserId: "emirates-islamic/membership/v1", productScope: name, unit, vatTreatment,
      sourceUrl: s.url, capturedAt: s.capturedAt, sourceBodySha256: s.sourceBodySha256,
      sourceTextSha256: s.sourceTextSha256, sourceRepresentation: s.sourceRepresentation,
      sourceExtraction: "http-decoded-html-excerpt", captureMethod: "public-http-reader",
      sourceStartByte: s.sourceStartByte, sourceEndByte: s.sourceStartByte + Buffer.byteLength(s.text),
      firstLine: s.firstLine, lastLine: s.firstLine + s.text.split("\n").length - 1,
      rawText: s.text, rawTextSha256: s.fixtureTextSha256 };
  }
  return { name, ids, fee, network: "Visa", capturedDate: title.capturedAt.slice(0,10),
    sources: [title.url, columns.url, price.url],
    evidence: {
      name: [pin(title,"Exact product identity"), ...local ? [] : [pin(apply,"Application invitation only")]],
      network: [pin(network, "Issuer names Visa on product page")],
      annualFee: [pin(price,"Annual membership AED","inclusive"), pin(header,"Tariff columns"),
        pin(scope,"Profit-based pricing"), pin(boundary,"Exclude fee-based pricing"),
        pin(columns,"Named KFS columns"),pin(amounts,"Annual fee row AED","inclusive"),
        pin(kvat,"KFS VAT basis","inclusive"),pin(vat,"Tariff VAT basis","inclusive")],
    } };
}
