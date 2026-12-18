import { createHash } from "node:crypto";
import { parseSourceNumber, SOURCE_NUMBER } from "./_lib.ts";
import {
  ADIB_PRODUCTS, ADIB_SOC_COLUMNS, parseAdibSchedule, parseAdibKfs,
  parseAdibStandingTerms, type AdibSource, type AdibSpan,
} from "./_adib-primary.ts";

const sha = (text: string) => createHash("sha256").update(text).digest("hex");
const capture = "671c256008f2b89a0ef81fb69b6db1d2f253857704120a1e12a5504c842863dd";
const platinum = "adib-exceed-visa-platinum";
const infinite = "adib-emirates-skywards-visa-infinite";

// The three 18 December downloads exactly reproduce the issuer PDF bytes
// and full pdftotext -layout reductions already held in the November fixtures.
// Do not re-date those originals or accept a match based on the URL alone.
function checkedPdf(archive: AdibSource[], id: string, check: AdibSource) {
  const rows = archive.filter(s => s.id === id);
  const s = rows[0];
  if (rows.length !== 1 || s.url !== check.url || s.sourceBodySha256 !== check.sourceBodySha256
      || s.firstLine !== 1 || s.firstByte !== 0 || s.sourceTextSha256 !== check.sourceTextSha256
      || sha(s.text) !== check.sourceTextSha256
      || Buffer.from(s.text).subarray(check.firstByte, check.firstByte + Buffer.byteLength(check.text)).toString() !== check.text
      || s.text.split("\n").slice(check.firstLine - 1, check.firstLine - 1 + check.text.split("\n").length).join("\n").trim() !== check.text) return null;
  return { ...s, capturedAt: check.capturedAt };
}

function excerpt(s: AdibSource): AdibSpan {
  return { sourceUrl: s.url, capturedAt: s.capturedAt, sourceBodySha256: s.sourceBodySha256,
    sourceTextSha256: s.sourceTextSha256, representation: s.representation,
    startByte: s.firstByte, endByte: s.firstByte + Buffer.byteLength(s.text), firstLine: s.firstLine,
    lastLine: s.firstLine + s.text.split("\n").length - 1, rawText: s.text, rawTextSha256: s.fixtureTextSha256 };
}

const labels: Record<string, string> = {
  local: "Qualifying purchases in the UAE",
  "international-excluding-eea": "Non-AED purchases outside the UAE and the European Economic Area",
  eea: "Non-AED purchases in the European Economic Area",
  carrier: "Emirates and flydubai direct sales channels",
  "specific-merchants": "Specific merchants, including supermarkets, fuel and education",
};

export function parseAdibTier(input: AdibSource[], archive: AdibSource[], slug: string) {
  if (![platinum, infinite].includes(slug) || sha(JSON.stringify(input)) !== capture) return null;
  const [exName, cta, exIslamic, exFee, skyName, staff, skyIslamic, skyFee, family, fastTrack, socCheck, kfsCheck, termsCheck] = input;
  const tariff = checkedPdf(archive, "adib-soc", socCheck);
  const facts = checkedPdf(archive, "adib-kfs", kfsCheck);
  if (!tariff || !facts) return null;
  const soc = parseAdibSchedule(tariff), kfs = parseAdibKfs(facts);
  if (!soc || !kfs || soc.vatRate !== kfs.vatRate) return null;
  const gold = slug === infinite;
  const alias = gold ? "adib-skywards-visa-infinite" : platinum;
  const { socIndex, kfsIndex } = ADIB_PRODUCTS[alias];
  const column = ADIB_SOC_COLUMNS[socIndex];
  const standard = soc.feeCells[socIndex], fact = kfs.feeCells[kfsIndex];
  const title = gold ? skyName : exName;
  const issuer = gold ? "ADIB Emirates Skywards Visa Infinite Card" : "ADIB Exceed Visa Platinum Covered Card";
  const name = issuer + (gold ? " (Gold fast-track option)" : "");
  const islamic = gold ? skyIslamic : exIslamic;
  if (title.text !== '<h1 class="h1">' + issuer + "</h1>" || !islamic.text.includes("Islamic finance principles")) return null;
  const pin = (s: AdibSpan, unit: string, vatTreatment = "not-applicable") => ({
    parserId: "adib/covered-tier-recheck/v1", productScope: name, unit, vatTreatment,
    sourceUrl: s.sourceUrl, capturedAt: s.capturedAt, sourceTextSha256: s.sourceTextSha256,
    sourceBodySha256: s.sourceBodySha256, captureMethod: "public-http-reader",
    sourceRepresentation: s.representation === "pdftotext-layout" ? "pdftotext-layout" : "http-decoded-response-body",
    sourceExtraction: s.representation, sourceStartByte: s.startByte, sourceEndByte: s.endByte,
    firstLine: s.firstLine, lastLine: s.lastLine, rawText: s.rawText, rawTextSha256: s.rawTextSha256,
  });
  const gross = (amount: number) => Math.round(amount * (100 + soc.vatRate)) / 100;
  const ids = [title.id, islamic.id, socCheck.id, kfsCheck.id, tariff.id, facts.id];
  const sources = [title.url, facts.url, tariff.url];
  const unit = "Primary annual fee in AED before VAT; apply both documents’ VAT rule once";
  const evidence: Record<string, ReturnType<typeof pin>[]> = {
    annualFee: [pin(standard.evidence, unit, "exclusive"), pin(fact.evidence, unit, "exclusive"),
      pin(soc.headerEvidence, "Tariff column"), pin(fact.headerEvidence, "Key Facts Statement column")],
    vatPolicy: [soc.vatEvidence, kfs.vatEvidence, kfs.exclusiveEvidence].map(s => pin(s, "VAT added to annual fee", "exclusive")),
    network: [pin(excerpt(title), "Issuer’s Visa tier")],
    sharia: [pin(excerpt(islamic), "Issuer-described Islamic covered card")],
  };
  const common = { name, ids, sources, evidence, capturedDate: title.capturedAt.slice(0, 10) };
  if (!gold) {
    const fee = parseSourceNumber(standard.raw);
    const detail = /^<li>Covered Card Annual Fee - (\d+)<\/li>$/.exec(exFee.text);
    if (column !== "ADIB Exceed Visa Platinum Card (23)" || !soc.discontinuedEvidence.rawText.includes("Discontinued for new customers")
        || !cta.text.includes("Apply Now") || !detail || fee === null || fee <= 0
        || fee !== fact.value || fee !== parseSourceNumber(detail[1])) return null;
    evidence.annualFee.push(pin(excerpt(exFee), "Tier detail cross-check"));
    evidence.applicationAvailability = [pin(soc.discontinuedEvidence, "Not for new customers; no effective closure date"),
      pin(excerpt(cta), "Contradictory call to action; not evidence of availability")];
    ids.push(exFee.id, cta.id);
    return { ...common, fee: gross(fee), historical: true };
  }
  const terms = checkedPdf(archive, "adib-terms-v31", termsCheck);
  if (!terms || column !== "ADIB Emirates Skywards Infinite Card") return null;
  const rates = parseAdibStandingTerms(terms, alias);
  if (!rates || rates.observations.length !== Object.keys(labels).length) return null;
  const price = "(" + SOURCE_NUMBER + ")";
  const pair = new RegExp("^" + price + "/" + price + "\\*$").exec(standard.raw);
  const kfsPair = new RegExp("^⃃ " + price + "/ " + price + "\\*$").exec(fact.raw);
  const socNote = /\* ⃃ (\d+) with fast track to Gold tier \/ ⃃ (\d+) without fast track to Gold tier$/.exec(socCheck.text);
  const kfsNote = /^\* ⃃ (\d+) - without fast track to Gold tier \/ ⃃ (\d+) - with fast track to Gold tier$/.exec(kfsCheck.text);
  const detail = /Covered Card Annual Fee:[\s\S]*?AED (\d+) \(with Fast-track to Gold tier\)[\s\S]*?AED (\d+) \(without Fast-track to Gold tier\)/.exec(skyFee.text);
  const listed = new RegExp("Annual Fee:.*AED</span></i>" + price + "</strong>").exec(family.text);
  if (!pair || !kfsPair || !socNote || !kfsNote || !detail || !listed
      || !family.text.includes("Emirates Skywards Visa Infinite Card")
      || !fastTrack.text.includes("Fast track to Emirates Skywards Gold")
      || !staff.text.includes("Employees of Emirates Airlines are not eligible")) return null;
  const base = parseSourceNumber(pair[1]), higher = parseSourceNumber(pair[2]);
  if (!base || !higher || base >= higher ||
      [kfsPair[1], socNote[2], kfsNote[1], detail[2]].some(s => parseSourceNumber(s) !== base)
      || [kfsPair[2], socNote[1], kfsNote[2], detail[1], listed[1]].some(s => parseSourceNumber(s) !== higher)) return null;
  const qualification = new RegExp("minimum USD " + price + " or equivalent in AED with Emirates within twelve \\((\\d+)\\) months from the initial Card issuance date and thereafter within twelve \\(\\2\\) months from each Card anniversary date").exec(termsCheck.text.replace(/\s+/g, " "));
  if (!qualification) return null;
  const spendUSD = parseSourceNumber(qualification[1]), months = parseSourceNumber(qualification[2]);
  if (!spendUSD || !months) return null;
  evidence.annualFee.push(...[socCheck, kfsCheck, skyFee, family, fastTrack].map(s => pin(excerpt(s), "Fast-track and alternative price scope")));
  evidence.gold = [pin(excerpt(termsCheck), "Emirates qualifying spend in USD or AED equivalent, issuance and anniversary windows"),
    pin(excerpt(staff), "Emirates Airlines employee exclusion")];
  const rows = [];
  for (const row of rates.observations) {
    const key = row.field.replace(/^rewards\./, "");
    if (!labels[key] || !row.denominator || row.denominatorCurrency !== "AED" || row.unit !== "Skywards Miles") return null;
    evidence["scopedEarnRates." + key] = row.evidence.map(s => pin(s, row.unit + " per AED " + row.denominator));
    rows.push({ key, label: labels[key], unit: row.unit, value: row.value, bound: row.bound,
      denominator: { amount: row.denominator, currency: row.denominatorCurrency },
      scope: "Qualifying purchases only. Merchant category, payment status and card limit apply." });
  }
  evidence.earnRates = [pin(rates.conditions[0], "Qualifying expenditure and specific merchant definitions")];
  ids.push(staff.id, skyFee.id, family.id, fastTrack.id, termsCheck.id, terms.id);
  sources.push(family.url, terms.url);
  return { ...common, fee: gross(higher), historical: false, alternative: gross(base), spendUSD, months, rows };
}
