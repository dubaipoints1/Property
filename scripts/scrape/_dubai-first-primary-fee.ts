import { createHash } from "node:crypto";

const site = "https://www.dubaifirst.com";
const docs = site + "/-/media/fab-uds/dubaifirst/overview/pdf/terms-and-conditions/";
export const DUBAI_FIRST_LEGAL = site + "/en-ae/terms-and-conditions-consolidated";
export const DUBAI_FIRST_KFS = docs + "dubai-first-credit-cards-kfs-sep2024.pdf?view=1";
export const DUBAI_FIRST_TARIFF = docs + "fees-and-charges.pdf?view=1";
export const DUBAI_FIRST_CARDS = {
  "dubai-first-cashback": {
    name: "Dubai First Cashback Credit Card", path: "/en-ae/cashback-credit-card", row: "Cashback Credit Card",
    art: "/-/media/fab-uds/dubaifirst/cashback-card/images/hero-banner/cashback-card.png",
  },
  "dubai-first-low-rate": {
    name: "Dubai First Low-Rate Credit Card", path: "/en-ae/low-rate-credit-card", row: "Low-Rate card",
    art: "/-/media/fab-uds/dubaifirst/low-rate-card/images/low-rate-new/low-rate-card-new.png",
  },
} as const;
type Source = {
  id: string; url: string; representation: "pdftotext-layout" | "http-decoded-response-body";
  capturedAt: string; sourceBodySha256: string; sourceTextSha256: string;
  text: string; fixtureTextSha256: string; firstLine: number; sourceStartByte?: number; sourceScope?: string;
};
const sha = (v: string) => createHash("sha256").update(v).digest("hex");
const hash = /^[a-f0-9]{64}$/;
const ascii = (v: string) => v.replace(/[\u202a-\u202e]/g, "");
const columns = (v: string) => ascii(v).trim().split(/ {3,}/);
export function parseDubaiFirstPrimaryFee(sources: readonly Source[], slug: string) {
  if (!Object.hasOwn(DUBAI_FIRST_CARDS, slug)) return null;
  const p = DUBAI_FIRST_CARDS[slug as keyof typeof DUBAI_FIRST_CARDS];
  const html = "http-decoded-response-body", pdf = "pdftotext-layout", product = site + p.path;
  const prefix = slug === "dubai-first-cashback" ? "cashback" : "low-rate";
  const get = (id: string, url: string, type: Source["representation"]) => {
    const all = sources.filter(x=>x.id===id), s = all[0];
    if (all.length!==1 || s.url!==url || s.representation!==type || !s.text || sha(s.text)!==s.fixtureTextSha256
      || !hash.test(s.sourceBodySha256) || !hash.test(s.sourceTextSha256) || !Number.isSafeInteger(s.firstLine) || s.firstLine<1
      || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(s.capturedAt) || !Number.isFinite(Date.parse(s.capturedAt))) return null;
    return type===html ? s.sourceBodySha256===s.sourceTextSha256 && Number.isSafeInteger(s.sourceStartByte)
      && s.sourceStartByte!>=0 ? s : null : s.sourceStartByte===undefined && s.sourceScope ? s : null;
  };
  const heading=get(prefix+"-heading",product,html), art=get(prefix+"-hero-art",product,html);
  const network=get(prefix+"-network",product,html), app=get(prefix+"-shared-app",product,html);
  const link=get(prefix+"-tariff-link",product,html), owner=get("legal-owner",DUBAI_FIRST_LEGAL,html);
  const kfsLink=get("legal-kfs-link",DUBAI_FIRST_LEGAL,html), kfs=get("kfs-primary",DUBAI_FIRST_KFS,pdf);
  const tariff=get("tariff-primary",DUBAI_FIRST_TARIFF,pdf), vat=get("tariff-vat-note",DUBAI_FIRST_TARIFF,pdf);
  const same = (a: Source, b: Source) => a.url===b.url && a.sourceBodySha256===b.sourceBodySha256
    && a.sourceTextSha256===b.sourceTextSha256 && a.capturedAt===b.capturedAt;
  if (!heading || !art || !network || !app || !link || !owner || !kfsLink || !kfs || !tariff || !vat
    || ![art,network,app,link].every(s=>same(s,heading)) || !same(owner,kfsLink) || !same(tariff,vat)
    || ![kfs,tariff,owner].every(s=>s.capturedAt.slice(0,10)===heading.capturedAt.slice(0,10))
    || heading.text !== '<h1 class="hbcc-desc-title">'+p.name+'</h1>'
    || !art.text.startsWith('<img class="hbcc-image"') || !art.text.includes('src="'+site+p.art+'?')
    || Math.abs(art.sourceStartByte!-heading.sourceStartByte!)>3400
    || network.text !== "Mastercard Travel Pass app."
    || app.text !== '<h2 class="richText richTextCss header">Apply for your Dubai First Card instantly on the Dubai First Mobile app.</h2>'
    || !link.text.includes('href="'+DUBAI_FIRST_TARIFF+'"')
    || owner.text !== "Dubai First is a trademark owned by First Abu Dhabi Bank PJSC."
    || !kfsLink.text.includes('href="'+DUBAI_FIRST_KFS+'"')
    || !vat.text.includes("1. Above fees and charges are exclusive of VAT.")
    || kfs.firstLine!==9 || tariff.firstLine!==1 || vat.firstLine!==124) return null;

  const k=kfs.text.split("\n"), t=ascii(tariff.text).split("\n");
  if (!k[0].includes("Primary Card") || !k[1].includes("Annual Fee (AED) (excluding") || !k[2].includes("VAT)")
    // Poppler places the closing parenthesis at the start of this bilingual line.
    || t[0]!==")Credit Card Services and Price Guide (exclusive of VAT"
    || columns(t[2])[0]!=="Primary Card" || columns(t[4])[0]!=="Annual Fee") return null;
  const ki=k.findIndex(line=>columns(line)[0]===p.row);
  const ti=t.findIndex(line=>line===p.row);
  if (ki<0 || ti<0 || k.filter(line=>columns(line)[0]===p.row).length!==1 || t.filter(line=>line===p.row).length!==1) return null;
  const krow=columns(k[ki]), trow=columns(t[ti+1]??"");
  if (krow.length!==3 || trow.length!==3) return null;
  const kfee = krow[1]==="Free" ? 0 : /^[1-9][0-9]*$/.test(krow[1]) ? Number(krow[1]) : NaN;
  const tfee = trow[0]==="0" ? 0 : /^D [1-9][0-9]*$/.test(trow[0]) ? Number(trow[0].slice(2)) : NaN;
  if (!Number.isSafeInteger(kfee) || kfee!==tfee) return null;

  const pin=(s: Source, unit: string, vatTreatment: "exclusive"|"not-applicable")=>({
    parserId:"fab/dubai-first-standard-primary/v1", productScope:p.name, unit, vatTreatment,
    sourceUrl:s.url, capturedAt:s.capturedAt, sourceBodySha256:s.sourceBodySha256, sourceTextSha256:s.sourceTextSha256,
    sourceRepresentation:s.representation, captureMethod:"public-http-reader",
    ...(s.sourceStartByte===undefined ? {sourceExtraction:pdf,sourceScope:s.sourceScope} :
      {sourceExtraction:"http-decoded-html-excerpt",sourceStartByte:s.sourceStartByte,sourceEndByte:s.sourceStartByte+Buffer.byteLength(s.text)}),
    firstLine:s.firstLine,lastLine:s.firstLine+s.text.split("\n").length-1,rawText:s.text,rawTextSha256:s.fixtureTextSha256,
  });
  return { name:p.name, network:"Mastercard" as const, annualFee:kfee, vatPolicy:"exclusive" as const,
    productUrl:product, kfsUrl:DUBAI_FIRST_KFS, capturedDate:heading.capturedAt.slice(0,10),
    sources:[product,DUBAI_FIRST_KFS,DUBAI_FIRST_TARIFF,DUBAI_FIRST_LEGAL],
    sourceFixtureIds:[heading,art,network,app,link,owner,kfsLink,kfs,tariff,vat].map(s=>s.id),
    evidence:{
      name:[pin(heading,"Named product","not-applicable"),pin(owner,"First Abu Dhabi Bank trademark","not-applicable")],
      network:[pin(art,"Exact named-product artwork with Mastercard mark, inspected separately","not-applicable"),
        pin(network,"Issuer product page names Mastercard Travel Pass","not-applicable")],
      annualFee:[pin(kfsLink,"Exact linked issuer KFS","not-applicable"),pin(link,"Named product links this fee tariff","not-applicable"),
        pin(kfs,"Exact standard primary annual fee column (exclude supplementary and other Low-Rate variants)","exclusive"),
        pin(tariff,"Exact standard primary annual fee row; not an account quote","exclusive")],
      vatPolicy:[pin(vat,"Issuer tariff excludes VAT","exclusive")],
    },
  };
}
