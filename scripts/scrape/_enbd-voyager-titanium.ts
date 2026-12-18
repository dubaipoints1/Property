// Offline replay only. The digest covers the ordered issuer excerpts, their URLs,
// document/snapshot identities, capture dates and line ranges. A new edition,
// even when its visible values agree, needs a fresh review before replay.
import { createHash } from "node:crypto";
import { parseSourceNumber, SOURCE_NUMBER } from "./_lib.ts";

const products = {
  "emirates-nbd-voyager-world-elite": {
    key: "elite", heading: "Voyager World Elite Credit Card",
    digest: "4bba402a51f2ae603a6356da0b23468efa6f21defc9bbb9978edeb8d13272b94",
  },
  "emirates-nbd-mastercard-titanium": {
    key: "titanium", heading: "Mastercard Titanium Credit Card",
    digest: "0f5e9d1b2994587c708f50185af32ec1ca8520b15b77011d9d6cc32f5746ba45",
  },
} as const;

type Source = {
  id: string; url: string; text: string; capturedAt: string; sourceScope: string;
  firstLine: number; lastLine: number; sourceBodySha256: string | null;
  sourceTextSha256: string; fixtureTextSha256: string;
};

const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const compact = (s: string) => s.trim().replace(/\s+/g, " ");
const amount = (s: string, regex: RegExp, group = 1) => parseSourceNumber(s.match(regex)?.[group] ?? "");
const n = "(" + SOURCE_NUMBER + ")";
const salaryPattern = new RegExp("^Minimum [Ss]alary:? AED " + n + "$");
const kfsHead = "Priority Banking Infinite Voyager World Elite Voyager World Etihad Guest Limitless/Elevate dnata World Skywards Signature SHARE Signature Etihad Guest Inspire Darna Signature";

function evidencePin(s: Source, productScope: string, unit: string, vatTreatment: "inclusive" | "not-applicable") {
  return {
    parserId: "enbd/voyager-titanium/v1", productScope, unit, vatTreatment,
    sourceUrl: s.url, capturedAt: s.capturedAt, sourceScope: s.sourceScope,
    sourceBodySha256: s.sourceBodySha256, sourceTextSha256: s.sourceTextSha256,
    captureMethod: "normal-public-browser-ui" as const,
    ...(s.sourceBodySha256 === null
      ? { sourceRepresentation: "visible-main-dom-and-accessibility-snapshot" as const, sourceSnapshotSha256: s.sourceTextSha256 }
      : { sourceRepresentation: "pypdf-layout" as const, sourceExtraction: "pypdf-layout" as const }),
    firstLine: s.firstLine, lastLine: s.lastLine, rawText: s.text, rawTextSha256: s.fixtureTextSha256,
  };
}

export function parseEnbdVoyagerTitanium(sources: readonly Source[], slug: string) {
  if (!Object.hasOwn(products, slug)) return null;
  const product = products[slug as keyof typeof products];
  const key = product.key, elite = key === "elite";
  const rows = sources.filter(s => s.id.startsWith(key + "-") || /^(guide|kfs)-/.test(s.id));
  if (hash(JSON.stringify(rows)) !== product.digest ||
      rows.some(s => hash(s.text) !== s.fixtureTextSha256 || s.text.split("\n").length !== s.lastLine - s.firstLine + 1)) return null;
  const row = (id: string) => rows.find(s => s.id === id)!;
  const read = (id: string) => compact(row(id).text);
  const name = "Emirates NBD " + product.heading;
  const pin = (id: string, unit: string, vat: "inclusive" | "not-applicable" = "not-applicable") =>
    evidencePin(row(id), name, unit, vat);
  if (read(key + "-name") !== product.heading || read(key + "-apply") !== (elite ? "Apply & Travel More" : "Apply now")) return null;
  const income = amount(read(key + "-income"), salaryPattern);
  const terms = row(key + "-terms").text.split("\n");
  if (!income || amount(terms[elite ? 2 : 0], salaryPattern) !== income) return null;

  const fxFee = amount(read("guide-fx"), new RegExp("^International Transaction Fee " + n + "% of Transaction Amount \\(Purchases in Non-AED/ AED Currency4\\)$"));
  if (!fxFee || amount(read("kfs-fx"), new RegExp("^Foreign currency " + n + "% currency conversion fee ")) !== fxFee ||
      !read("guide-header").includes("(Inclusive of VAT)1 Primary Card Annual Fee3 (AED)") ||
      !read("guide-scheme").includes("in addition to standard processing fee") ||
      !read("guide-scheme").endsWith("This is waived for dnata World Cards.")) return null;
  const evidence: Record<string, ReturnType<typeof evidencePin>[]> = {
    network: [pin(key + "-name", "Named card"), ...(elite ? [pin("elite-network", "Card network")] : [])],
    loyaltyProgram: [pin(key + "-programme", "Programme identity"), pin(key + "-grid", "Issuer reward table")],
    "eligibility.publishedMinMonthlyIncome": [pin(key + "-income", "AED salary floor only, not approval")],
    fxFee: [pin("guide-header", "Fee VAT basis", "inclusive"), pin("guide-fx", "Issuer percentage of transaction amount", "inclusive"),
      pin("guide-scheme", "Separate scheme and acquirer charges"), pin("kfs-fx", "Currency conversion fee and separate network charges")],
  };
  const grid = row(key + "-grid").text.split("\n");
  let fees, rates;
  if (elite) {
    const [heading, values] = row("elite-renew").text.split("\n").map(compact);
    const tokens = values.replace(/^Fee \(AED\) /, "").split(" ");
    const renewal = parseSourceNumber(tokens[1]);
    const tariff = amount(read("elite-tariff"), new RegExp("^Voyager World Elite/Voyager World " + n + "/" + SOURCE_NUMBER + " "));
    if (heading !== "Renewal " + kfsHead || tokens.length !== 9 || !renewal || renewal !== tariff ||
        renewal !== amount(terms[7], new RegExp("^AED " + n + " \\(Second year onwards\\)$")) ||
        read("elite-network") !== "Select your Voyager Mastercard Credit Card") return null;
    // KFS joining and the product's first-year promotion disagree: neither is priced.
    fees = { standardRenewal: renewal };
    evidence.annualFee = [pin("elite-renew", "AED renewal column for World Elite"),
      pin("guide-header", "Fee VAT basis", "inclusive"), pin("elite-tariff", "AED annual fee before any waiver", "inclusive"),
      pin("elite-terms", "Second-year onwards only")];
    evidence.joiningFee = [pin("elite-join", "Conflicting standard joining fee; not used"), pin("elite-terms", "Offer only; not used")];
    if (grid[0] !== "Voyager Miles earned per AED spent:" ||
        grid[2] !== "Type of spends\tVoyager World Elite\tVoyager World") return null;
    const cols = ["Voyager Portal Spends", "Other travel spends", "Retail Spends"].map((label, i) =>
      amount(grid[3+i], new RegExp("^" + label + "\\t" + n + "\\t" + SOURCE_NUMBER + "$")));
    const [portal, travel, retail] = cols;
    if (!portal || !travel || !retail) return null;
    const denominator = { amount: 1, currency: "AED" as const }; // per AED spent
    const unit = "Voyager Miles", bound = "exact" as const;
    rates = [
      { key: "portal", label: "Voyager Travel Portal", value: portal, unit, denominator, bound, scope: "Eligible portal bookings only. The statement cap applies." },
      { key: "travel", label: "Other qualifying travel", value: travel, unit, denominator, bound, scope: "Outside the portal. Merchant classification matters, even for a hotel. Statement cap applies." },
      { key: "retail", label: "Other qualifying retail", value: retail, unit: "Voyager Mile", denominator, bound, scope: "Reduced rates apply to groceries, fuel and other listed categories, including restrictions on European Union and UK spend. Statement cap applies." },
    ];
  } else {
    // The offer, not the shared 'Titanium' tariff. Never promote this to the
    // standard cost: the profile's annual and joining fee gates stay held.
    const offer = row("titanium-offer").text;
    if (terms.slice(4).join("\n") !== offer ||
        offer !== "Exclusive current offer:\nNo joining fees\nNo annual fees" ||
        read("titanium-programme") !== "Mastercard Titanium") return null;
    fees = { advertisedAnnualFee: 0 };
    evidence.annualFee = [pin("titanium-offer", "Advertised waiver only; standard fee held"), pin("titanium-terms", "Offer repeated in requirements")];
    const headline = grid[1].match(new RegExp("^Up to " + n + " point for every AED " + n + " spent$"));
    const general = parseSourceNumber(headline?.[1] ?? ""), base = parseSourceNumber(headline?.[2] ?? "");
    const groceries = amount(grid[2], new RegExp("^" + n + "% points for supermarkets, grocery, insurance and car dealership spends$"));
    const bills = amount(grid[3], new RegExp("^" + n + "% points for fuel, utility, real estate and education spends$"));
    if (!general || !base || !groceries || !bills || !grid[5].startsWith("Plus Points earning cap per statement is applicable.")) return null;
    const reduced = { unit: "percent as Plus Points", denominator: null, bound: "exact" as const, scope: "Eligible purchases in these categories only. Statement cap applies. Not cashback." };
    rates = [
      { key: "general-retail", label: "Qualifying retail", value: general, unit: "Plus Point", denominator: { amount: base, currency: "AED" as const },
        bound: "upper" as const, scope: "Maximum, not a flat rate. Reduced categories and a statement cap apply." },
      { key: "reduced-grocery", label: "Supermarkets, groceries, insurance and car dealers", value: groceries, ...reduced },
      { key: "reduced-bills", label: "Fuel, utilities, real estate and education", value: bills, ...reduced },
    ];
  }
  for (const r of rates) evidence["scopedEarnRates." + r.key] = [pin(key + "-grid", r.unit + " · " + r.label)];
  const productUrl = row(key + "-name").url, kfsUrl = row("kfs-fx").url;
  const urls = [productUrl, kfsUrl, row("guide-header").url, row(elite ? "elite-grid" : "titanium-programme").url];
  if (elite) urls.push("https://cdn.emiratesnbd.com/enbd/files/voyager/voyager_tncs_v2.pdf");
  return { name, productUrl, kfsUrl, sources: urls, network: "Mastercard" as const, fxFee,
    loyaltyProgram: elite ? "Voyager Miles" : "ENBD Plus Points", publishedIncome: income,
    fees, scopedEarnRates: rates, evidence, sourceFixtureIds: rows.map(s => s.id),
    capturedDate: row(key + "-name").capturedAt.slice(0, 10) };
}
