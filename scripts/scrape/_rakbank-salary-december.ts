import { createHash } from "node:crypto";
import { SOURCE_NUMBER, parseSourceNumber } from "./_lib.ts";

// Exact December conventional edition. No generic marketing, November, draw,
// Elite or RAKislamic documents can supply these figures.
const SOURCE = "https://www.rakbank.ae/globalassets/rakbank/all-pdfs/001---campaign/salary-transfer-cash-reward-promotion-terms-and-conditions-dec-2026.pdf";
const PDF_SHA = "9a0edbeac718f583ab93e9bf469938795add1fce6bb6ccf7427a12e5e460373b";
const LAYOUT_SHA = "9b1de38ec116ff9de574e1abb9598d2b2515f0e0fc311a5f65425c5ecb761fe1";
const EXCERPT_SHA = "9463aad5878a0ac83c0949f09820c59621036655bc54270976b4dcec1c9f390a";
const ID = "rakbank-dec-2026";
const MONEY = `(${SOURCE_NUMBER})`;
const MONTHS = "January February March April May June July August September October November December".split(" ");

type Receipt = {
  id: string;
  sourceUrl: string;
  verifiedDate: string;
  pdfSha256: string;
  layoutTextSha256: string;
  excerpts: ReadonlyArray<{ line: number; text: string }>;
};

function mustMatch(input: string, re: RegExp): RegExpMatchArray {
  const match = input.match(re);
  if (!match) throw new Error("Unexpected RAKBANK December source fragment");
  return match;
}

function integer(token: string): number {
  const value = parseSourceNumber(token);
  if (value === null || !Number.isSafeInteger(value) || value <= 0) throw new Error("Invalid issuer amount");
  return value;
}

function sourceDate(day: string, label: string, year: string): string {
  const month = MONTHS.indexOf(label);
  const dayNumber = integer(day);
  const value = new Date(Date.UTC(integer(year), month, dayNumber));
  if (month < 0 || value.getUTCMonth() !== month || value.getUTCDate() !== dayNumber) throw new Error("Invalid issuer date");
  return value.toISOString().slice(0, 10);
}

function verifyBilingualBand(range: string, cashEnglish: string, cashArabic: string, rangeArabic: string) {
  const [, low, high] = mustMatch(range, new RegExp(`^D ${MONEY}(?: to D ${MONEY}| and above)$`));
  const reward = integer(mustMatch(cashEnglish, new RegExp(`^D ${MONEY}$`))[1]);
  const minSalary = integer(low);
  const maxSalary = high ? integer(high) : null;
  // Poppler preserves the numerals, but may order RTL cells either way.
  const arabicBounds = [...rangeArabic.matchAll(new RegExp(SOURCE_NUMBER, "g"))].map((m) => integer(m[0])).sort((a, b) => a - b);
  const expected = maxSalary === null ? [minSalary] : [minSalary, maxSalary];
  if (arabicBounds.join("|") !== expected.join("|") ||
    integer(mustMatch(cashArabic, new RegExp(`^D ${MONEY}$`))[1]) !== reward) {
    throw new Error("Bilingual salary bands disagree");
  }
  return { minSalary, maxSalary, rewardAmount: reward, rewardType: "cash" as const, monthsToPayout: null };
}

export function parseRakbankDecemberSalary(receipt: Receipt) {
  try {
    if (receipt.id !== ID || receipt.sourceUrl !== SOURCE || receipt.verifiedDate !== "2026-12-05" ||
      receipt.pdfSha256 !== PDF_SHA || receipt.layoutTextSha256 !== LAYOUT_SHA ||
      createHash("sha256").update(JSON.stringify(receipt.excerpts)).digest("hex") !== EXCERPT_SHA) return null;
    const lines = new Map(receipt.excerpts.map(({ line, text }) => [line, text]));
    const at = (line: number) => lines.get(line) ?? "";
    const [, d1, m1, y1, d2, m2, y2] = mustMatch(`${at(7)} ${at(8)}`,
      /^(\d{1,2})(?:st|nd|rd|th) ([A-Za-z]+) (\d{4}) to (\d{1,2})(?:st|nd|rd|th) ([A-Za-z]+) (\d{4}) \(both dates inclusive\)$/);
    mustMatch(at(24), /^individual conventional AED$/);
    mustMatch(at(30), /^RAKempower Payroll solutions or RAKmore\.$/);
    mustMatch(at(86), /^lowest salary$/);
    mustMatch(at(91), /^whichever is later\.$/);
    const [lowRange, lowRangeArabic] = at(72).split(" | ");
    const [lowRewardEnglish, lowRewardArabic] = at(74).split(" | ");
    const salaryBands = [
      verifyBilingualBand(lowRange, lowRewardEnglish, lowRewardArabic, lowRangeArabic),
      ...[78, 80, 82].map((line) => {
        const [range, rewardEnglish, rewardArabic, rangeArabic] = at(line).split(" | ");
        return verifyBilingualBand(range, rewardEnglish, rewardArabic, rangeArabic);
      }),
    ];
    if (salaryBands[0].minSalary !== integer(at(29)) || salaryBands[1].minSalary !== integer(at(28)) ||
      salaryBands.at(-1)?.rewardAmount !== integer(mustMatch(at(94), new RegExp(`^D ${MONEY}$`))[1])) return null;
    return {
      id: ID, sourceUrl: SOURCE, lastVerified: receipt.verifiedDate, validFrom: sourceDate(d1, m1, y1), validUntil: sourceDate(d2, m2, y2),
      tenureMonths: integer(mustMatch(at(27), /^(\d+) consecutive months’ salary$/)[1]),
      firstSalaryDaysForNew: integer(mustMatch(at(32), /^within (\d+)$/)[1]),
      payoutDays: integer(mustMatch(at(89), /^(\d+) days$/)[1]),
      disputeDays: integer(mustMatch(at(108), /^(\d+) calendar days$/)[1]),
      salaryBands,
    };
  } catch {
    return null;
  }
}
