import { createHash } from "node:crypto";

// Citi publishes US dates in teaser headers. Only parse the exact scoped
// headline pin; do not carry terms between adjacent cards on the same page.
export const source = "https://www.citibank.ae/credit-cards/promotions";

// 2027-01-01: GET above, h3.cmp-teaser__title through first closing ul.
// sha = SHA-256 of the post-heading text including the modal, tags to
// spaces, HTML entities decoded (curly apostrophe), whitespace collapsed.
export const pins = [
  {
    "slug": "citi-img-worlds-general-admission",
    "title": "IMG Theme Park",
    "line": 3523,
    "pin": "30% discount on General Admission Tickets calculated at the rack rate (1+4 Family Members). Expires On: 01/10/2027",
    "id": "teaser-50110e1ad9-cta-919313eb10-modal",
    "sha": "a83ce7cce9045f5a084602dca8b0e1a1943b46191a93d1e001e42da87747b2a7"
  },
  {
    "slug": "citi-kidzania-standard-tickets",
    "title": "KidZania Dubai and KidZania Abu Dhabi",
    "line": 4238,
    "pin": "20% discount on Standard Ticket : Toddler, Economy and Adult. Expires On: 12/31/2027",
    "id": "teaser-963e61548d-cta-3f8fea114a-modal",
    "sha": "2110d5f432bf1da288e048e0a6c3a10e100468ebb3213f7f9f908920c5f2fef6"
  },
  {
    "slug": "citi-dubai-ice-rink-admission",
    "title": "Dubai Ice Rink",
    "line": 4309,
    "pin": "20% discount on admission ticket. Expires On: 12/31/2027",
    "id": "teaser-9ad839ff6d-cta-115ce625ec-modal",
    "sha": "088d5feaddff1a3758e98caa66bf7bfdb00225b21ea4f6026f051208f61dd0dd"
  }
];

export function parseAttraction(pin) {
  const match = /^(\d{1,2})% discount on ([^.]+)\. Expires On: (\d{2})\/(\d{2})\/(\d{4})$/.exec(pin);
  if (!match) throw new Error("Invalid Citi offer pin");
  const [, discount, ticket, month, day, year] = match;
  const expiresOn = [year, month, day].join("-");
  const end = new Date(expiresOn + "T00:00:00Z");
  if (!Number(discount) || !Number.isFinite(end.getTime()) || end.toISOString().slice(0, 10) !== expiresOn)
    throw new Error("Invalid Citi discount or date");
  const deadline = end.toLocaleDateString("en-GB", {dateStyle: "long", timeZone: "UTC"});
  return { discount, ticket, expiresOn, deadline };
}

// Optional read-only replay against a freshly downloaded public page. Any
// substantive change to the modal requires review, not a silent rollover.
export function verifyAttractions(html) {
  const sections = html.split(/<h3 class="cmp-teaser__title grow">/);
  return pins.map(({ title, pin, id, sha }) => {
    const candidates = sections.filter(section => section.split("</h3>", 1)[0].trim() === title);
    if (candidates.length !== 1) throw new Error("Missing or repeated Citi teaser: " + title);
    const body = candidates[0].split("</h3>")[1]?.split("</ul>")[0];
    if (!body?.includes('data-modal-target="' + id + '"')) throw new Error("Wrong modal: " + title);
    const terms = body.replace(/<[^>]*>/g, " ").replaceAll("&amp;", "&")
      .replaceAll("&#43;", "+").replaceAll("&#39;", "’").replaceAll("&#64;", "@")
      .trim().replace(/\s+/g, " ");
    if (!terms.startsWith(pin + " ") || createHash("sha256").update(terms).digest("hex") !== sha)
      throw new Error("Recheck terms: " + title);
    return { title, ...parseAttraction(pin) };
  });
}
