import { strict as assert } from "node:assert";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { getActiveCards, getCardData } from "../../src/lib/cardsData.ts";
import { finderEvidence } from "../../src/lib/finderEvidence.ts";
import { cardHasKnownFeature } from "../../src/lib/cardsDataFormat.ts";
import { cardFinderState, cardJourneyParams } from "../../src/lib/readerJourneyState";
import { eligibleForSalaryFilter } from "../../src/lib/cardSelection";
import { finderEligibilityPrompt, finderReferenceMinimum } from "../../src/scripts/cardFinder.mjs";
import { finderSalaryPins } from "../../src/lib/finderSalaryPins";
import { adcbQualificationSource, adcbRoutePins } from "../../src/lib/adcbQualification";
import { parseMinSalary, parseSourceAED, parseSourceNumber } from "../../scripts/scrape/_lib";
import { cardFeeNeedsReview, compareKnownAnnualFees } from "../../src/lib/cardFeeProvenance";

/**
 * /cards/finder/ renders every card and lets an inline script hide all but
 * the first six. Painting 58 tiles and collapsing to 6 about 160 ms later
 * cost CLS 0.248 at 1280px (2026-09-06 audit, F-027), so the page now
 * server-renders the six the script will choose on a bare URL and starts
 * the rest hidden.
 *
 * That only works while the two agree. These tests pin the agreement: the
 * page's own frontmatter expression, and the client script's ordering and
 * filter, must keep picking the same six.
 */
const SOURCE = readFileSync("src/pages/cards/finder/index.astro", "utf8");

/** The default ranking, written out once here as the reference. */
function defaultSix(): string[] {
  return getActiveCards()
    .filter((card) => card.discontinuedForNewApplicants === undefined && card.eligibility.invitationOnly !== true)
    .map((card) => {
      const evidence = finderEvidence(card);
      return {
        slug: card.slug,
        hasGeneralRate: !evidence.fallbackPending,
        annualFee: evidence.comparableAnnualFee,
      };
    })
    .sort((a, b) => Number(b.hasGeneralRate) - Number(a.hasGeneralRate) || compareKnownAnnualFees(a.annualFee, b.annualFee))
    .slice(0, 6)
    .map((c) => c.slug);
}

test("the default six are six real, distinct cards open without an invitation", () => {
  const six = defaultSix();
  assert.equal(six.length, 6);
  assert.equal(new Set(six).size, 6);
  const active = new Set(
    getActiveCards()
      .filter((c) => c.discontinuedForNewApplicants === undefined && c.eligibility.invitationOnly !== true)
      .map((c) => c.slug),
  );
  for (const slug of six) assert.ok(active.has(slug), `${slug} is not an active card`);
});

test("the page still derives its pre-rendered set the documented way", () => {
  // If any of these move, the SSR set and the client scorer can disagree
  // silently and the layout shift comes back.
  assert.match(SOURCE, /const defaultCandidates = cardsWithBanks\.filter\(/);
  assert.match(SOURCE, /const defaultTopSlugs = defaultCandidates/);
  assert.match(SOURCE, /const defaultRank = new Map\(defaultTopSlugs\.map\(/);
  assert.match(SOURCE, /card\.discontinuedForNewApplicants === undefined/);
  assert.match(SOURCE, /card\.eligibility\.invitationOnly !== true/);
  assert.match(SOURCE, /hasGeneralRate: !evidence\.fallbackPending/);
  assert.match(SOURCE, /Number\(b.hasGeneralRate\) - Number\(a.hasGeneralRate\)/);
  assert.match(SOURCE, /salaryCoverage = cardIndex\.filter\(card => card\.eligibleForSalaryFilter\).length/);
  assert.match(SOURCE, /Only \{salaryCoverage\} of \{allCards.length\}/);
  assert.match(SOURCE, /\.slice\(0, 6\)/);
  assert.match(SOURCE, /hidden=\{defaultCompareSlugs\.length < 2\}\s*>\{defaultCompareSlugs\.length === 3 \? "Compare first 3 matches" : "Compare 2 matches"\}/);
});

function renderFinder(search: string, fixtures = getActiveCards()) {
  const cards = fixtures.map((card) => {
    const evidence = finderEvidence(card);
    return {
      slug: card.slug,
      network: card.network,
      annualFee: evidence.comparableAnnualFee,
      minSalary: card.eligibility.minSalary,
      eligibleForSalaryFilter: eligibleForSalaryFilter(card._provenance, card.eligibility.minSalary),
      eligibilityPrompt: finderEligibilityPrompt(card),
      referenceMinimum: finderReferenceMinimum(card),
      salaryTransferRequired: card.eligibility.salaryTransferRequired,
      invitationOnly: card.eligibility.invitationOnly === true,
      discontinued: card.discontinuedForNewApplicants !== undefined,
      earnRates: evidence.rankRates,
      hasLounge: cardHasKnownFeature(card, "lounge_access"),
      hasStatus: cardHasKnownFeature(card, "status_match"),
      evidence,
    };
  });
  let focused = "";
  const tiles = cards.map(({ slug }) => {
    const parts = {
      "[data-finder-match]": { textContent: "", hidden: true },
      "[data-finder-ranking]": { textContent: "" },
      "[data-finder-filters]": { textContent: "" },
      "[data-finder-checks]": { textContent: "", replaceChildren(...nodes: Array<{ textContent: string }>) {
        this.textContent = nodes.map((node) => node.textContent).join(" ");
      } },
    };
    return { slug, hidden: true, parts, note: parts["[data-finder-match]"], getAttribute: () => slug,
      querySelector: (selector: string) => selector === "h3 a" ? { focus() { focused = slug; } } : parts[selector as keyof typeof parts],
      after(...nodes: {slug: string}[]) {
        const rest = tiles.filter(tile => !nodes.some(n => n.slug === tile.slug));
        const start = rest.findIndex(tile => tile.slug === slug) + 1;
        tiles.splice(0, tiles.length, ...rest.slice(0, start), ...nodes as typeof tiles, ...rest.slice(start));
      } };
  });
  const grid = {
    hidden: false,
    querySelectorAll: () => [...tiles],
    prepend(...nodes: typeof tiles) {
      tiles.splice(0, tiles.length, ...nodes, ...tiles.filter((tile) => !nodes.includes(tile)));
    },
  };
  const compare = { href: "", hidden: false, textContent: "" };
  const count = { textContent: "" };
  const location = { search, assign(path: string) {
    const url = new URL(path, "https://dubaipoints.ae");
    assert.equal(url.origin + url.pathname, "https://dubaipoints.ae/cards/finder/");
    this.search = url.search;
  } };
  let pop: () => void;
  let click: (event: {target: object}) => void;
  const buttons = ["cashback", "miles"].map(prefer => ({
    dataset: { prefer }, pressed: "",
    setAttribute(name: string, value: string) { if (name === "aria-pressed") this.pressed = value; },
    closest() { return this; },
  }));
  const quick = {
    hidden: true, querySelectorAll: () => buttons,
    addEventListener(type: string, callback: typeof click) { if (type === "click") click = callback; },
  };
  const refs = cards.filter(c => c.referenceMinimum).map(c => ({ hidden: true, dataset: {referenceCard:c.slug} }));
  const routes = fixtures.filter(adcbQualificationSource).map(c => ({ hidden: true, dataset: { alternativeCard: c.slug } }));
  const alternatives = { hidden: true, open: false, querySelectorAll: () => routes };
  const refCount = { textContent: "" };
  const reference = { hidden: true, open: false, querySelector: () => refCount, querySelectorAll: () => refs };
  const more = { hidden: true, textContent: "", click: () => {}, addEventListener(name: string, callback: () => void) { if (name === "click") this.click = callback; } };
  const elements: Record<string, object> = {
    "finder-card-index": { textContent: JSON.stringify(cards) },
    "finder-options": {
      textContent: JSON.stringify({
        prefer: ["none", "cashback", "miles", "points", "lounges", "status"],
        spend: ["general", "groceries", "online", "dining", "travel", "fuel"],
        spendLabels: { general: "General / mixed", groceries: "Groceries", online: "Online shopping", dining: "Dining", travel: "Travel", fuel: "Fuel" },
        preferLabels: { cashback: "AED cashback", miles: "Airline and travel miles", points: "Other points and credits", lounges: "Airport lounges", status: "Hotel / airline status" },
        network: ["any", "Visa", "Mastercard"],
        fee: ["any", "free", "under-500", "under-1000"],
        feeLabels: { free: "Free only", "under-500": "Under AED 500", "under-1000": "Under AED 1,000" },
      }),
    },
    "finder-grid": grid,
    "finder-quick": quick,
    "finder-count": count,
    "finder-reference": reference,
    "finder-alternatives": alternatives,
    "finder-load-more": more,
    "finder-mode": {},
    "finder-empty": {},
    "finder-compare": compare,
  };
  assert.match(SOURCE, /import \{ initialiseCardFinder \} from "~\/scripts\/cardFinder\.mjs"/);
  const script = readFileSync("src/scripts/cardFinder.mjs", "utf8")
    .replace(/^import[^\n]+\n/gm, "").replaceAll("export function ", "function ") + "\ninitialiseCardFinder();";
  runInNewContext(script, {
    document: { getElementById: (id: string) => elements[id], createElement: () => ({ textContent: "" }) },
    window: { location, addEventListener(type: string, callback: typeof pop) { if (type === "popstate") pop = callback; } },
    URLSearchParams,
    cardFinderState,
    cardJourneyParams,
    compareKnownAnnualFees,
    HTMLDetailsElement: class {},
  });
  return { cards, get tiles() { return tiles.filter((tile) => !tile.hidden); }, compare, count, more, focused: () => focused,
    quick, buttons, choose: (index: number) => click({target: buttons[index]}), location,
    backTo: (saved: string) => { location.search = saved; pop(); },
    alternatives, visibleRoutes: () => routes.filter(r => !r.hidden).map(r => r.dataset.alternativeCard),
    reference, refCount, visibleRefs: () => refs.filter(r => !r.hidden).map(r => r.dataset.referenceCard) };
}

test("mobile reward shortcuts use the normal ranking, preserve selection and restore Back state", () => {
  const picked = defaultSix().slice(0, 2).join(",");
  const base = "?network=Visa&cv_spend=2500&cards=" + picked;
  let result = renderFinder(base + "&ignored=drop");
  const slugs = (r: typeof result) => r.tiles.map(t => t.slug);
  assert.equal(result.quick.hidden, false);
  for (const [index, value] of ["cashback", "miles"].entries()) {
    assert.ok(SOURCE.includes('data-prefer="' + value + '"'));
    result.choose(index);
    result = renderFinder(result.location.search);
    assert.deepEqual(slugs(result), slugs(renderFinder(base + "&prefer=" + value)));
    assert.equal(result.buttons[index].pressed, "true");
    assert.equal(result.buttons[1 - index].pressed, "false");
    const current = new URLSearchParams(result.location.search);
    assert.equal(current.get("cards"), picked);
    assert.equal(current.get("cv_spend"), "2500");
    assert.equal(current.get("ignored"), null);
  }
  const saved = result.location.search;
  result.choose(1);
  result = renderFinder(result.location.search);
  assert.deepEqual(slugs(result), slugs(renderFinder(base)));
  assert.equal(result.buttons[1].pressed, "false");
  result.backTo(saved);
  assert.equal(result.buttons[1].pressed, "true");
  assert.deepEqual(slugs(result), slugs(renderFinder(base + "&prefer=miles")));
});

test("ADCB route links require exact product pins and the existing conditional eligibility note", () => {
  const reviewed = getActiveCards().filter(adcbQualificationSource);
  assert.equal(reviewed.length, 10);
  assert.ok(SOURCE.includes("<summary>Cards with a credit-limit route</summary>"));
  assert.deepEqual(reviewed.map(c => c.slug).sort(), Object.keys(adcbRoutePins).sort());
  assert.ok(!adcbQualificationSource({ ...getCardData("adcb-betaqti")!, slug: "adcb-betaqti" }), "Emirati-specific route not in this list");
  assert.match(SOURCE, /data-alternative-card=\{card.slug\}[\s\S]*?\/cards\/\$\{card.slug\}\/#review-eligibility/);
  const notes = readFileSync("src/components/cards/CardDataIssues.astro", "utf8");
  assert.match(notes, /field === "eligibility" \? alternativeSource/);
  assert.match(notes, /id=\{route \? "review-eligibility" : undefined\} tabindex=\{route \? -1 : undefined\}/);
  const urls = new Set<string>();
  for (const card of reviewed) {
    const pin = adcbRoutePins[card.slug]!;
    assert.match(pin.sourceUrl, /^https:\/\/www\.adcb\.com\/en\/personal\/cards\/credit-cards\//);
    assert.ok(pin.line > 0 && Number.isInteger(pin.line));
    assert.equal(adcbQualificationSource(card), pin.sourceUrl);
    urls.add(pin.sourceUrl);
    const pair = pin.rawText.match(/salary of\s+(AED\s*[\d,]+) or be eligible for a credit limit of at least\s+(AED\s*[\d,]+)$/);
    const note = card._dataIssues!.eligibility.match(/salary route of (AED [\d,]+) OR eligibility for a credit limit of at least (AED [\d,]+)\./);
    assert.ok(pair && note);
    assert.equal(parseMinSalary(pin.rawText), card.eligibility.minSalary);
    for (const pos of [1, 2]) {
      const amount = parseSourceAED(pair[pos]);
      assert.ok(amount && amount > 0);
      assert.equal(amount, parseSourceAED(note[pos]));
    }
    assert.equal(finderReferenceMinimum(card), undefined);
    assert.equal(eligibleForSalaryFilter(card._provenance, card.eligibility.minSalary), false);
    const article = readFileSync(`src/content/cards/${card.slug}.mdx`, "utf8");
    assert.equal(article.match(/<CardDataIssues /g)?.length, 1);
    assert.ok(article.includes(`<CardDataIssues card="${card.slug}"`));
    assert.doesNotMatch(article, /id="review-eligibility"/);
    for (const change of [
      { slug: "adcb-new" }, { name: "Changed" }, { sources: [] }, { _dataIssues: {} },
      { _provenance: { ...card._provenance, sources: "needs-review" as const } },
      { _provenance: { ...card._provenance, eligibility: "editor-confirmed" as const } },
      { eligibility: { ...card.eligibility, minSalary: card.eligibility.minSalary! + 1 } },
      { eligibility: { ...card.eligibility, nationalities: "restricted" } },
      { eligibility: { ...card.eligibility, invitationOnly: true } },
      { applicationAvailability: "unconfirmed" as const }, { discontinuedForNewApplicants: "2026-12-22" },
    ]) assert.equal(adcbQualificationSource({ ...card, ...change }), undefined);
  }
  assert.equal(urls.size, reviewed.length);
});

test("ADCB qualification routes respect other filters, never count as salary matches or minimum-only references", () => {
  const cards = getActiveCards().filter(c => c.bank === "adcb");
  assert.ok(renderFinder("", cards).alternatives.hidden);
  assert.ok(renderFinder("?salary=0", cards).alternatives.hidden);
  assert.ok(renderFinder("?salary=999999&network=Amex", cards).alternatives.hidden);
  for (const salary of [1, 999999]) {
    const r = renderFinder("?salary=" + salary, cards);
    assert.equal(r.alternatives.hidden, false);
    assert.equal(r.visibleRoutes().length, 10);
    assert.equal(r.tiles.length, 0);
    assert.equal(r.count.textContent, "No cards meet your filters");
    assert.equal(r.compare.hidden, true);
    assert.deepEqual(r.visibleRefs(), []);
  }
  const narrow = renderFinder("?salary=1&prefer=cashback&network=Mastercard&fee=free", cards);
  assert.deepEqual(narrow.visibleRoutes(), ["adcb-essential-cashback"]);
  const all = renderFinder("?salary=999999");
  assert.equal(all.visibleRefs().length, 27);
  assert.equal(all.visibleRoutes().length, 10);
  assert.doesNotMatch(all.compare.href, /adcb-/);
  all.alternatives.open = true;
  all.more.click();
  assert.ok(all.alternatives.open);
  assert.ok(all.tiles.every(tile => !all.visibleRoutes().includes(tile.slug)));
});

test("Finder replays every reference against its exact product text, never as a salary match", () => {
  const active = getActiveCards();
  const seenUrls = new Set<string>();
  for (const [slug, pin] of Object.entries(finderSalaryPins)) {
    assert.ok(pin && Number.isSafeInteger(pin.line) && pin.line > 0, slug);
    assert.ok(!seenUrls.has(pin.sourceUrl), slug);
    seenUrls.add(pin.sourceUrl);
    const card = active.find(c => c.slug === slug);
    assert.ok(card, slug);
    const url = new URL(pin.sourceUrl);
    assert.equal(url.protocol, "https:");
    assert.equal(url.host, card.bank === "hsbc" ? "www.hsbc.ae" : "www.emiratesnbd.com");
    assert.ok(card.sources.includes(url.origin + url.pathname), slug);
    const salary = card.bank === "hsbc"
      ? parseSourceNumber(pin.rawText.match(/^  \* earn at least AED ([\d,]+) a month$/i)?.[1] ?? "")
      : parseMinSalary(pin.rawText);
    assert.ok(salary !== null && salary > 0, slug);
    assert.equal(salary, card.eligibility.minSalary, slug);
    assert.equal(finderReferenceMinimum(card), salary, slug);
    assert.equal(eligibleForSalaryFilter(card._provenance, salary), false, slug);
  }
  assert.equal(seenUrls.size, 27);
});

test("unreviewed slugs and unrelated or mismatched evidence cannot supply a salary reference", () => {
  const reviewed = getActiveCards().filter(c => finderReferenceMinimum(c));
  for (const card of reviewed) {
    assert.equal(finderReferenceMinimum({ ...card, slug: "new-unreviewed-card" }), undefined);
    const source = finderSalaryPins[card.slug]!.sourceUrl.split("?")[0];
    assert.equal(finderReferenceMinimum({ ...card, sources: card.sources.filter(url => url !== source) }), undefined);
    assert.equal(finderReferenceMinimum({ ...card, _provenance: { ...card._provenance, sources: "needs-review" } }), undefined);
    assert.equal(finderReferenceMinimum({ ...card, eligibility: { ...card.eligibility, minSalary: card.eligibility.minSalary! + 1 } }), undefined);
    assert.equal(finderReferenceMinimum({ ...card, eligibility: { ...card.eligibility, residencyRequired: null } }), undefined);
    assert.equal(finderReferenceMinimum({ ...card, applicationAvailability: "unconfirmed" }), undefined);
    assert.equal(finderReferenceMinimum({ ...card, discontinuedForNewApplicants: "2026-12-14" }), undefined);
    const extraUnknown = card.bank === "hsbc" ? { salaryTransferRequired: null } : { employmentTypes: [] };
    assert.equal(finderReferenceMinimum({ ...card, eligibility: { ...card.eligibility, ...extraUnknown } }), undefined);
    if (card.bank !== "hsbc") continue;
    const evidence = card._fieldEvidence!.eligibility!;
    const salary = evidence.find(e => e.unit === "AED")!;
    for (const pins of [evidence.filter(e => e.unit === "years"), [{ ...salary, productScope: "other" }],
      [{ ...salary, sourceUrl: "https://example.com/" }], [salary, salary]]) {
      assert.equal(finderReferenceMinimum({ ...card, _fieldEvidence: { eligibility: pins } }), undefined);
    }
    assert.equal(finderReferenceMinimum({ ...card, sources: [source] }), undefined);
  }
});

test("reference-only salary thresholds never enter counts, tiles or auto-Compare", () => {
  const held = getActiveCards().filter(c => finderEligibilityPrompt(c));
  const refs = held.filter(c => finderReferenceMinimum(c) !== undefined);
  assert.equal(held.length, 31);
  assert.equal(refs.length, 27);
  assert.deepEqual(held.filter(c => !refs.includes(c)).map(c => c.slug).sort(), [
    "emirates-nbd-duo", "emirates-nbd-marriott-bonvoy-world", "emirates-nbd-u-by-emaar-infinite-emiratis", "emirates-nbd-voyager-world",
  ]);
  const all = renderFinder("?salary=999999", held);
  assert.equal(all.tiles.length, 0);
  assert.ok(all.compare.hidden);
  assert.equal(all.count.textContent, "No cards meet your filters");
  assert.equal(all.refCount.textContent, "27");
  assert.equal(all.visibleRefs().length, 27);
  assert.ok(renderFinder("", held).reference.hidden);
  for (const card of refs) {
    const threshold = card.eligibility.minSalary!;
    assert.ok(renderFinder("?salary=" + (threshold-1), [card]).reference.hidden);
    assert.deepEqual(renderFinder("?salary=" + threshold, [card]).visibleRefs(), [card.slug]);
    for (const field of ["eligibility", "eligibility.minSalary", "eligibility.invitationOnly"]) {
      assert.equal(finderReferenceMinimum({...card, _provenance: {...card._provenance, [field]: "needs-review"}}), undefined);
    }
    assert.equal(finderReferenceMinimum({...card, eligibility:{...card.eligibility, invitationOnly:true}}), undefined);
  }
  const filtered = renderFinder("?salary=999999&prefer=miles&network=Visa&fee=free", held);
  assert.deepEqual(filtered.visibleRefs(), filtered.cards.filter(c=>c.referenceMinimum && c.annualFee===0 && c.network.split(" + ").includes("Visa") && c.evidence.rewardPreference==="miles").map(c=>c.slug));
});

test("the bare URL preserves server order, distinguishes count from preview and excludes invitations", () => {
  const result = renderFinder("");
  const slugs = result.tiles.map((tile) => tile.slug);
  assert.deepEqual(slugs, defaultSix());
  assert.equal(result.count.textContent, `Showing 6 of ${result.cards.filter((c) => !c.invitationOnly).length} cards that meet your filters`);
  assert.equal(result.compare.textContent, "Compare first 3 matches →");
  assert.equal(result.compare.hidden, false);
  const compare = new URL(result.compare.href, "https://dubaipoints.ae");
  assert.equal(compare.searchParams.get("cards"), slugs.slice(0, 3).join(","));
  assert.equal(compare.searchParams.get("via"), "finder");
});

test("the shortcut compares both matches, but is hidden when fewer than two match", () => {
  const fixtures = getActiveCards()
    .filter((card) => card.discontinuedForNewApplicants === undefined && card.eligibility.invitationOnly !== true)
    .slice(0, 2);
  const two = renderFinder("?spend=groceries", fixtures);
  assert.equal(two.tiles.length, 2);
  assert.equal(two.compare.textContent, "Compare 2 matches →");
  assert.equal(two.compare.hidden, false);
  const target = new URL(two.compare.href, "https://dubaipoints.ae");
  assert.equal(target.searchParams.get("cards"), two.tiles.map((tile) => tile.slug).join(","));
  assert.equal(target.searchParams.get("spend"), "groceries");
  assert.equal(target.searchParams.get("via"), "finder");
  assert.equal(renderFinder("", fixtures.slice(0, 1)).compare.hidden, true);
  assert.equal(renderFinder("", []).compare.hidden, true);
});

test("a documented network-choice family matches either network without adding duplicate cards", () => {
  const source = getActiveCards()[0];
  const fixtures = [
    { ...source, slug: "choice", network: "Visa + Mastercard" as const, eligibility: { ...source.eligibility, invitationOnly: false } },
    { ...source, slug: "mastercard-only", network: "Mastercard" as const, eligibility: { ...source.eligibility, invitationOnly: false } },
  ];
  assert.deepEqual(renderFinder("?network=Visa", fixtures).tiles.map(t => t.slug), ["choice"]);
  assert.deepEqual(new Set(renderFinder("?network=Mastercard", fixtures).tiles.map(t => t.slug)), new Set(["choice", "mastercard-only"]));
  assert.equal(renderFinder("?network=Amex", fixtures).tiles.length, 0);
  assert.equal(renderFinder("", fixtures).cards.length, 2);
});

test("only confirmed matches enter the shortlist, including Compare, across all batches", () => {
  const result = renderFinder("?prefer=cashback");
  const allMatches = result.cards.filter(c => !c.invitationOnly && c.evidence.rewardPreference === "cashback");
  const compared = new URL(result.compare.href, "https://dubaipoints.ae").searchParams.get("cards");
  assert.equal(result.tiles.length, 6);
  assert.equal(compared, result.tiles.slice(0, 3).map(t => t.slug).join(","));
  for (let start = 6; start < allMatches.length; start += 6) {
    assert.equal(result.more.hidden, false);
    result.more.click();
    assert.equal(result.focused(), result.tiles[start].slug);
    assert.equal(result.tiles.length, Math.min(start + 6, allMatches.length));
    assert.equal(new URL(result.compare.href, "https://dubaipoints.ae").searchParams.get("cards"), compared);
  }
  assert.equal(result.more.hidden, true);
  assert.deepEqual(result.tiles.map(t => t.slug).sort(), allMatches.map(t => t.slug).sort());
});

test("an empty shortlist never substitutes a different reward type or a higher salary threshold", () => {
  const cashback = { ...getCardData("citi-cashback")!, _provenance: {} };
  const miles = { ...cashback, slug: "higher-threshold", loyaltyProgram: "Skywards", eligibility: { ...cashback.eligibility, minSalary: 30000 } };
  assert.deepEqual(renderFinder("?salary=30000&prefer=miles", [cashback, miles]).tiles.map(t => t.slug), [miles.slug]);
  const empty = renderFinder("?salary=25000&prefer=miles", [cashback, miles]);
  assert.equal(empty.tiles.length, 0);
  assert.equal(empty.compare.hidden, true);
  assert.equal(empty.more.hidden, true);
  assert.equal(empty.compare.href, "/cards/compare/");
});

test("only known benefits count for the lounge and status preferences", () => {
  const source = { ...getCardData("citi-cashback")!, _provenance: {} };
  for (const [prefer, type] of [["lounges", "lounge_access"], ["status", "status_match"]] as const) {
    const benefit = type === "lounge_access"
      ? { type, network: "Example", scope: "limited" as const, geo: ["UAE" as const] }
      : { type, program: "Example", tier: "Silver", duration: "year_one" as const };
    const known = { ...source, _features: [benefit] };
    const held = { ...known, slug: "unconfirmed", _provenance: { ["_features." + type]: "needs-review" as const } };
    const absent = { ...known, slug: "absent", _features: [] };
    const result = renderFinder("?prefer=" + prefer, [known, held, absent]);
    assert.deepEqual(result.tiles.map(tile => tile.slug), [known.slug]);
  }
});

test("a larger number of points per dollar cannot outrank a lower annual fee for a different reward", () => {
  const cash = { ...getCardData("citi-cashback")!, slug: "cash", earnRates: { everythingElse: 1 },
    scopedEarnRates: undefined, standardFeeConditions: undefined, annualFee: { amount: 100, currency: "AED" as const }, _provenance: {} };
  const points = { ...cash, slug: "points", loyaltyProgram: "Marriott Bonvoy", earnUnit: "Marriott Bonvoy Points per USD 1 spent",
    earnRates: { everythingElse: 10 }, annualFee: { amount: 200, currency: "AED" as const } };
  assert.deepEqual(renderFinder("", [points, cash]).tiles.map(tile => tile.slug), [cash.slug, points.slug]);
});

test("salary and reward filters both apply before Compare uses DOM order", () => {
  const result = renderFinder("?salary=12000&prefer=cashback&include_invite_only=false");
  const matches = result.cards.filter(c => c.eligibleForSalaryFilter && c.minSalary! <= 12000 && !c.invitationOnly && c.evidence.rewardPreference === "cashback");
  assert.equal(result.tiles.length, Math.min(matches.length, 6));
  assert.ok(result.tiles.every(tile => matches.some(c => c.slug === tile.slug)));
  assert.match(result.tiles[0].note.textContent, /Matches your preference: AED cashback/);
  const target = new URL(result.compare.href, "https://dubaipoints.ae");
  assert.equal(target.searchParams.get("cards"), result.tiles.slice(0, 3).map((tile) => tile.slug).join(","));
  assert.equal(target.searchParams.get("salary"), "12000");
  assert.equal(target.searchParams.get("prefer"), "cashback");
});

test("Finder distinguishes unknown rewards from an evidenced match or different programme", () => {
  const original = { ...getCardData("citi-cashback")!, _provenance: {} };
  const unknown = { ...original, slug: "unknown-reward", loyaltyProgram: "  ", categories: ["travel" as const], earnRates: { everythingElse: 7 } };
  const legacyCashback = { ...unknown, slug: "legacy-cashback", categories: ["cashback" as const], earnRates: { everythingElse: 1 } };
  const namedPoints = { ...legacyCashback, slug: "named-points", loyaltyProgram: "FAB Rewards", earnRates: { everythingElse: 3 } };
  const held = { ...namedPoints, slug: "held-reward", _provenance: { ...namedPoints._provenance, "loyaltyProgram.scope": "needs-review" as const } };
  const heldCategory = { ...legacyCashback, slug: "held-category", _provenance: { ...legacyCashback._provenance, categories: "needs-review" as const } };
  assert.equal(finderEvidence(unknown).rewardPreference, null);
  assert.equal(finderEvidence(legacyCashback).rewardPreference, "cashback");
  assert.equal(finderEvidence(namedPoints).rewardPreference, "points");
  assert.equal(finderEvidence(held).rewardPreference, null);
  assert.equal(finderEvidence(heldCategory).rewardPreference, null);

  const { tiles } = renderFinder("?prefer=cashback", [namedPoints, unknown, legacyCashback, held]);
  assert.deepEqual(tiles.map(tile => tile.slug), [legacyCashback.slug],
    "Neither unknown nor different reward types should be offered as matches");
  assert.match(tiles[0].note.textContent, /Matches your preference: AED cashback/);
  assert.equal(renderFinder("", [namedPoints, unknown, legacyCashback, held]).tiles.length, 4);
  assert.match(renderFinder("?prefer=points", [namedPoints]).tiles[0].note.textContent, /Matches your preference: Other points and credits/);
});

test("Liv Cashback cards appear at their published salary thresholds, not below", () => {
  const liv = getActiveCards().filter((card) => card.bank === "liv");
  // Exercise all published Liv cards, including the separate unranked tier.
  assert.deepEqual(liv.map(card=>card.slug).sort(), ["liv-cashback","liv-cashback-plus","liv-tamayaz-platinum", "liv-tamayaz-world"]);
  const matches = (salary: number) => renderFinder(`?salary=${salary}`, liv)
    .tiles.map((tile) => tile.slug).sort();

  assert.deepEqual(matches(4999), []);
  assert.deepEqual(matches(5000), ["liv-cashback"]);
  assert.deepEqual(matches(14999), ["liv-cashback"]);
  assert.deepEqual(matches(15000), ["liv-cashback", "liv-cashback-plus"]);
  assert.deepEqual(matches(40000), ["liv-cashback", "liv-cashback-plus"]);
});

test("old explicit opt-in links still include invitation-only cards", () => {
  const fixtures = [getActiveCards().find(card => card.eligibility.invitationOnly)!, getActiveCards().find(card => !card.eligibility.invitationOnly)!];
  assert.ok(fixtures.every(Boolean));
  assert.equal(renderFinder("", fixtures).tiles.length, 1);
  const result = renderFinder("?include_invite_only=true", fixtures);
  assert.equal(result.count.textContent, "Showing 2 of 2 cards that meet your filters");
  assert.ok(result.tiles.some((tile) => tile.note.textContent.includes("Invitation only")));
  const invitation = result.tiles.find((tile) => tile.note.textContent.includes("Invitation only"));
  assert.match(invitation?.parts["[data-finder-checks]"].textContent ?? "", /The bank must invite you/);
});

test("confirmed synthetic category rates and base fallbacks use the same ranking and explanation", () => {
  const source = getCardData("citi-cashback")!;
  const citi = { ...source, slug: "synthetic-cash", earnRates: { everythingElse: 1, groceries: 2 }, scopedEarnRates: undefined, _provenance: {} };
  const dib = { ...citi, slug: "synthetic-groceries", earnRates: { everythingElse: 1, groceries: 3, _caps: { per_category: { groceries: { monthly_aed: 200 } } } } };
  const result = renderFinder("?salary=12000&spend=groceries&fee=under-500", [citi, dib]);
  const tile = result.tiles.find((t) => t.slug === citi.slug)!;
  assert.match(tile.parts["[data-finder-ranking]"].textContent, /Groceries: 2%/);
  assert.match(tile.parts["[data-finder-filters]"].textContent, /Meets the listed salary minimum of AED\s\d[\d,]* a month/);
  assert.match(tile.parts["[data-finder-filters]"].textContent, /Fee filter: Under AED 500/);
  assert.match(tile.parts["[data-finder-checks]"].textContent, /AED\s315 incl\. VAT/);
  assert.match(tile.parts["[data-finder-checks]"].textContent, /renewal waiver terms/);
  assert.match(result.tiles.find(t => t.slug === dib.slug)!.parts["[data-finder-checks]"].textContent, /Listed category cap: AED\s200 a month/);

  assert.equal(renderFinder("?spend=online&prefer=miles", [citi]).tiles.length, 0);
  const fallback = renderFinder("?spend=online&prefer=cashback", [citi]).tiles[0];
  assert.match(fallback.parts["[data-finder-ranking]"].textContent, /No separate rate listed for online shopping; general-spending rate used: 1%/);
  assert.match(fallback.note.textContent, /Matches your preference: AED cashback/);
  assert.equal(fallback.parts["[data-finder-filters]"].textContent, "No salary, network or fee filter applied.");
});
test("365 missing-category fallback remains unranked, not an assumed zero or universal base rate", () => {
  const adcb = getActiveCards().find(c => c.slug === "adcb-365-cashback")!;
  const citi = getActiveCards().find(c => c.slug === "citi-cashback")!;
  for (const spend of ["online", "travel", "general"]) {
    const result = renderFinder(`?spend=${spend}`, [adcb, citi]);
    assert.equal(result.tiles[0].slug, citi.slug);
    const tile = result.tiles.find(t => t.slug === adcb.slug)!;
    assert.match(tile.parts["[data-finder-ranking]"].textContent, /Not rate-ranked.*No general rate is assumed/);
    assert.doesNotMatch(tile.parts["[data-finder-ranking]"].textContent, /1%|0%/);
  }
  const dining = renderFinder("?spend=dining", [adcb]).tiles[0];
  assert.match(dining.parts["[data-finder-ranking]"].textContent, /Dining:/);
});

test("actual Finder controller cannot rank held category, unit or dotted rate inputs", () => {
  const original = getCardData("citi-cashback")!;
  const confirmed = { ...original, slug: "confirmed-example", earnRates: { everythingElse: 1, online: 2 }, _provenance: {} };
  for (const field of ["earnRates", "earnRates.model", "earnRates.model.paymentChannels", "earnUnit", "earnRates.online", "earnRates.online.value"]) {
    const held = { ...original, slug: "held-example", earnRates: { everythingElse: 1, online: 99 }, _provenance: { [field]: "needs-review" as const } };
    const evidence = finderEvidence(held);
    assert.equal(evidence.rankRates.online, undefined, field);
    assert.equal(evidence.earnLabels.online, undefined, field);
    const result = renderFinder("?spend=online", [held, confirmed]);
    assert.equal(result.tiles[0].slug, confirmed.slug, field);
    assert.match(result.tiles.find(t => t.slug === held.slug)!.parts["[data-finder-ranking]"].textContent, /Not rate-ranked/);
  }
  const current = getCardData("sc-platinum-x")!;
  const result = renderFinder("?spend=online", [{ ...current, slug: "sc-platinum-x" }, confirmed]);
  assert.equal(result.tiles[0].slug, confirmed.slug, "The actual held SC online rate must not win");
  assert.match(SOURCE, /earnRates: evidence\.rankRates/);
});

test("the actual DIB model hold stays unknown in public summaries and Finder ranking, not a published zero", () => {
  const dib = { ...getCardData("dib-consumer-cashback")!, slug: "dib-consumer-cashback" };
  assert.equal(dib._provenance?.["earnRates.model"], "needs-review");
  assert.deepEqual(dib.earnRates, { everythingElse: null }, "The canonical numeric model is withheld from public consumers, not replaced by zero");
  const evidence = finderEvidence(dib);
  assert.equal(evidence.fallbackPending, true);
  assert.deepEqual(evidence.rankRates, {}); assert.deepEqual(evidence.earnLabels, {});
  assert.doesNotMatch(`General spending: ${evidence.earnLabels.everythingElse ?? "rate needs confirmation"}.`, /0%/);
  const confirmedZero = { ...getCardData("citi-cashback")!, slug: "confirmed-zero-example", earnRates: { everythingElse: 0 }, scopedEarnRates: undefined, _provenance: {} };
  for (const spend of ["general", "groceries", "fuel", "online"]) {
    const result = renderFinder(`?spend=${spend}`, [dib, confirmedZero]);
    assert.equal(result.tiles[0].slug, confirmedZero.slug, spend);
    const tile = result.tiles.find(card => card.slug === dib.slug)!;
    assert.match(tile.parts["[data-finder-ranking]"].textContent, /Not rate-ranked.*No general rate is assumed/, spend);
    assert.doesNotMatch(tile.parts["[data-finder-ranking]"].textContent, /0%/, spend);
    assert.match(result.tiles[0].parts["[data-finder-ranking]"].textContent, /0%/, "A separately confirmed genuine zero remains distinct from unknown");
  }
});

test("unknown annual fees cannot match fee buckets or win the cheaper-fee tie-break", () => {
  const original = getCardData("citi-cashback")!;
  const known = { ...original, slug: "known-fee-example", earnRates: { everythingElse: 1 }, annualFee: { amount: 315, currency: "AED" as const }, _provenance: { annualFee: "editor-confirmed" as const } };
  for (const field of ["annualFee", "annualFee.amount", "vatPolicy"]) {
    const held = { ...known, slug: "held-fee-example", annualFee: { amount: 0, currency: "AED" as const }, _provenance: { [field]: "needs-review" as const } };
    assert.equal(renderFinder("", [held, known]).tiles[0].slug, known.slug, field);
    assert.equal(renderFinder("?fee=free", [held]).tiles.length, 0, field);
    assert.equal(renderFinder("?fee=under-500", [held]).tiles.length, 0, field);
    assert.match(finderEvidence(held).feeNotes[0], /confirmation pending/, field);
  }
  const scrapedZero = { ...known, slug: "scraped-zero-example", annualFee: { amount: 0, currency: "AED" as const }, _provenance: { annualFee: "scraped" as const } };
  assert.equal(renderFinder("?fee=free", [scrapedZero]).tiles.length, 0);
  const confirmedZero = { ...scrapedZero, _provenance: { annualFee: "editor-confirmed" as const } };
  assert.equal(renderFinder("?fee=free", [confirmedZero]).tiles.length, 1);
  assert.equal(renderFinder("", [known, confirmedZero]).tiles[0].slug, confirmedZero.slug);
  for (const tile of renderFinder("?fee=free").tiles) assert.equal(cardFeeNeedsReview(getCardData(tile.slug)!, "annualFee"), false);
  assert.equal((SOURCE.match(/annualFee: evidence\.comparableAnnualFee/g) ?? []).length, 2, "Both serialized and SSR fee inputs must use the same evidence");
});

test("pre-tax and conditional annual fees cannot enter a bucket or tie-break; an evidenced zero can", () => {
  const original = getCardData("citi-cashback")!;
  const confirmed = { ...original, slug: "confirmed-price", standardFeeConditions: undefined, vatPolicy: "inclusive" as const,
    annualFee: { amount: 315, currency: "AED" as const }, _provenance: { annualFee: "editor-confirmed" as const } };
  const preTax = { ...confirmed, slug: "pre-tax-price", annualFee: { ...confirmed.annualFee, amount: 150 }, vatPolicy: "exclusive" as const };
  const verifiedZero = { ...preTax, slug: "verified-zero", annualFee: { ...preTax.annualFee, amount: 0 } };
  const renewal = { ...preTax, slug: "waived-annual-only", standardFeeConditions: "renewal-waiver" as const,
    annualFeeWaiver: { year_one_waived: true, threshold_period: "annual" as const, ongoing_threshold_aed: null } };
  const conditionalZero = { ...verifiedZero, slug: "conditional-zero", standardFeeConditions: "waiver-terms" as const };
  assert.equal(finderEvidence(confirmed).comparableAnnualFee, 315);
  assert.equal(finderEvidence(preTax).comparableAnnualFee, null);
  assert.equal(finderEvidence(renewal).comparableAnnualFee, null);
  assert.equal(finderEvidence(conditionalZero).comparableAnnualFee, null);
  assert.equal(finderEvidence(verifiedZero).comparableAnnualFee, 0);
  assert.deepEqual(renderFinder("?fee=under-500", [preTax, renewal, conditionalZero, confirmed]).tiles.map(tile => tile.slug), [confirmed.slug]);
  assert.deepEqual(renderFinder("?fee=free", [preTax, renewal, conditionalZero, verifiedZero]).tiles.map(tile => tile.slug), [verifiedZero.slug]);
  assert.equal(renderFinder("", [preTax, confirmed]).tiles[0].slug, confirmed.slug);
  assert.match(finderEvidence(renewal).feeNotes[0], /^Standard renewal fee from year two: AED\s150 \+ VAT; annual fee waived in year one\.$/);
  const heldWaiver = { ...renewal, _provenance: { ...renewal._provenance, "annualFeeWaiver.year_one_waived": "needs-review" as const } };
  assert.match(finderEvidence(heldWaiver).feeNotes[0], /first-year terms pending/);
});

test("Finder names only a single evidenced eligibility hold and never admits it to salary results", () => {
  const base = getActiveCards().find(c => c.slug === "citi-cashback")!;
  const held = (...fields: string[]) => ({ ...base, _provenance: Object.fromEntries(fields.map(key => [key, "needs-review" as const])) });
  const transfer = held("eligibility.salaryTransferRequired");
  const jobs = held("eligibility.employmentTypes");
  assert.equal(renderFinder("", [transfer]).tiles[0].note.textContent, "Check whether salary transfer is required");
  assert.equal(renderFinder("", [jobs]).tiles[0].note.textContent, "Check which employment types qualify");
  assert.equal(renderFinder("?salary=1000000", [transfer, jobs]).tiles.length, 0);
  for (const card of [
    held("eligibility.salaryTransferRequired", "eligibility.employmentTypes"),
    held("eligibility", "eligibility.employmentTypes"),
    held("eligibility.minSalary", "eligibility.salaryTransferRequired"),
    { ...jobs, eligibility: { ...jobs.eligibility, minSalary: null } },
  ]) assert.equal(renderFinder("", [card]).tiles[0].note.textContent, "Eligibility confirmation pending");
  assert.equal(finderEligibilityPrompt({ ...jobs, _provenance: {} }), undefined);
});

test("unknown required eligibility flags never qualify under an active salary filter", () => {
  const citi = getActiveCards().find(c => c.slug === "citi-cashback")!;
  const unknown = { ...citi, slug: "unknown-eligibility-fixture", eligibility: { ...citi.eligibility, salaryTransferRequired: null, residencyRequired: null, employmentTypes: [] },
    _provenance: { ...citi._provenance, eligibility: "needs-review", "eligibility.salaryTransferRequired": "needs-review", "eligibility.residencyRequired": "needs-review", "eligibility.employmentTypes": "needs-review" } };
  assert.equal(renderFinder("?salary=50000", [unknown]).tiles.length, 0);
  const bare = renderFinder("", [unknown]).tiles[0];
  assert.match(bare.note.textContent, /Eligibility confirmation pending/);
  assert.doesNotMatch(bare.parts["[data-finder-checks]"].textContent, /Salary transfer required|not required|Any employment/);
});

test("held VAT also suppresses a separate joining-fee quote and annual VAT qualifier", () => {
  const original = getCardData("citi-cashback")!;
  const held = { ...original, annualFee: { amount: 315, currency: "AED" as const },
    joiningFee: { amount: 100, currency: "AED" as const }, vatPolicy: "exclusive" as const,
    _provenance: { ...original._provenance, vatPolicy: "needs-review" as const } };
  const evidence = finderEvidence(held);
  assert.deepEqual(evidence.feeNotes.slice(0, 2), ["Annual fee: confirmation pending.", "Joining fee: confirmation pending."]);
  assert.equal(evidence.feeExcludesVat, false);
  assert.doesNotMatch(evidence.feeNotes.join(" "), /AED|VAT/);
});

test("display evidence preserves rate denominators, pending data and published terms", () => {
  const bonvoy = getCardData("emirates-nbd-marriott-bonvoy-world-elite")!;
  assert.equal(finderEvidence(bonvoy).earnLabels.everythingElse, undefined, "source-qualified rows are not generic ranking rates");
  assert.equal(finderEvidence({ ...bonvoy, earnRates: { everythingElse: 3 }, scopedEarnRates: undefined,
    earnUnit: "Marriott Bonvoy Points per USD 1 spent", _provenance: {} }).earnLabels.everythingElse, "3× per USD 1");
  const adib = getCardData("adib-cashback-visa")!;
  const adibEvidence = finderEvidence(adib);
  assert.match(adibEvidence.feeNotes.join(" "), /AED\s103\.95 incl\. VAT/);
  assert.deepEqual(adibEvidence.categoryCaps, {}, "held cap terms must not escape through display evidence");
  const knownCap = finderEvidence({ ...adib, earnRates: { everythingElse: 0, groceries: 4, _caps: { per_category: { groceries: { monthly_aed: 300 } } } }, scopedEarnRates: undefined, _provenance: {} });
  assert.match(knownCap.categoryCaps.groceries, /AED\s300 a month/);
  assert.equal(adibEvidence.sourceUrl, adib.kfsUrl);

  const pending = finderEvidence({ ...adib, _provenance: { earnRates: "needs-review", annualFee: "needs-review", eligibility: "needs-review" } });
  assert.deepEqual(pending.earnLabels, {});
  assert.deepEqual(pending.capNotes, [adib._dataIssues?.earnRates].filter(Boolean), "source conflicts remain visible while held numeric cap quotes are removed");
  assert.deepEqual(pending.categoryCaps, {});
  assert.match(pending.feeNotes[0], /confirmation pending/);
  assert.equal(pending.salaryPending, true);
});

test("pending eligibility is accessible without salary but never a salary-qualified recommendation", () => {
  const original = structuredClone(getCardData("citi-cashback")!);
  const conflicted = { ...original, _provenance: { ...original._provenance, eligibility: "needs-review" as const } };
  const bare = renderFinder("", [conflicted]);
  assert.equal(bare.tiles.length, 1);
  assert.match(bare.tiles[0].note.textContent, /Eligibility confirmation pending/);
  assert.equal(renderFinder("?salary=1000000", [conflicted]).tiles.length, 0);
  const fieldPending = { ...original, _provenance: { ...original._provenance, "eligibility.minSalary": "needs-review" as const } };
  assert.equal(renderFinder("?salary=1000000", [fieldPending]).tiles.length, 0);
  const unpublished = { ...original, eligibility: { ...original.eligibility, minSalary: null } };
  assert.equal(renderFinder("", [unpublished]).tiles.length, 1);
  assert.equal(renderFinder("?salary=1000000", [unpublished]).tiles.length, 0);
  const scraped = { ...original, _provenance: { ...original._provenance, eligibility: "scraped" as const } };
  assert.equal(renderFinder("?salary=1000000", [scraped]).tiles.length, 1, "Do not silently change existing scraped-data handling");
});

test("malformed or repeated filter values use exactly the canonical default ranking", () => {
  for (const query of ["?salary=12000junk", "?salary=12000&salary=1", "?network=visa", "?prefer=miles&prefer=cashback", "?salary=1e6", "?salary=-1"]) {
    assert.deepEqual(renderFinder(query).tiles.map(tile => tile.slug), defaultSix(), query);
  }
});
