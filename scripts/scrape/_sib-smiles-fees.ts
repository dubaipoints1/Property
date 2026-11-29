import { createHash } from "node:crypto";

export const SIB_SMILES_KFS = "https://www.sib.ae/docs/default-source/default-document-library/key-facts---smiles-june-20265c2925f3320643ad82df90046a89a124.pdf?sfvrsn=253bb4e8_14";
export const SIB_SMILES_PROFILES = [
  {
    "key": "titanium",
    "slug": "sharjah-islamic-bank-smiles-titanium-mastercard",
    "heading": "Smiles Titanium Mastercard",
    "productUrl": "https://www.sib.ae/en/SmilesTitanium",
    "tariffUrl": "https://www.sib.ae/docs/default-source/default-document-library/smiles-titanium-tariff_2024.pdf?sfvrsn=7c62f4bb_7",
    "label": "Smiles Titanium Tariff"
  },
  {
    "key": "world",
    "slug": "sharjah-islamic-bank-smiles-world-mastercard",
    "heading": "Smiles World Mastercard",
    "productUrl": "https://www.sib.ae/en/SmilesWorld",
    "tariffUrl": "https://www.sib.ae/docs/default-source/default-document-library/smiles-world-tariff_2024.pdf?sfvrsn=7c92c5f8_7",
    "label": "Smiles World Tariff"
  }
] as const;
const pdfIds = ["smiles-annual-columns", "smiles-kfs-vat", "smiles-world-excellence"] as const;
const pins = [
  {
    "id": "sib-smiles-titanium-product",
    "url": "https://www.sib.ae/en/SmilesTitanium",
    "capturedAt": "2026-11-29T11:51:06.820Z",
    "representation": "visible-main-dom-and-accessibility-snapshot",
    "sourceScope": "Bounded live product H2 and two visible document link labels and hrefs; no form or raw HTML",
    "fixtureIsCompleteSource": false,
    "sourceBodySha256": null,
    "sourceTextSha256": "86278c35e78c67bb5d16af6e1006055ed49b4bd34b3fc6761e4fa562aca6fdd6",
    "sourceSnapshotSha256": "86278c35e78c67bb5d16af6e1006055ed49b4bd34b3fc6761e4fa562aca6fdd6",
    "fixtureTextSha256": "86278c35e78c67bb5d16af6e1006055ed49b4bd34b3fc6761e4fa562aca6fdd6",
    "firstLine": 1,
    "lastLine": 3
  },
  {
    "id": "sib-smiles-world-product",
    "url": "https://www.sib.ae/en/SmilesWorld",
    "capturedAt": "2026-11-29T11:51:06.820Z",
    "representation": "visible-main-dom-and-accessibility-snapshot",
    "sourceScope": "Bounded live product H2 and two visible document link labels and hrefs; no form or raw HTML",
    "fixtureIsCompleteSource": false,
    "sourceBodySha256": null,
    "sourceTextSha256": "517b8e1f11b72639a8fa55c87ea90883d29e2ccd17192ea2c98d9d4c7fee70d3",
    "sourceSnapshotSha256": "517b8e1f11b72639a8fa55c87ea90883d29e2ccd17192ea2c98d9d4c7fee70d3",
    "fixtureTextSha256": "517b8e1f11b72639a8fa55c87ea90883d29e2ccd17192ea2c98d9d4c7fee70d3",
    "firstLine": 1,
    "lastLine": 3
  },
  {
    "id": "smiles-annual-columns",
    "url": "https://www.sib.ae/docs/default-source/default-document-library/key-facts---smiles-june-20265c2925f3320643ad82df90046a89a124.pdf?sfvrsn=253bb4e8_14",
    "capturedAt": "2026-11-29T11:48:05.000Z",
    "representation": "pypdf-layout",
    "sourceScope": "PDF p. 2, pypdf 6.21.4 layout, exact English left portion only",
    "fixtureIsCompleteSource": false,
    "sourceBodyBytes": 2631546,
    "sourceBodySha256": "17063a9ce60e9726d0a9b574f010cdc88831439b7ce4aa6bb7f34dc63183bf33",
    "sourceTextSha256": "1aa075799390ff47427b7c60a8d43285d5efe73dca613d63df06be7b932a5525",
    "fixtureTextSha256": "3d2fa529e8ffa91ff380bfdb1fe7e866725b3e5ccc8b9aecbe78cffed684449f",
    "firstLine": 3,
    "lastLine": 4
  },
  {
    "id": "smiles-kfs-vat",
    "url": "https://www.sib.ae/docs/default-source/default-document-library/key-facts---smiles-june-20265c2925f3320643ad82df90046a89a124.pdf?sfvrsn=253bb4e8_14",
    "capturedAt": "2026-11-29T11:48:05.000Z",
    "representation": "pypdf-layout",
    "sourceScope": "PDF p. 2, pypdf 6.21.4 layout, exact English left portion only",
    "fixtureIsCompleteSource": false,
    "sourceBodyBytes": 2631546,
    "sourceBodySha256": "17063a9ce60e9726d0a9b574f010cdc88831439b7ce4aa6bb7f34dc63183bf33",
    "sourceTextSha256": "1aa075799390ff47427b7c60a8d43285d5efe73dca613d63df06be7b932a5525",
    "fixtureTextSha256": "aa15801af6a9b77a2c6dcb7839ddb3e68323aa894d31298a22d892af44bc0aa5",
    "firstLine": 32,
    "lastLine": 32
  },
  {
    "id": "smiles-world-excellence",
    "url": "https://www.sib.ae/docs/default-source/default-document-library/key-facts---smiles-june-20265c2925f3320643ad82df90046a89a124.pdf?sfvrsn=253bb4e8_14",
    "capturedAt": "2026-11-29T11:48:05.000Z",
    "representation": "pypdf-layout",
    "sourceScope": "PDF p. 2, pypdf 6.21.4 layout, exact English left portion only",
    "fixtureIsCompleteSource": false,
    "sourceBodyBytes": 2631546,
    "sourceBodySha256": "17063a9ce60e9726d0a9b574f010cdc88831439b7ce4aa6bb7f34dc63183bf33",
    "sourceTextSha256": "1aa075799390ff47427b7c60a8d43285d5efe73dca613d63df06be7b932a5525",
    "fixtureTextSha256": "ca2ac95795541272b499e512bc346a47a5f4f347e54ed90cb25e1c62287d8ee1",
    "firstLine": 34,
    "lastLine": 34
  }
] as const;
type Pin = (typeof pins)[number];
export type SibSmilesSource = Omit<Pin, "text"> & { text: string };
const sha = (text: string) => createHash("sha256").update(text).digest("hex");

export function parseSibSmilesFees(sources: readonly SibSmilesSource[], slug: string) {
  const profile = SIB_SMILES_PROFILES.find(x => x.slug === slug);
  if (!profile || sources.length !== 4) return null;
  const ids = ["sib-smiles-" + profile.key + "-product", ...pdfIds];
  const exact = (id: string) => {
    const rows = sources.filter(x => x.id === id);
    const row = rows[0];
    const expected = pins.find(x => x.id === id);
    if (rows.length !== 1 || !row || !expected || typeof row.text !== "string"
      || row.text.split("\n").length !== expected.lastLine - expected.firstLine + 1
      || sha(row.text) !== expected.fixtureTextSha256
      || Object.keys(row).length !== Object.keys(expected).length + 1
      || Object.entries(expected).some(([key, value]) => (row as unknown as Record<string, unknown>)[key] !== value)) return null;
    return row;
  };
  const product = exact(ids[0]), table = exact(pdfIds[0]), vat = exact(pdfIds[1]), excellence = exact(pdfIds[2]);
  if (!product || !table || !vat || !excellence) return null;
  const productLines = product.text.split("\n");
  if (productLines[0] !== "heading: " + profile.heading
    || productLines[1] !== "Smiles Card - Key Facts: " + SIB_SMILES_KFS
    || productLines[2] !== profile.label + ": " + profile.tariffUrl) return null;

  const [head, body] = table.text.split("\n").map(line => line.trim().split(/ {2,}/));
  if (head.join("|") !== "World Elite|World|Titanium" || body.length !== 4 || body[0] !== "Annual fee"
    || !/^AED \d+\.\d{2}\(2\)$/.test(body[1]) || body[3] !== "Free"
    || vat.text.trim().replace(/ +/g, " ") !== "1 Charges are VAT inclusive"
    || excellence.text.trim().replace(/ +/g, " ") !== "3 No annual fee for Excellence Banking Cardholders") return null;
  const world = body[2].match(/^AED ([1-9]\d*)\(3\)$/);
  if (!world || !Number.isSafeInteger(Number(world[1]))) return null;

  const name = "Sharjah Islamic Bank " + profile.heading + " Covered Card";
  const evidence = (x: SibSmilesSource, unit: string, vatTreatment: "inclusive" | "not-applicable") => ({
    parserId: "sib/smiles-kfs-primary-annual/v1",
    productScope: name, unit, vatTreatment, sourceUrl: x.url, capturedAt: x.capturedAt,
    sourceTextSha256: x.sourceTextSha256, sourceBodySha256: x.sourceBodySha256, sourceScope: x.sourceScope,
    sourceRepresentation: x.representation, captureMethod: "normal-public-browser-ui" as const,
    ...("sourceSnapshotSha256" in x ? { sourceSnapshotSha256: x.sourceSnapshotSha256 } : { sourceExtraction: "pypdf-layout" as const }),
    firstLine: x.firstLine, lastLine: x.lastLine, rawText: x.text, rawTextSha256: x.fixtureTextSha256,
  });
  return {
    name, network: "Mastercard" as const, annualFee: profile.key === "world" ? Number(world[1]) : 0, vatPolicy: "inclusive" as const,
    annualFeeWaiver: profile.key === "world" ? "Annual fee waived for Excellence Banking cardholders." : null,
    sources: [profile.productUrl, SIB_SMILES_KFS, profile.tariffUrl],
    sourceFixtureIds: ids,
    evidence: {
      name: [evidence(product, "Named product heading and linked KFS", "not-applicable")],
      network: [evidence(product, "Named Mastercard product", "not-applicable")],
      annualFee: [evidence(product, "Issuer links this product to the exact KFS", "not-applicable"),
        evidence(table, "Named primary annual-fee column in AED", "inclusive"), evidence(vat, "VAT basis", "inclusive")],
      vatPolicy: [evidence(vat, "VAT basis", "inclusive")],
      ...(profile.key === "world" ? { annualFeeWaiver: [evidence(table, "World footnote (3), not Elite footnote (2)", "inclusive"),
        evidence(excellence, "Excellence Banking only", "inclusive")] } : {}),
    },
  };
}
