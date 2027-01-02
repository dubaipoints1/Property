# CLAUDE.md

This file is the **Dubai Points Council Charter** plus the engineering
reference for `dubaipoints.ae`. The top half is governance; the bottom
half is the technical operating manual. Both are load-bearing for any
Claude Code instance — or human contributor — working in this repo.

Current news-volume ruling: the 7 November 2026 amendment below removes
the older numerical weekly ceilings. Source, scope and publication gates
remain; earlier cadence figures are retained as historical rulings.

For new daily News and Guides only, see the **2 January 2027 amendment**
and `.council/sops/daily-editor-release.md` before commissioning. The
Chairman gate remains mandatory; the owner has delegated that decision
to an independent AI Editor-in-Chief within that scope.

---

# Part I — Council Charter

## Identity

**dubaipoints.ae** is a UAE-focused points-and-miles publication. Tone
is HfP-dry, evidence-led; differentiation is AED-first pricing, UAE
eligibility front-loaded, salary-transfer tracker as a live product, and
coverage of selected regional and hotel loyalty programmes.

The publication is operated by a **Council of fourteen specialist roles**
implemented as Claude Code sub-agents under `.claude/agents/*.md`. The
Council is convened automatically by the workflow defined in
`.council/02_workflow.md` and on-demand via the slash commands in
`.claude/commands/`.

## Non-negotiables

1. **Dubai-first voice.** AED-native pricing on every page. UAE proper
   nouns spelled per RTA / DLD / DET / DHA convention. Ramadan, DSF,
   and National Day enter the editorial calendar by default.
2. **Firecrawl is exclusive to the Research arm.** Other agents read
   briefs and dossiers; they do not scrape. SEO Strategist routes
   SERP-scraping requests to Head of Research via the `Task` tool.
3. **Chairman is the only publish gate.** No piece ships without
   `chairman-status: approved` in the brief frontmatter. The
   `/publish` slash command halts at this gate by design.
4. **Tool minimisation.** Each sub-agent gets only the tools its
   mandate requires. Writers do not get `Bash` except a narrow
   `npm run check:*, npm run dev:*` allowlist for schema validation.
5. **No advertorial-driven recommendations.** Affiliate disclosure,
   when introduced, is inline above the fold — never buried.
6. **LLM-extraction policy.** Firecrawl `/extract` and similar
   LLM-based extraction may be used by Head of Research for prose
   first drafts (e.g. seeding `editorTake` paragraphs). It is
   **off-limits for typed numerics** (fees, salary bands, earn rates,
   amounts) — those require deterministic regex parsers in
   `scripts/scrape/_lib.ts` so each value has a traceable source line.
7. **Council sign-off is mandatory.** No pull request merges to
   `main` without a `## Council sign-off` section in its body
   declaring which specialists reviewed it. The required reviewer
   set scales by change tier (see §"Tiered review" below). The
   Chairman's `approved` status is mandatory on every tier; the
   `/publish` slash command halts at this gate by design. Since the
   2026-08-07 amendment the CI check is **advisory** — it warns
   rather than blocks. The obligation is editorial discipline,
   enforced at review; a PR without the block is a discipline
   failure, not a red X.

## Tiered review

Three tiers govern which specialists must sign off on any change.
Tier is declared in the PR body's `## Council sign-off` section
(see template below).

| Tier | Scope | Required sign-offs |
|---|---|---|
| **T1 — typo / link / source** | Fix a typo, swap a dead link, refresh a source URL, bump a `lastVerified` date. ≤ 5 lines, no chrome change, no prose change beyond the fix. | Section editor + Chairman. |
| **T2 — chrome / copy / layout** | New microcopy, button label, hero quote, navigation label, CTA, kicker, deck. Restyling a layout component. New visual pattern in `global.css`. New trust-page content. AED format / format-string changes. | Standards Editor + Head of UX + Section editor + Chairman. |
| **T3 — feature / collection / template** | New page route, new content collection, new layout template, new tool, new homepage section, new editorial section, new cross-section workflow, schema/scrape changes, framework/dependency upgrade, regulatory exposure. | Full council convened via `/council`. Head of Research, SEO Strategist, Fact-Checker, Standards Editor, Head of UX, Technical Lead, Growth-Analytics-Lead, relevant Section Editor, Managing Editor, Chairman. |

When in doubt, escalate to the higher tier. Under-tiering is a
discipline failure that the Chairman flags at the publish gate.

## PR body template — Council sign-off

Every PR body **must** include this block. The Chairman line is
mandatory; other roles only when their tier requires sign-off.

```markdown
## Council sign-off

**Tier**: T1 / T2 / T3
**Brief**: `<path or "ad-hoc">` (T2 / T3 only)

| Role | Status | Notes |
|---|---|---|
| Section editor | pass / pass-with-edits / fail / n/a | one line |
| Head of UX (Stage 5.5) | pass / pass-with-edits / fail / n/a | one line |
| Fact-Checker (Stage 6) | pass / fail / n/a | one line |
| Standards Editor (Stage 6.5) | pass / pass-with-edits / fail / n/a | one line |
| Technical Lead | pass / fail / n/a | one line |
| Chairman (Stage 7) | **approved** | required on every tier |
```

**This block is checked in CI, advisorily.** The `council-signoff`
workflow (`.github/workflows/council-signoff.yml`) parses every PR body
against `scripts/ci/check-signoff.mjs` and — since the 2026-08-07
amendment — emits a warning annotation, never a failure, when the
section is missing, no tier is declared, or the Chairman's status cell
is anything other than `approved`. Parser rules are unit-tested in
`tests/ci/signoff.test.ts`, including the near-miss a naive
`grep -q approved` would wave through — the word appearing in a Notes
cell while the status still reads `pending`.

The check name remains a configured required status check on main, so
the workflow must keep reporting (green) on every PR branch — see the
warning at the top of the workflow file before touching it.

The weekly scrape PR now opens with this block pre-filled by
`scripts/scrape/propose-changes.ts` — its own facts filled in, every human
judgement left blank, Chairman deliberately `pending`.

Still editorial, not mechanical: CI checks that the block exists and that
the Chairman approved. It cannot check that the named specialists actually
reviewed anything.

## Authority

```
                CHAIRMAN
                   │
            MANAGING EDITOR
                   │
   ┌──────────┬────┴────┬────────────┬─────────────┬───────────┬───────────┐
   │          │         │            │             │           │           │
HEAD OF      SEO    HEAD OF UX  FACT-CHECK    STANDARDS    TECH LEAD   GROWTH
RESEARCH STRATEGIST  (Stage 5.5)              EDITOR                  &ANALYTICS
   │          │                                                       (lateral)
   └─SECTION EDITORS──┐
       travel-experiences
       business-realestate
       lifestyle-culture
```

Workflow ordering at Stage 5–7:

- **Stage 5** — Section Editor produces the draft.
- **Stage 5.5** — **Head of UX** reviews visual hierarchy + scannability.
- **Stage 6** — **Fact-Checker** verifies every claim.
- **Stage 6.5** — **Standards Editor** reviews voice and copy.
- **Stage 7** — **Chairman** publish gate.

Head of UX polices whether the reader can read it. Fact-Check
polices what is true. Standards Editor polices how it reads.
Chairman approves what publishes.

Decision rights, escalation triggers, and cross-vertical dispute
resolution are in `.council/03_escalation_matrix.md`. Conflict of
interest disclosures are mandatory per the same file.

## The Council, at a glance

| Slug | Role | Tools (summary) |
|---|---|---|
| `chairman` | Editor-in-Chief; final publish gate; brand voice owner | All |
| `managing-editor` | Newsroom ops; brief routing; calendar | Read, Write, Edit, Glob, Grep, Task |
| `head-of-research` | Firecrawl-driven dossiers; source archive | Read, Write, Glob, Grep, WebFetch + Firecrawl |
| `seo-strategist` | Keyword spec; internal linking; schema | Read, Write, Edit, Glob, Grep, WebFetch |
| `travel-experiences-editor` | Skywards/Etihad/hotel + Dubai experiences | Read, Write, Edit, Glob, Grep, narrow Bash |
| `business-realestate-editor` | Banks, salary-transfer, Golden Visa, freezones | Read, Write, Edit, Glob, Grep, narrow Bash |
| `lifestyle-culture-editor` | Dining, DSF, Ramadan, expat onboarding | Read, Write, Edit, Glob, Grep, narrow Bash |
| `airline-news-editor` | Airline & airline-loyalty news desk (UAE nexus) | Read, Write, Edit, Glob, Grep, narrow Bash |
| `hotel-news-editor` | Hotel-loyalty & property news desk (UAE/GCC nexus) | Read, Write, Edit, Glob, Grep, narrow Bash |
| `technical-lead` | Schema, sitemap, perf, deploy | Read, Write, Edit, Bash, Glob, Grep |
| `fact-checker` | Verifies every claim against primary source | Read, Edit, Glob, Grep, WebFetch |
| `standards-editor` | House voice, copy chief, kill-list, microcopy review | Read, Edit, Glob, Grep |
| `head-of-ux` | Visual hierarchy, scannability, navigation flow, mobile-first | Read, Edit, Glob, Grep, narrow Bash |
| `growth-analytics-lead` | Traffic memo, decay watch, refresh queue | Read, Write, Edit, Glob, Grep, WebFetch |

Full prompts, decision rights, and output formats per agent are in
`.claude/agents/<slug>.md`.

## Slash commands

Available in `.claude/commands/`:

- `/brief <topic>` — Managing Editor opens a content brief and
  assigns a section editor.
- `/research <slug>` — Head of Research begins a dossier on an open
  brief.
- `/publish <slug>` — orchestrates the full pipeline (Stages 3–9 of
  `02_workflow.md`); halts at the Chairman gate.
- `/council <topic>` — convenes a multi-agent review when a topic
  spans more than one editor or requires cross-functional input.

## How to read this Charter

A new contributor (Claude or human) gets to working level in two
hours by reading, in order:

1. This file (Part I, top to bottom).
2. `.council/00_state_of_the_site.md` — what is actually shipped.
3. `.council/01_editorial_standards.md` — the house style.
4. `.council/02_workflow.md` — how a piece moves from intake to
   publish.
5. `.council/03_escalation_matrix.md` — who decides what.
6. `.council/04_content_taxonomy.md` — categories, tags, pillar
   pages.
7. The relevant `.claude/agents/<your-role>.md`.
8. `.council/research/2026-05/` — the first archived dossiers,
   for tone of what "good" looks like.

## Charter amendment

Anything in Part I changes only by Chairman decision, logged with
date and reasoning in a `## Amendments` section appended to this
file. Operating documents under `.council/` and agent prompts under
`.claude/agents/` are amendable by the role owner with Chairman
sign-off; commit messages must reference the policy file changed.

---

# Part II — Engineering reference

This section is the technical operating manual. Future Claude Code
instances making code changes (not editorial decisions) start here.

## Commands

Node 22 (see `.nvmrc`). All commands run from repo root.

```bash
npm install
npm run dev            # astro dev — http://localhost:4321
npm run build          # astro build → dist/, then postbuild runs pagefind
npm run check          # astro check — TS + content-collection Zod validation (run before pushing)
npm test               # node --test on tests/**/*.test.ts via tsx (no Vitest)

# Phase 2 scrapers (require FIRECRAWL_API_KEY; use "skip" for a dry run)
FIRECRAWL_API_KEY=skip npm run scrape:fab
npm run scrape:propose # merges latest data/scraped/<bank>/*.json into src/data/cards.json + writes PR_BODY.md
```

Run a single test file: `node --import tsx --test tests/scrape/_normaliser.test.ts`.

## Claude Code automation (`.claude/`)

Added 4 October 2026 from the `claude-code-setup` recommender:

- **SessionStart** (`.claude/hooks/session-start.sh`): `npm install` in cloud
  sessions only, so `check`, `test` and `build` work from the first turn.
  Synchronous on purpose — a session never races an install.
- **PreToolUse** (`guard-frozen.mjs`): refuses Edit/Write on
  `data/monitor/monitors.json`, `data/news-monitor/state.json` (frozen
  migration seeds) and `package-lock.json` (npm-generated). It does not see
  shell writes; the rule in "The automation-state branch" still applies.
- **PostToolUse** (`validate-cards.mjs`): after an edit to
  `src/data/cards.json`, loads it through the real Zod schema in
  `src/lib/cardsData.ts` (~0.5 s) and reports the failing field paths.
- **Skills**: `/signoff` (PR sign-off block and tier), `/add-card` (L2 + L3
  checklist), `web-design-guidelines` (UI code review), `ui-ux-pro-max`
  (offline style / palette / font-pairing lookup, vendored at `477bcb2`; a
  keyword-matched reference, not a decision-maker — see its preamble),
  `taste-skill` (full anti-slop / motion skill, vendored at `ce26fc2`, used
  in its redesign-preserve mode under a house preamble).
- **Motion layer** (redesign Phase 1, `.council/briefs/2026-10-04-redesign-
  ledger-editorial.md`): CSS at the end of `global.css` plus one module in
  `BaseLayout.astro` — hero entrance, scroll reveal (`.dp-reveal`), number
  ticker (`data-count`), cursor spotlight and lift on `.dp-dir-tile` /
  `.dp-tool`. Transform/opacity only, visible without JS, off under
  `prefers-reduced-motion`. Astro inlines the module, so it is one more
  executable inline script for the CSP inventory.
- **Motion, after the 7 October 2026 UX review.** On 6 October GSAP +
  Lenis were added site-wide (smooth scroll, word-by-word headings, a pinned
  picks row, magnetic buttons, card tilt, count-ups, a gold glint) and a
  full-bleed photo "stage" was put on every page head. The next day the
  Chairman said "to be honest i am not happy"; the Head of UX and an independent design
  review both found the site read as several design systems stacked
  together, with motion that made a finance reference feel like a demo.
  **All of that was removed and GSAP/Lenis uninstalled.** What remains:
  the CSS scroll reveal on tiles (`.dp-reveal`), the homepage scroll-played
  video (deck and buttons now on its first screen; 200svh track on
  phones), `src/scripts/reading.ts` (gold reading-progress bar and "In this
  guide" highlight, no library), and the calculator islands' `Tween` /
  `useFlip` in `src/components/islands/motion.tsx` (feedback on the
  reader's own input; the animated copy is `aria-hidden` beside an
  `sr-only` final value). The photo stage (`.dp-stage`, `src/lib/stage.ts`)
  now appears only on pages that own a licensed photograph (bank hubs,
  programmes, story articles), static and short on phones. Do not
  reintroduce decorative motion without a Chairman ruling.
- **Homepage motion, 9 October 2026 (Chairman ruling in-session: "make it
  look exciting some cool animations").** Below the hero only, in
  `src/pages/index.astro`: each section stages its entry as it scrolls in
  (kicker rule draws, heading sharpens from a blur, rows and tiles rise in
  turn, a gold hairline sweeps each row once), the three card faces deal in
  like a hand and tilt toward a fine pointer with a gold sheen, and the
  proof and closing figures count up (`aria-hidden` copy beside an
  `sr-only` final value). Transform / opacity / filter only, no library,
  scroll never touched; sections already on screen render final, so
  nothing flashes, and reduced motion or no JS shows the final state. The
  rest of the site stays calm.
- **Fonts are self-hosted** (`@fontsource-variable/newsreader`, `/geist`,
  imported in `BaseLayout.astro` with the two Latin files preloaded).
  Google Fonts with `display=optional` left many first visits in
  Georgia/system-ui.
- **MCP**: `context7` in `.mcp.json` for current Astro 7 / Tailwind 4 docs.
  `mcp.context7.com` is denied by the web environment's egress policy as of
  4 October 2026, so it works from a workstation only until the host is
  allowlisted.
- **MCP**: `21st` (21st.dev Magic, UI component generation) in `.mcp.json`.
  The key is read from the `API_KEY_21ST` environment variable and is
  never committed. `21st.dev` is also egress-blocked in web sessions as of
  4 October 2026. Its output is React + Tailwind: under the 2026-07-25
  amendment it is a **mockup**, rebuilt in the house idiom (Astro / Preact,
  CSS tokens) before anything ships. The 21st plugin's seven skills
  (`21st-ui-explore`, `-ui-build`, `-ui-review`, `-ai`, `-cli-use`,
  `-design-sync`, `-registry`) are vendored at `f76b07a` under the same rules;
  publishing anything to 21st.dev needs the Chairman's approval each time.

## Audit harness (opt-in)

Reproducible UI/UX, accessibility, performance and link probes live under
`scripts/audit/` and `scripts/ci/check-{fragments,external-links}.mjs`, added
as the recurrence guard for the 2026-09-06 site-wide audit
(`.council/research/2026-09/site-audit-uiux-2026-09-06.md`). They are
**opt-in** — `npm run audit:render`, `audit:lighthouse`,
`audit:links:fragments`, `audit:static`, `audit:links:external`,
`audit:all` — and are deliberately not wired into `build`, `postbuild` or
`pr-checks`. Outputs go to the gitignored `audit-output/`; curated JSON for a
filed audit is copied to `.council/research/<month>/<audit>-evidence/`. The
external-link sweep only tells the truth from GitHub Actions
(`.github/workflows/link-audit.yml`, Monday cron + dispatch, never writes to
the repo) because the web sandbox's egress allowlist blocks nearly every
issuer host. `playwright` is pinned exactly (1.56.1) because its bundled
Chromium build 1194 is the one pre-installed in the web session; `DP_CHROME_PATH`
overrides. `public/_headers` **ships** since 15 September 2026 (Chairman
ruling R7): the four static headers plus a 7-day HSTS with no preload and
no subdomains. **An enforced Content-Security-Policy ships since 11 October
2026** (Chairman direction in-session, "all and then merge it"): it is not in
`public/_headers` but appended to `dist/_headers` in `postbuild` by
`scripts/build/csp-hashes.mjs`, which hashes every executable inline
`<script>` in `dist/` into `script-src` (no `'unsafe-inline'` for script),
fails the build on any inline `on*=` attribute or a header over Cloudflare's
2,000 characters, and is tested in `tests/build/csp-hashes.test.ts`. The
logo `onerror` fallback is now a capture-phase listener in `BaseLayout.astro`
keyed on `data-logo-fallback`. Never add an inline event handler, and add a
new third-party origin to `THIRD_PARTY` in that script or it will be blocked.
The paragraph below is the history of how it got there. The external sweep reports a host on which
**every** link (two or more) timed out as `unverifiable`, not broken:
emirates.com and etihad.com tarpit data-centre clients, and on 21
September 2026 that was ten of the thirteen "broken" links in #364 while
the press-rooms monitor read the same host fine. A lone timeout, or a
timeout on a host that answered another link, stays broken
(`reclassifyHostWideTimeouts()`). **The inventory R7 asked for is done** —
`.council/research/2026-09/csp-inline-script-inventory-2026-09-17.md` — and
it moved the problem: the inline `<script>` blocks are trivial (11
executable, 175 of the 186 are non-executable `ld+json`/`json` that
`script-src` does not govern), but the site renders **3,625 inline
event-handler attributes**, which no hash or nonce can ever allow. 3,402
are the `onerror` logo fallback in `BankLogo.astro` / `ProgrammeLogo.astro`
that six text-placeholder issuers depend on, and 223 are the stylesheet
preload flip in `BaseLayout.astro`. A strict CSP therefore needs both
handlers moved into hashed scripts and a build-time hash list first — it is
a brief, not a header edit. See `scripts/audit/README.md`.

## Stale-offer sweep (prose dates)

Deals (`expiresOn`) and news (`staleAfter`) have calendar sweeps; prose on
programme pages, bank hubs, guides, card reviews, page templates and
`cards.json` free text has none. On 1 November 2026 five such sentences
still described ended offers ("Until 31 October 2026 those transfers carry
a bonus") while the news posts on the same offers had been closed on time.
`scripts/ci/check-stale-offers.mjs` (`npm run check:stale-offers`) flags a
past date after a running-offer word ("until", "to", "by", "ends", "valid
until") unless the sentence already reads as past tense. It runs weekly in
`.github/workflows/stale-offers.yml` and reports to one rolling
`stale-offers` issue; it is deliberately not in `npm test`, because a date
passing would turn unrelated PRs red. Clear a finding by rewriting the
sentence, or record a correct one (a worked example, a historical record)
in `scripts/ci/stale-offers.allow.json` with a reason. Run it before
closing any offer sweep, not just after.

## Architecture — the three-layer card model

The card system is the most non-obvious thing in the repo. Cards live
in **two files** that are joined by slug at render time:

- **L2 — `src/data/cards.json`** — canonical machine-readable card
  attributes (fees, earn rates, eligibility, perks, sources). Loaded
  and Zod-validated at module load by `src/lib/cardsData.ts`; module
  load **fails fast** on schema drift.
- **L3 — `src/content/cards/<slug>.mdx`** — editorial prose only.
  Frontmatter is intentionally tiny (`slug`, `pros`, `cons`,
  `editorTake`, `verifiedBy`); see `src/content.config.ts`. Do not
  duplicate L2 fields here.

Pages join L2 + L3 by slug. When adding a card, the slug must match
between `src/data/cards.json` and `src/content/cards/<slug>.mdx`.

### Provenance & the scrape merge contract

`cards.json` entries carry a `_provenance` map per top-level field
with values `scraped | editor-confirmed | editor-corrected |
needs-review | editor-confirmed-null` (the fifth value, ratified
12 June 2026, marks a deliberate editor null — e.g. an expired
welcome cycle — that the weekly scrape must preserve). The merge
rules in
`scripts/scrape/propose-changes.ts` are load-bearing:

- Editor-confirmed / editor-corrected fields are **never**
  overwritten by a scrape — with one deliberate exemption below.
- **`lastVerified` always refreshes**, whatever its provenance
  (`ALWAYS_REFRESHABLE` in `scripts/scrape/propose-changes.ts`). It is
  a freshness *stamp*, not a claim about the product, and freezing it
  inverts its purpose: once marked `editor-confirmed` the date could
  never advance, so the 90-day staleness chip on `SpecCard.astro`
  became unclearable by any automated means. Found 2026-08-04 with 31
  cards two weeks from going amber and no mechanism able to refresh
  them. A scrape that re-read the source *has* re-verified the card,
  which is exactly what the field records. Keep that set narrow —
  anything asserting something about the product stays behind the
  guard.
- Typed editor fields (`annualFeeWaiver`, `_features`) are not written by
  the scraper directly. The scraper produces free-text equivalents under
  `_scraped_freetext.*` for the editor to type up by hand.
- `welcomeBonus` is the deliberate exception. It was restored to
  `SCRAPED_FIELDS` on 8 May 2026 after the normaliser's deterministic
  `parseWelcomeBonus()` path was validated. The raw wording still lands in
  `_scraped_freetext.welcomeBonus` so an editor can audit the structured
  parse against the source copy.
- **The currency token is defined once**, as `AED` in `_normaliser.ts`, and
  interpolated into every pattern that needs it. Until 17 September 2026
  there were five independent copies of `AED\s*` in that file plus a sixth
  in `parseAED` over in `_lib.ts`, so fixing `parseAED` for markdown
  emphasis on the 16th changed nothing for welcome bonuses — that path
  never called it, and the ADCB warnings survived a fix reported as
  addressing them. Add a currency phrasing in one place or it will not
  hold. The token carries the emphasis marks (`_AED_`, `**AED**`) because
  ADCB writes them on every product page; stripping emphasis from the whole
  input instead would break `parseMinSalary`'s FAB bold layout, which reads
  `**` as its signal.
- **`parseWelcomeBonus()` refuses more than it accepts, on purpose.** It
  types a bonus only when the copy is unambiguous, and three refusals are
  asserted in `tests/scrape/_normaliser.test.ts` against real scraped
  strings: two different figures in one sentence (ADCB Shukran quotes
  AED 1,200 for one segment and AED 1,000 for another — an editorial call),
  a "welcome bonus" phrase followed by unrelated copy whose nearest figure
  is the **annual fee** (ADCB Betaqti — a looser regex would have typed
  AED 2,100 as a welcome bonus and looked like the fix working), and
  scrape debris. A figure that reaches `cards.json` wrong is worse than a
  figure an editor has to type by hand.
- `_features` is a Zod discriminated union (14 typed perk types —
  lounge access, cinema BOGO, hotel discount, etc.) defined in
  `src/lib/cardsData.ts`. The matcher reads only this; free-text
  `perks[]` is a fallback.

When editing card data: if you confirm a scraped value, flip its
`_provenance` entry from `scraped` to `editor-confirmed` so the next
weekly scrape preserves it.

## Scrape pipeline (Phase 2)

```
scripts/scrape/<bank>.ts      # entry point per bank — reads banks/<bank>.urls.json
scripts/scrape/_lib.ts        # Firecrawl client + pure parsers (parseAED, parseMinSalary, ...)
scripts/scrape/_normaliser.ts # raw markdown → cards.json shape + parseWelcomeBonus
scripts/scrape/propose-changes.ts # merges latest scrape into cards.json, writes PR_BODY.md
data/scraped/<bank>/<ts>.json # scraper output (gitignored except .gitkeep)
.github/workflows/scrape.yml  # weekly cron (Sun 23:00 UTC) — opens a PR, never auto-merges
```

`FIRECRAWL_API_KEY=skip` short-circuits all network calls and returns
`status: "fail"` from `firecrawlFetch` — useful for wiring tests
without burning quota. The workflow always commits `LATEST_RUN.log`
and `LATEST_SCRAPE.md` for outside-runner debugging — to the
`automation-state` branch, not main (see §"The automation-state
branch" below).

`scripts/` and `tests/` are excluded from `tsconfig.json` (they run
via `tsx`), so type checks there happen at runtime in tests, not via
`astro check`.

The weekly workflow iterates `scripts/scrape/banks.registry.json` —
**all twelve covered banks** as of 2 July 2026 (fab, enbd, adcb,
mashreq, hsbc, rakbank, cbd, dib, adib, citi, standard-chartered,
emirates-islamic), completing the rollout in
`.council/research/2026-05/scrape-accuracy-brief.md`. Islamic banks
(DIB / ADIB / Emirates Islamic) are handled by the profit-rate
anti-trigger and the `soc` URL rule in `_normaliser.ts`; per-bank
gotchas live in `scripts/scrape/banks/<slug>.notes.md`.

## Monitoring (event-driven, since 2026-08)

Scheduled scraping used to be the only way we learned that a bank had
changed anything — which is why the ADCB FX error (0.525% published
against a Schedule of Fees saying 2.99%) sat live until a sweep caught
it. Seven Firecrawl monitors now watch the sources directly and the
scrape runs *in response*:

| Monitor | URLs | Cadence | On change |
|---|---|---|---|
| `dubaipoints-fee-docs` | 12 KFS / SoF documents | 1st of month 12:00 UTC | issue + auto-scrape that bank |
| `dubaipoints-product-pages` | 57 card product pages | 1st + 15th 09:00 UTC | issue + auto-scrape that bank |
| `dubaipoints-offers` | 12 bank offers/promotions pages | Mon + Thu 13:00 UTC | issue → editor, **no** auto-scrape |
| `dubaipoints-salary-transfer` | 19 bank salary-transfer pages + T&Cs | 8th + 22nd 11:00 UTC | issue → editor, **no** auto-scrape |
| `dubaipoints-press-rooms` | 8 issuer press indexes | Mon/Wed/Fri 14:00 UTC | news digest → desks |
| `dubaipoints-programme-offers` | 6 loyalty-programme promo indexes | Wed 10:00 UTC | news digest → desks, **no** auto-scrape |
| `dubaipoints-press-rooms-weekly` | 2 second-tier newsrooms (Air Arabia, IHG) | Thu 10:00 UTC | news digest → desks |

**Cadence cut, 26 September 2026 — the owner's instruction was "be tight
with usage".** Priced from the measured per-check actuals below, the fleet
went from ~2,100 to ~770 credits/month: fee-docs weekly → monthly (12 PDFs
at ~110 a check, documents versioned quarterly), offers daily → twice a
week, press-rooms daily → three times a week with flydubai and Hilton
dropped (their RSS is already read free by the news monitor), and
product-pages / salary-transfer weekly → twice a month. The price is
latency: a welcome-bonus or salary-transfer change can now sit up to ~2
weeks before it is flagged, a fee change up to a month. Day-of-month
schedules keep day-of-week `*`, because standard cron ORs the two fields
when both are set (asserted in `tests/monitor/coverage.test.ts`). The
fleet cap in `setup.mjs` followed the fleet down to 1,000.

**Sessions are the other meter.** August's `Connected app` usage — Claude
sessions through the Firecrawl MCP — was 3,376 credits, more than this
whole fleet now costs in a month. Read a public page through
`fetch-sources.yml` first (free, see "Reading a primary source" below);
reach for Firecrawl in-session only for a page that refuses a plain
fetch.

```
scripts/monitor/setup.mjs            # idempotent provisioning (FIRECRAWL_API_KEY=skip to dry-run)
scripts/monitor/poll.mjs             # reads check results, routes them, emits banks to scrape
scripts/monitor/_routing.mjs         # routing sets + registry readers (pure; tests/monitor/)
scripts/monitor/_discover.mjs        # shared discovery core (map → rank → propose)
scripts/monitor/discover-offers.mjs  # one-off offers-URL discovery, human-confirmed
scripts/monitor/discover-salary-transfer.mjs # ditto for salary-transfer; KEEPS T&C PDFs
scripts/monitor/offers.registry.json # confirmed offers URLs (per bank, not per card)
scripts/monitor/salary-transfer.registry.json # confirmed salary-transfer URLs (per bank)
data/monitor/monitors.json           # monitor IDs (canonical on the automation-state branch)
data/monitor/state.json              # seen checks, baseline flags, reported credits (ditto)
.github/workflows/monitor.yml        # daily poll → issue → gh workflow run scrape.yml -f bank=<slug>
```

Both registries ship **empty**. `setup.mjs` skips a monitor with no URLs,
so `offers` and `salary-transfer` are provisioned only once someone has
confirmed each URL by hand — a monitor pointed at a guessed page is worse
than none, because we would then trust it. The `discover-*.mjs` scripts
propose candidates (~12 credits, one map call per bank); they never write
a registry.

The two surfaces reject different things, and the inversion is
deliberate: offers discovery drops `.pdf` / `/terms` / `/tnc` as noise
around the landing page, while salary-transfer discovery **keeps** them,
because the salary bands, payout months and clawback terms live in the
T&C document (DIB's shipped `sourceUrl` is a PDF). Collapsing the two
reject rules into one fails `tests/monitor/discover.test.ts`.

**The §6 boundary is the whole design.** Firecrawl offers JSON-mode
change tracking that would hand us
`{"annualFee": {"previous": "AED 500", "current": "AED 750"}}` directly.
That is LLM extraction and we **do not use it**. Monitors run in
markdown mode — a deterministic unified diff. The `goal` on each monitor
drives Firecrawl's judge, used *only* to suppress alert noise; its
opinion never becomes a fact. Every number still comes from the regex
parsers in `scripts/scrape/_lib.ts` / `_normaliser.ts`.

**A dropped check is a lost change, not a late one.** `poll.mjs` reads
checks whose status is `completed` **or `partial`** — a partial check is a
completed check with a hole in it, and every page that did scrape still
carries its diff and its judgment. This is not a nicety: the *next* check
diffs against *this* check's scrape, so a page the poller never reads has
no later run that can surface it. That is exactly how ADCB's Essential
Cashback welcome bonus went from AED 300 to AED 250 unseen on 6 September
2026 — the monitor caught it, `meaningful: true` at high confidence, and
the poller asked the API only for `completed` while one unrelated page in
that run had errored. Found by hand on 13 September, fixed on the 15th.
Four rules follow, asserted in `tests/monitor/coverage.test.ts` and driven
end to end against the real script in `tests/monitor/poll.test.ts`.

1. `partial` is readable.
2. **The listing asks for each status by name.** The API's `status` query
   parameter takes ONE value, and omitting it does not mean "all" — an
   unfiltered `GET /checks` returns completed checks and leaves `partial`
   out. The first attempt at this fix merely dropped `?status=completed`,
   merged on that basis, and did nothing: the next poll printed
   "[product-pages] no new checks" and the 6 September check stayed
   invisible. `checkListQueries()` now issues one request per readable
   status and merges them, newest first. Reading checks costs no credits,
   so the extra request is free.
3. The changed-page fetch asks for more than the check says changed and
   verifies the count it got back.
4. Any page the check could not read is written into the digest under
   **Coverage gaps**, kept separate from findings because "we do not know
   whether this moved" is a worse signal than "this moved", not a milder
   one.

One warning for anyone extending `tests/monitor/poll.test.ts`: **its
stand-in API must refuse what the real one refuses.** The first version
answered any `/checks` request with the partial check regardless of
`status`, so it was more permissive than the service it stood for, and all
three of its assertions passed against a poller that did not work against
the live API. A fake that answers requests the real service would refuse
proves nothing.

The monitor answers *"did something move?"*. The scraper answers *"what
is it now?"*. Those stay separate, and nothing in `scripts/monitor/`
writes to `cards.json`.

**A digest nobody reads is the failure this pipeline exists to prevent.**
`monitor.yml` and `news-monitor.yml` raise a GitHub issue carrying the
digest body; until 22 September 2026 they did it as
`gh issue create --label "card-change" || echo "issue creation failed"`.
Neither `card-change` nor `news-digest` existed as a repository label, so
`gh` refused client-side, the `|| echo` swallowed it, and **every run
since the workflow shipped reported green while telling nobody**. 42
digests accumulated on `automation-state`, including nine `offers`
findings over 18–22 September — four of them the Emirates Islamic page
dropping the Switch Cashback welcome bonus that `cards.json` still
published. Found only because someone asked why the site had stopped
updating.

Both labels now exist, and all three issue-raising steps use the ladder
the deal-expiry, link-audit and news-expiry workflows already had: try
with the label, **fall back to an unlabelled issue** so the finding still
reaches a human, and only then fail the step with an `::error`
annotation. An unlabelled issue beats no issue; a red run beats a green
lie. Never reintroduce a bare `|| echo` on an alert path.

**One rolling issue per label, not one per run** (26 September 2026).
With three crons raising digests, fresh-issue-per-run put eleven open
digests in the list in five days and the reader could no longer tell what
was new. `scripts/ci/post-digest.sh` now appends each digest as a comment
on the label's open issue (a comment notifies like a new issue) and moves
the title to the latest stamp; it opens a new issue only when none is open.
**Closing the issue is how a human marks the digests handled.** The ladder
above sits underneath it unchanged — any failure to reach the rolling issue
falls through to labelled → unlabelled → red, asserted in
`tests/ci/post-digest.test.ts`.
Verified end to end on 22 September 2026: a dispatched `monitor.yml` run
on the fixed workflow opened issues #391 (card-change) and #392
(news-digest) on the first, labelled attempt.

**Offers are alert-only** because the merge contract says typed editor
fields (`welcomeBonus`, `annualFeeWaiver`, `_features`) are never
written by the scraper — it emits free text under `_scraped_freetext.*`
for an editor to type up. An offers change is a human's job, and also
tells the deals desk something is worth filing.

**Salary-transfer is alert-only for the same reason, with no exception to
argue about.** The `salaryTransferOffers` collection is typed editor
content end to end — salary bands, reward amounts, payout months,
clawback terms — and the scraper has no free-text equivalent for any of
it. Changes land in their own digest
(`.council/monitoring/salary-transfer-change-*.md`) rather than the card
one, because nothing in them reaches `cards.json`; owner is the
business-realestate editor, copy to the deals desk.

That both editor-typed monitors stay off the auto-scrape path is now an
asserted invariant, not a convention: `tests/monitor/routing.test.ts`
fails if either is added to `AUTO_SCRAPE`.

**Budget — and the estimate is not the bill.** Firecrawl's own estimate
is exactly **URLs × checks/month × 2**, where weekly is 5 checks and
daily is 30. That formula predicts the *reservation*, not the charge, and
the difference splits cleanly by content type. Measured actuals,
16 September 2026:

| Monitor | est/check | actual/check | ratio |
|---|---|---|---|
| fee-docs (PDF) | 24 | **110** | **4.6×** |
| salary-transfer (has T&C PDFs) | 36 | **64** | **1.8×** |
| product-pages (HTML) | 114 | 90–97 | 0.85× |
| press-rooms (HTML) | 18 | 14–16 | 0.85× |
| offers (HTML) | 24 | 12–18 | 0.6× |

**PDFs bill per page, not per URL.** HTML lands under the estimate
because the second credit is the judge and it is a worst case; a PDF
blows straight through it. An earlier version of this paragraph read
"the estimate is a worst case and actuals land lower" and cited
product-pages billing 90 against 110 — true, and generalised from the
one HTML case to the whole fleet. It understated the real bill by
roughly half.

Weekly fee-docs is the correction that follows. Daily, 12 PDFs cost
~3,300 credits/month — about two thirds of everything the fleet spends,
to re-read documents versioned quarterly ("Ver.46/February 2026").
Weekly costs ~475 and still catches a fee change inside seven days.
Salary-transfer stays weekly for the same reason it always did: these
promotions move on quarterly campaign cycles.

**Scheduling: one batch per hour, and the batch size is the variable.**
This API key carries **42 active monitors and only five are ours** — the
other 37 belong to an unrelated AI-governance research project and run
on `Asia/Dubai` time, clustering into 02:00–03:00 UTC. They are not the
problem, and blaming their count was the wrong read: they are many
*small search jobs*, already staggered. Ours are a handful of very large
*page batches*, and a 57-URL batch landing on a queue that is already a
few minutes behind is what turned their delay into Firecrawl's
concurrent-browser limit on 16 September 2026.

So the rule is **never two DubaiPoints monitors in the same hour**, with
every one of them inside 09:00–15:00 UTC where that fleet is silent. The
schedules live in `MONITOR_CRONS` (`scripts/monitor/_routing.mjs`) as
**explicit cron**, not the API's natural-language `text` field: the
create endpoint takes "either `cron` or `text`", and `text: "weekly"`
silently resolved to Sunday 00:00 UTC — which is how product-pages (57),
salary-transfer (19) and fee-docs (12) came to fire 88 URLs at the same
instant without anyone choosing that. `scheduleCollisions()` asserts the
invariant in `tests/monitor/coverage.test.ts`, including the subtle case
of a daily monitor landing on a weekly one's hour.

Nothing was ever lost to this — queued jobs still complete — but a
limit you are brushing against is a limit you will eventually exceed.
Before adding a monitor or moving one, add its cron to `MONITOR_CRONS`
and let the test place it; the estimate that matters is concurrency, not
credits.

**Provisioning must not re-send an unchanged URL list — doing so blinded
every monitor for weeks.** Firecrawl answers any `targets` in a PATCH by
*replacing* the monitor's target, and a new target has no scrape history:
the next check reports every page as `new` and diffs nothing. `setup.mjs`
sent the full list on every update, so every provisioning run — 15, 16,
22 and 23 September 2026, each made to change something else — silently
reset every monitor. Found 23 September only because a routine check
noticed that day's offers and press-rooms checks read `new: 12, changed: 0`
and `new: 10, changed: 0`. The weekly monitors were worse: product-pages
(`new: 54` on 20 Sep), fee-docs and salary-transfer had not diffed a page
since at least 13 September, and the 23rd's run reset them again, so their
first real comparison is 4–5 October. Three weeks blind on the fields this
pipeline exists to watch, every run green.

`setup.mjs` now reads each monitor's live URLs (free) and omits `targets`
when `sameUrlSet()` says nothing changed — verified that an update without
`targets` keeps the same target ID. A genuine URL change still replaces the
target, and the script says so. **Treat a provisioning run as costing each
changed monitor one blind cycle, and do not re-run it casually.**

Audit hold F-020 is answered on the ownership half: the other monitors
are that AI-governance project. The plan-tier half is still the account
owner's call — those 37 estimate ~18,330 credits/month on their own,
against a 5,000/month Hobby plan.

**Measured, 22 September 2026: 945 credits left of 5,000, with the billing
period (15 September – 15 October) 23 days from closing.** Resist the
obvious subtraction. 5,000 − 945 does **not** give 4,055 consumed since
the 15th — an earlier version of this paragraph said exactly that and
derived a ~580/day burn from it. The per-key history refutes it: the whole
of calendar September, its first fortnight included, totals 3,736 credits
(2,228 `Default` + 1,508 `Connected app`), which is *less* than the
subtraction claims for a strictly shorter window. The balance did not open
the period at a full 5,000, so it is not a period-to-date meter. Two
readings hours apart on the 22nd both returned exactly 945, which a
~580/day burn would not do.

**Correction, 23 September 2026: the rule this paragraph drew from that —
"read the burn from history, never from the balance" — was wrong too.**
A day later the two meters disagreed in the *opposite* direction: the
per-key history rose by only 65 credits (60 of them this session's own
MCP calls), while the balance fell 345, from 945 to 600. Neither meter
reconciles with the other, in either direction. The likeliest explanation
is that monitor *reservations* debit the balance without appearing in
usage history — the Budget section below already establishes that the
estimate is a reservation — but that is unconfirmed and only the account
owner can see it in the dashboard. What holds: **the balance is what is
spendable, and when it reaches zero every monitor returns
`skipped_no_credits`.** Report both numbers; derive a daily burn from
neither.

What the history does support: August ran 11,321 credits against the
5,000 plan (7,945 on the `Default` key, 3,376 on `Connected app`, which
is the MCP channel — i.e. Claude sessions), so the overrun is structural
and predates this note, and our own fleet is a small part of it — a full
poll on the 22nd reported 29 credits. Until the plan tier or the key
split is decided, expect checks to start returning `skipped_no_credits`
and the change-signal pipeline to stop silently. Tracked in issue #389.

Two guards in `setup.mjs`, and the second exists because the first could
not fire. `MAX_ESTIMATED_CREDITS` (1,600) is **per monitor** and the
largest single monitor estimates 720, so it had never once triggered
while the fleet total went unchecked. `MAX_TOTAL_ESTIMATED_CREDITS`
(3,000) now caps the **sum**, and sits only ~260 above today's fleet on
purpose: the next material URL addition should stop there and force
audit hold F-020 (plan tier, and who owns the other monitors on this API
key) to be answered rather than grow the bill on an assumption. Raising
it is the account owner's call. The dry run's local estimate uses the
same arithmetic as the API, so `FIRECRAWL_API_KEY=skip` now predicts the
number the guard will test — it previously under-reported it by roughly
half.

`scrape.yml` dropped from monthly to **quarterly** as the backstop for
what monitors structurally cannot see: a restructured page, a moved URL,
a monitor that silently stopped.

### The automation-state branch

Since 6 August 2026 `council-signoff` is a **required status check** on
main, and required checks block every direct push — including the
github-actions bot. Classic branch protection has no per-actor bypass
for status checks and this repo's ruleset bypass picker does not offer
the GitHub Actions app, so the workflows that used to commit machine
state straight to main now write to the unprotected orphan branch
**`automation-state`** via `scripts/ci/automation-state.sh`
(`restore` before a run, `save` after). Main only changes via pull
request — that is now an invariant, not a habit.

Canonical there: `data/monitor/` (monitors.json, state.json),
`data/news-monitor/state.json`, new `.council/monitoring/` digests,
`LATEST_RUN.log`, `LATEST_SCRAPE.md`. The copies of
`data/monitor/monitors.json` and `data/news-monitor/state.json` still
on main are **frozen migration seeds** (they let the branch
self-bootstrap); do not update them, and read the branch for current
values: `git fetch origin automation-state`. Digests still reach
humans as GitHub issues carrying the full digest body — the branch is
the archive, not the alert.

Consequence for the imagery workflows (`seed-images-*`,
`gen-ai-image.yml`, `refetch-image.yml`, `fetch-partner-logo.yml`,
`seed-logos.yml`): they commit real site content, which belongs on
main via review — so **dispatch them with a non-main `branch` input**
and PR the result. Dispatched against main they now fail at the push
step by design.

### Firecrawl credentials — three separate channels

The same Firecrawl Hobby subscription (5,000 credits/month, billing
period running **15th to 15th** — an earlier version of this line said
the 20th, corrected 22 September 2026 against the live
`firecrawl_credit_usage` reading) is consumed through three independent
credential channels. Setting one does not set the others.

| Channel | Used by | Where to configure |
|---|---|---|
| GitHub Actions secret | Monthly cron in `.github/workflows/scrape.yml` | Repo settings → Secrets → Actions → `FIRECRAWL_API_KEY` |
| Claude Code on the web MCP server | Firecrawl tools inside a Claude Code session (Head of Research) | Environment config → env var `FIRECRAWL_API_KEY` (read at container boot — new sessions only) |
| Local dev shell | `npm run scrape:fab` from a workstation | `.env` or shell export |

If a Claude Code session reports "Unauthorized: Invalid token" or the
Firecrawl MCP tools disappear, the session's MCP credential is the
problem — not the GitHub Actions secret. Fix is to set the env var in
the environment configuration and **start a new session**; MCP servers
read credentials at container boot.

> Status (2026-06-11): **verified.** Hobby plan subscribed. GitHub
> Actions secret provisioned. MCP server token in Claude Code on the
> web environment confirmed working — live `firecrawl_scrape` of
> headforpoints.com returned 200 on 11 June 2026. Note (superseded, see
> below): the MCP tools were observed available to the **main session
> only**; sub-agents did not inherit them.
>
> Correction (2026-09-06 audit): Workflow/Agent sub-agents **can** now
> call the Firecrawl MCP tools — a sub-agent probe scraped `/about/` for
> 1 credit in-session. Charter §2 (Firecrawl is the Research arm's) is a
> role rule, not a runtime limit; a sub-agent acting for Head of Research
> may hold it. The 60-second MCP transport timeout still applies per call,
> so long crawls are chunked (≤ 25 pages) or run through Actions.

## Imagery pipeline

Every image on the site is a row in `data/stock/manifest.json`, loaded
and Zod-validated at module load by `src/lib/stockManifest.ts` — same
fail-fast contract as `cards.json`. Two scripts write to it:

```bash
# Licensed photography (Pexels). PEXELS_API_KEY=skip for a dry run.
npm run fetch:stock -- --slug bank-adcb --query "..." --alt "..."

# AI illustration (fal.ai). FAL_KEY=skip for a dry run.
npm run gen:ai -- --slug guide-fx-concept --prompt "..." --alt "..." [--model fal-ai/flux/dev]
```

They land in different places on purpose: photographs at
`public/images/stock/`, illustration at `public/images/ai/` with
`source: "ai-generated"`.

**Before generating anything, read
`.council/sops/ai-illustration-art-direction.md`.** fal.ai bills per
render and the house register is photographic, not flat vector — the
first real image cost four dispatches because the brief described a
concept instead of a composition, and because a model problem was
re-worded twice rather than switched. The SOP carries the six-field
brief, the composition rules, and the rule that two identical failures
mean changing the model rather than the adjectives. Default model is
`fal-ai/recraft-v3`. The 2026-07-29 amendment's guarantees are
enforced in code, not by habit:

- The manifest schema **rejects** an AI entry missing `generator` or
  `prompt`, or one filed outside `images/ai/`.
- `generate-ai.ts` **refuses** prompts naming a real issuer, carrier,
  hotel brand, product surface, document, person, or brand mark
  (`bannedSubjects()`, covered by `tests/images/ai-subject-guard.test.ts`).
  The regex is a tripwire for the obvious cases — an image that could
  be mistaken for evidence is a §10 kill whether or not it fired.
- `StockImage.astro` renders the "Illustration: generated with … · not
  a photograph" label for any AI entry, so the label travels with the
  image rather than depending on a call site remembering it.
  (`ImageCredit.astro` also splits photo credits from AI labels, but it
  is not currently mounted on any page.)

### fal.ai credentials — two channels, and only one of them works from a web session

`FAL_KEY` is separate from every other credential in this repo. Unlike
Firecrawl there is **no MCP channel** — fal.ai is a plain REST API, not
a connector, so there is nothing to "enable" inside Claude Code.

| Channel | Used by | Where to configure | Works? |
|---|---|---|---|
| GitHub Actions secret | `.github/workflows/gen-ai-image.yml` (manual dispatch) | Repo settings → Secrets → Actions → `FAL_KEY` | ✅ |
| Local dev shell | `npm run gen:ai` from a workstation | `.env` or shell export | ✅ |
| Claude Code web session env var | — | — | ❌ see below |

Setting `FAL_KEY` in the Claude Code environment config does **not**
enable generation from a web session: `fal.run` returns `000` (no
resolve) from the runtime, the same allowlist class as
`api.pexels.com`. That is why every Pexels seed has gone through
Actions rather than a local `npm run fetch:stock`, and AI generation
inherits the identical constraint. GitHub's runners use different
egress and are unaffected.

Add `fal.run` to the allowlist request in the network-allowlist
section below if in-session generation ever becomes worth having; it
is not required for the pipeline to work.

## Reading a primary source the sandbox cannot reach

`.github/workflows/fetch-sources.yml` (manual dispatch, `urls` input, up to
ten https URLs) prints each page's readable text — PDFs via `pdftotext` —
into its job log. A web session dispatches it and reads the log through the
GitHub API. It costs no Firecrawl credits, writes nothing, and runs no LLM:
it shows what the page says, and every figure is still read from that text
by a person or a regex (Charter §6). Added 26 September 2026, when the
Firecrawl balance went negative and the news desks held a digest of flydubai
headlines they were allowed to cite but had no way to read.

## Content collections

Eight collections are declared in `src/content.config.ts` using the
Astro Content Layer (`glob` loader): `banks`, `cards`, `programs`,
`deals`, `guides`, `salaryTransferOffers`,
`salaryTransferOfferHistory`, `bankReputation`. They use
`reference()` for cross-collection links (e.g. a `deal` references a
`bank`, a `card`'s editorial layer is joined to L2 by slug).

Salary-transfer offers and their history share the same Zod shape
(`SalaryTransferOfferShape`); the history variant just pins
`archived: true` and adds an optional `archivedReason`.

## Editorial conventions baked into the UI

These come from `EDITORIAL.md` and are enforced by visual-design
code, not lint rules — match them when adding pages:

- **One visual idiom.** Use the `.dp-*` classes defined in
  `src/styles/global.css` (`.dp-article`, `.dp-article-head`,
  `.dp-stats`, `.dp-take`, `.dp-data-table`, `.dp-dir-grid`, etc.).
  **Do not** introduce Tailwind slate utilities in long-form pages
  or layouts. Colours come from CSS custom properties (`--ink`,
  `--brand`, `--gold`, ...), not Tailwind palette utilities.
- **Two-accent system.** `--green` (`#1f3a4d`, navy)
  is the **primary brand accent** — eyebrows, links, "Our take"
  label, hover, focus, hero kickers, success states. `--gold`
  (`#b8842a`) is the secondary trust-signal accent — Verified chip,
  affiliate asterisk, gold-callout boxes (e.g. salary-transfer offer
  on bank hubs). Each colour has a single job — don't mix them in
  one element. The legacy electric-blue `--brand` token survives
  only as a fallback alias to `--link`; new code uses `--green`.
- **Type.** Newsreader (serif) for headlines / eyebrows / "Our take"
  labels; Geist for body and UI — via `--font-display` / `--font-ui` in
  `global.css` since redesign Phase 2 (4 October 2026). Never a literal
  font name in a component.
- **Long-form page skeleton.** `BaseLayout` with `fullWidth`, then
  `<article class="dp-article">`, then `.dp-article-head` +
  sections. **Directory pages:** `<article class="dp-article
  is-wide">` + `.dp-dir-grid` of `.dp-dir-tile` children.
- **Editorial guarantees.** Monetary comparisons are AED-first;
  issuer denominations such as USD are retained where conversion is
  undocumented. Every card has ≥1 source URL and a `lastVerified`
  date — UI flags entries older than 90 days. No affiliate-driven
  recommendations at launch.

A redesign exploration ("Quiet Ledger") landed in May 2026 at
`/design-spike/`. The brief is at
`.council/research/2026-05/ux-redesign-brief.md`. The visual idiom
above remains in force until the Chairman approves a swap.

## Stack notes

- **Astro 7** static output (`output: "static"` in
  `astro.config.mjs`). MDX and Preact integrations are enabled;
  Preact is excluded from Vite's optimizeDeps. Hydrate `.tsx`
  islands (currently in `src/components/islands/`) with `client:*`
  directives.
- **TypeScript strict** (`extends: astro/tsconfigs/strict`). JSX is
  `react-jsx` with `jsxImportSource: "preact"`. Path alias `~/*` →
  `src/*`.
- **Tailwind 4** is wired via `@tailwindcss/vite` with CSS-first
  config inside `src/styles/global.css` (no `tailwind.config.js`).
- **Pagefind** runs as `postbuild` on `dist/`. The `pagefind/`
  output directory is gitignored. Spike or staging routes that
  shouldn't index carry `data-pagefind-ignore` on the wrapper
  element.
- **Cloudflare Pages** auto-deploys on push to `main`; there is no
  separate deploy workflow. The Web Analytics beacon in
  `BaseLayout.astro:69` reads `PUBLIC_CF_BEACON_TOKEN` from the
  environment and renders only when that is set **and** the build is
  production — no token is committed. (This entry previously described a
  `REPLACE_WITH_CLOUDFLARE_WEB_ANALYTICS_TOKEN` placeholder in the
  layout; that placeholder no longer exists and the env-var pattern
  supersedes it. Corrected 6 August 2026 after an agent-facing doc
  repeated the stale claim.)

## Network allowlist (Claude Code on the web)

The web execution environment is configured with the **"allow all
domains"** outbound network policy, but in practice that label is
misleading: the runtime still enforces an internal allowlist and
hosts not on it return `403 Host not in allowlist` regardless of
the policy setting. A `000` (no resolve) result is the same class
of failure presenting as a DNS miss.

Confirmed status as of 2026-05-24:

| Host | Status | Use case blocked |
|---|---|---|
| `github.com` | 200 ✓ | — |
| `registry.npmjs.org` | 200 ✓ | — |
| `images.unsplash.com` | 403 | Editorial hero imagery (stock) |
| `images.pexels.com` | 403 | Editorial hero imagery (stock) |
| `news.marriott.com` | 403 | Hotel-loyalty press library (per §10 amendment) |
| `content.presspage.com` | 403 | Bank / issuer press kits hosted on Presspage |
| `www.emirates.com` | 403 | Emirates Media Centre — primary press library |
| `www.etihad.com` | 403 | Etihad press kit |
| `media.flydubai.com` | 000 | flydubai press centre — **the host itself is dead**, see below |

Re-confirmed 2026-07-29, and two API hosts added:

| Host | Status | Use case blocked |
|---|---|---|
| `api.pexels.com` | 000 | `npm run fetch:stock` from a web session |
| `fal.run` / `fal.ai` | 000 | `npm run gen:ai` from a web session |

Both have a working Actions channel (`seed-images-*.yml`,
`refetch-image.yml`, `gen-ai-image.yml`), so neither blocks the
imagery pipeline — they only block running it in-session.

**Not every `000` in this table is an allowlist problem, and
`media.flydubai.com` never was.** Firecrawl's own infrastructure — a
different network entirely — also fails to resolve it, so the host is
simply gone: flydubai's newsroom is Prezly-hosted at
**`news.flydubai.com`**, which resolves and scrapes fine. Adding the old
host to an allowlist request would have achieved nothing. Recorded 22
September 2026, after the press-rooms monitor was found to have no
flydubai coverage at all; `news.flydubai.com` is now the tenth URL on it.
When a row here reads `000`, check whether the name still exists before
filing it as egress.

Added 2026-08-05:

| Host | Status | Use case blocked |
|---|---|---|
| `*.dubaipoints.pages.dev` | 403 | Reading a Cloudflare Pages **preview deploy** from a web session |

The Cloudflare Pages bot posts a preview URL on every PR, so it reads as
though a session could open it and check the rendered result. It cannot.
Verify against the local `dist/` after `npm run build` instead — Pages
deploys that same artifact, so the built HTML is the honest substitute.
Reviewing a preview visually remains a workstation task.

**Operational consequences:**

- The Head of Research cannot fetch issuer press-library imagery
  directly from a web session even though the 2026-05-21 amendment
  licences that use. Image sourcing for editorial work must happen
  on a workstation or via a separate channel until the allowlist
  is widened.
- Firecrawl scraping of issuer websites that resolve through these
  hosts will fail. The scrape pipeline (`scripts/scrape/*`) runs in
  GitHub Actions, which uses a different network egress and is not
  affected — but a manual `npm run scrape:fab` from a web session
  will return `status: "fail"` on the affected hosts.
- Editorial workflows that read airline / bank pages for fact-check
  (e.g. Fact-Checker verifying a route, fare, or fee against the
  issuer's own page) must rely on archived dossier excerpts in
  `.council/research/`, not a fresh `WebFetch`.

**Action items:**

- Raise these hosts with the environment owner to be added to the
  effective allowlist. The minimum viable set for editorial
  operations is: `images.unsplash.com`, `images.pexels.com`,
  `www.emirates.com`, `www.etihad.com`, `news.flydubai.com`,
  `news.marriott.com`, `content.presspage.com`. Equivalent press
  centres for Qatar Airways, Saudia, ADCB, FAB, Emirates NBD,
  ENBD, Mashreq, RAKBANK, and DIB should be added at the same time.
- Until then, dossier preparation that needs these hosts is a
  "workstation only" task and the brief Stage 3 output must note
  the source-fetch channel used.

This section is descriptive of observed behaviour, not a policy
change. The Charter's §10 imagery amendment (2026-05-21) still
governs licensing; the allowlist is an infrastructure constraint
that prevents executing on that policy from a web session.

## Branch & commit conventions

- Cards-data PRs from the scrape workflow: branch
  `scrape/weekly-<timestamp>`, title `scrape: weekly card refresh
  (YYYY-MM-DD)`. Never auto-merge.
- Council spike branches: `claude/<scope>-spike` —
  `claude/council-spike` is the May 2026 progenitor.
- `PR_BODY.md` is auto-generated by the propose script and is
  `.gitignore`d.
- Commit messages reference the relevant Council policy file when
  changing one.

## Amendments

### 2027-01-02 — Standing delegation for new daily News and Guides

Owner decision in-session, 2 January 2027: “Yes I approve. Update the
policy and let the AI Editor-in-Chief approve daily news and guides
without me. Publish automatically once primary sources are verified,
Council signs off and all checks pass. Keep those exceptions with me.”

The aim is timely analysis without asking the owner to approve every
edition. This replaces the need for a fresh owner decision on exact copy,
byline and release **only** for qualifying new daily News and Guides under
`.council/sops/daily-editor-release.md`. It is not advance approval of any
article. The 6 August scope rule and 7 November limits otherwise stand.

- **Reserved to the owner:** regulatory or legal interpretations, sponsored
  content, material corrections and editorial-policy changes. Hold and
  refer these privately; never mix them into an automatic release. The
  delegation grants no authority to edit existing articles, product data,
  tools, tracking, permissions or the rules themselves. Prior exclusions,
  disclosure obligations and spending restrictions stand.
- **Decision per article:** the AI Editor-in-Chief acts as delegated
  Chairman, separate from the writer, Fact-Checker and Standards Editor.
  Require full current primary sources, traceable deterministic financial
  figures, independent fact and standards checks, real T3 Council review
  and the Chairman decision for the exact text and disclosed byline.
  No self-approval, proxy for a missing review, emergency waiver or
  shortened path. Never describe this as human sign-off.
- **Release:** the authorised daily desk may open a scoped PR, then merge
  normally without another owner reply only after all release checks pass
  on the reviewed candidate. The advisory Council job alone is not proof.
  Missing evidence, unresolved exceptions, unavailable reviewers, changed
  inputs or failed checks stop release pending fresh clearance. Verify the
  production deployment and public pages before reporting publication.
  The owner may suspend or revoke this delegation at any time.

### 2026-11-09 — Exclude Syria-related coverage

The Chairman directed in-session: "i dont want to mention anything about
syria so scrap that", in response to the proposed Etihad Damascus article.
Withdraw that candidate and exclude Syria-related coverage from active
commissioning and publication. Keep the private disposition/history for
audit; do not revive it automatically under a daily shift or a wider
"do it all" direction. Any later reopening requires explicit Chairman
direction. This does not approve the separate Accor draft or waive other
source, contributor, Council and release gates.

— Chairman direction in-session, 9 November 2026.

### 2026-11-07 — No numerical weekly news ceiling; quality and publication gates remain

On Chairman direction in the DubaiPoints implementation/research chat,
responding to the proposed five-airline/three-hotel weekly pilot:
"There should be no limit."

There is no fixed numerical weekly ceiling on airline or hotel news.
This supersedes the 27 July cadence limits retained in the 27 September
and 1 October rulings, and rejects the proposed replacement pilot ceiling.
It is permission to cover more useful news, not a minimum-volume quota.

Every story still needs full source reading, original wording and a useful
UAE angle; named attribution and explicit unconfirmed points remain governed
by the 27 September ruling. Card/guide/salary facts retain their primary,
deterministic numeric standards. Desk/currency ownership, Fact-Checker,
Standards, Council and Chairman publication gates remain. The 1 October
incident/safety/security exclusion, including related disruptions, remains.

No automatic article publication, provider spend, paid-monitor activation,
new worker/account access or newsletter is authorised by removing the cap.
The existing twice-daily bounded discovery schedule is unchanged. Defer
material that cannot be checked properly; do not lower the standard to
increase throughput or promise a breaking-news service without evidence.

Source: Mostafa's explicit response on 7 November 2026. This ruling does
not approve the unfinished release or waive its checks.

— Chairman, 7 November 2026.

### 2026-10-20 — Real brands in pictures: logos and liveries, not generic stand-ins

On Chairman direction (20 October 2026), recorded verbatim as the basis of
the ruling, after a session photo audit had replaced airline-livery and
logo photographs with unbranded scenery: "No i want logos if possible
actual images" and "I do want logo, or airline livery i do not want
generic pictures."

**The rule.** Where a page is about a named airline, hotel brand, bank or
merchant, its picture shows that brand, in this order of preference:

1. **The real thing, photographed** — an aircraft in the airline's own
   livery, a property of the hotel brand — from licensed stock (Pexels) or
   the company's own press library on the 2026-05-21 terms (visible
   credit, source logged, takedown within 24 hours).
2. **The company's own logo**, for deals and bank pages where no honest
   photograph exists: the merchant's or bank's mark, unmodified, taken
   from Wikimedia Commons or the company's own website, logged in
   `public/logos/LICENSES.md` with source URL and date. This widens the
   2026-05-29 and 2026-08-05 logo rules: a mark may now lead a deal tile,
   and an issuer mark may be taken from the issuer's own website.
3. A generic scene only when neither exists.

**Unchanged.** No AI-generated logos, liveries, card art or brand
imagery (2026-07-29 stands: an AI image never depicts a real brand). No
alteration of a mark. No faces of identifiable people, no alcohol. A
logo identifies whose offer it is; it never implies the brand endorses
DubaiPoints.

— Chairman, 20 October 2026.

### 2026-10-09 — Issuer card art may be shown, from the issuer's own website only

On Chairman direction (9 October 2026), recorded verbatim as the basis of
the ruling: "for the cards pull the actual images not a block of
notihing".

**The rule.** A card's own face may be shown wherever the site depicts
that card (homepage tiles, `/cards/`, the review hero, related rows), on
the terms the 2026-05-21 amendment set for press-library imagery: taken
**only from the issuer's own website** (product page or the issuer's own
image host), used unmodified apart from trimming and resizing, credited
to the issuer where it leads a page ("Card image: <bank>"), source URL
and product page recorded in `data/card-art/manifest.json`, takedown
honoured within 24 hours. Fetched by `fetch-card-art.yml` from
`data/card-art/sources.json`, never on main.

**Unchanged.** The 2026-07-29 ban on AI-generated card art stands: an
image is the issuer's or there is none. A lifestyle banner, a photo of
the card in a scene, an app screenshot or another card's art is not card
art and is rejected on review (three were on 9 October); a card without
clean art keeps the typographic face.

— Chairman, 9 October 2026.

### 2026-10-04 — Homepage hero carries no image caption; disclosure moves to the policy page

On Chairman direction (4 October 2026), recorded verbatim as the basis of
the ruling, against a screenshot of the caption row under the hero
picture ("Illustration: generated with recraft-v3 via fal.ai · not a
photograph", the picture dashes and the pause button): "What is that
under the image make sure none of that exist and also make sure you have
images that attract."

**The rule.** The homepage hero slideshow renders **no caption, credit
or label under the picture**. The 2026-07-29 amendment's labelling
guarantee is met for that one surface in two other places: every hero
image's manifest entry still carries `source: "ai-generated"`, the model
and the full prompt (the provenance record is untouched), and
`/editorial-policy/` names the homepage hero pictures as AI
illustrations in its image-provenance paragraph. Since the same day the
hero is a four-stage **story** (EARN · BOARD · FLY · ARRIVE, after a
second reel the Chairman sent). A scroll-pinned version shipped and was
pulled within hours on the Chairman's word ("I dont like this.
Annoying"), and a stills-on-a-timer version and a small autoplaying
loop were both rejected too ("From the videos i sent you"; "your not
going to just have this in the middle"). **Since 5 October 2026 the hero
is a full-bleed, scroll-scrubbed video**, on the Chairman's direction
against a 21st.dev scroll-locked video hero ("why cant we have this but
for my travels?"), which supersedes the earlier no-pinning note: two
Kling start→end-frame clips made with `gen-ai-video.yml` (provenance and
prompts in `data/stock/videos.json`), card → plane window → Dubai at
night, played forwards and backwards by scroll while the stage sticks
under the site header; "Fly further. Pay less." blurs away as it starts
and "Home to Dubai, with the next trip already earning." resolves at the
end. **The page must never be locked:** the 21st component pins `body`
with `position: fixed` and never releases it, which would make every
section below the hero unreachable; ours scrolls natively through a tall
track and continues after the last frame. Reduced motion or no JS gets
one static screen. The same no-caption rule covers the video.

**Scope, and this is the load-bearing part.** This exemption is the
homepage hero only. Everywhere else — article covers, guide heroes, card
and bank pages — `StockImage.astro` keeps rendering the visible "not a
photograph" label, and a missing label there remains a §10 kill. A real
photograph (the Dubai night skyline that closes the set is a
licensed Pexels photograph, not a render) needs no label anywhere.

Recorded for the record: the session advised that the visible label was
the amendment's stated guarantee and that this ruling narrows it. The
Chairman directed the change regardless.

— Chairman, 4 October 2026.

### 2026-10-04 — The site's look is open to a redesign; reference design systems permitted

On Chairman direction (4 October 2026), recorded verbatim as the basis of
the ruling: "if we need to make changes to the council charter or design
that is fine we want like similair premium looking sites. Thats ehy even
awesome design is ok i am open to changing the look of the site". It
followed the adoption of the `web-design-guidelines` skill (PR #424) and a
session note that DESIGN.md reference sets were being held back as
"copying other brands".

**The rule.**

1. **The visual idiom is open.** The palette (including the two-accent
   and no-third-hue rules of 2026-07-25 and R1 of 2026-09-10), the
   typefaces and the `.dp-*` look may be replaced by a redesign. A
   redesign is T3: a brief, a direction the Chairman picks from rendered
   options, then a phased build. **Until the Chairman ratifies a new
   direction, the current idiom stays in force** — opening the question
   does not suspend the existing rules mid-flight.
2. **Reference design systems are permitted as inspiration.** DESIGN.md
   analyses of premium sites (e.g. `VoltAgent/awesome-design-md`), and
   the sites themselves, may inform type scale, spacing, layout, numeric
   treatment and component patterns. What is not taken: another
   company's logo or wordmark, its proprietary typefaces, or a signature
   identity element a reader would recognise as that company's (Stripe's
   gradient mesh, Apple's product-tile system as a whole). The result has
   to read as DubaiPoints, not as a clone of the reference.
3. **The direction is chosen from mockups.** The first set — Ledger
   (fintech), Broadsheet (editorial), Gallery (photo-first) — was built
   on 4 October 2026 with real L2 figures for FAB Etihad Guest Infinite
   and ADCB Traveller and bracketed placeholders for everything else.

**Unchanged.** The 2026-07-25 rule that AI design tools produce mockups
and never code; §6 (no invented figures, in mockups or on the site); the
AI-imagery permit/ban line of 2026-07-29; honest-nav; and the
`web-design-guidelines` checklist, which applies to whatever idiom is in
force.

— Chairman, 4 October 2026.

### 2026-10-01 — No incident, safety or security stories

On Chairman direction (1 October 2026), recorded verbatim as the basis of
the ruling: "remove this story completely and these kind of stories lets
skip it due to sensitives." It followed a draft on flydubai suspending its
Israel flights after the FZ 1073 incident of 30 September, written from
flydubai's own statements only. The draft was withdrawn before
publication.

**The rule.** The news desks do not cover incident, safety or security
stories: accidents, emergencies and diversions, onboard or on-property
violence, hijack or terror alerts, crew or staff conduct. They also do not
cover the route suspensions, closures or disruptions those events cause.
This holds even when the issuer's own statement is available. Such leads
are passed over in the weekly run and noted as passed over, never
drafted.

**Unchanged.** Ordinary schedule and network changes (a route launched,
cut or retimed for commercial reasons) remain news. The 2026-09-27
sourcing ruling and the cadence ceiling stand.

— Chairman, 1 October 2026.

### 2026-09-27 — News may be sourced from any website, attributed

On Chairman direction (27 September 2026), recorded verbatim as the basis
of the ruling: "news on those topics it can be on any website". It
followed the Chairman's observation that Head for Points, The Points Guy
and similar sites carry far more news than this one, and a fact-check
that held an Abu Dhabi hotel-standards story because the only source was
Gulf News.

**The rule.** For **news posts** (`src/content/news/`), a fact may come
from any website — competitor blogs, trade press, newspapers, wire copy —
not only from the issuer or authority. This amends, for news only, the
2026-07-27 sourcing ladder (rungs 2 and 3 become citable) and two §10
kill-list items as the fact-checker applies them to news: "a figure has
no primary source" and "a UAE regulatory claim is not traceable to the
relevant authority" no longer kill a news post whose every such fact is
attributed as below.

**What stays, because it is what the trust is built on:**

1. **Attribution, visible and linked.** Every fact that did not come from
   the issuer is credited inline to the named outlet with a link ("per
   Head for Points", "Gulf News reports"), and the outlet is listed under
   Sources. An unattributed secondary fact is still a kill.
2. **Primary first when it is readable.** If the issuer's or authority's
   own page can be read (the free `fetch-sources.yml` reader, or Firecrawl
   for a page that refuses a plain fetch), cite it instead, and say where
   it differs from the report.
3. **Say what was not confirmed.** A post built on a secondary source
   says plainly that the issuer has not confirmed it, if we looked and
   could not.
4. **Our own words and angle.** Content laundering — another site's
   structure or wording presented as ours — remains a §10 kill. The UAE
   angle is ours to add.
5. **Scope.** Card reviews, `cards.json`, guides and the salary-transfer
   tracker keep the full primary-source standard and §6 unchanged. The
   2–3 airline and 1–2 hotel weekly cadence ceiling is not changed by
   this ruling.

— Chairman, 27 September 2026.

### 2026-09-15 — Six audit rulings (R2 homepage, R5 hotel programmes, R6 schema, R7 headers, R8 self-monitor, R9 deals)

On Chairman direction (15 September 2026), the six decision questions
left open by the 6–7 September site audit
(`.council/research/2026-09/site-audit-uiux-2026-09-06.md` §10) are
ruled. The Chairman's words, given in-session against the memo at
`.council/research/2026-09/audit-rulings-memo-r2-r5-r9-2026-09-14.md`,
are recorded verbatim and are the ruling; the gloss beneath each is the
session's reading of what they permit now.

**R2 — "ratify the homepage as shipped; keep the H1, fix the space bug."**
The eight-band homepage built on 29 August under the Chairman's v0
direction is the ratified page; the 2026-05-08 four-section Quiet Ledger
homepage spec is superseded (`SITE_ARCHITECTURE.md` §4 supersede entry
and status row updated). The H1 stays "Fly further. *Pay less.*"; its
italic `<em>` is a carve-out from the §5.4 no-italic rule for this one
element. The F-040 announcement bug is fixed by a normal space plus
`white-space: nowrap`. Palette unchanged.

**R5 — "fix the label now; hotels move to /hotels/ when their briefs
exist."** Marriott Bonvoy, Hilton Honors and Accor ALL keep their
`/airlines/` URLs for now. The `/airlines/` directory groups them under
their own "Hotel programmes" heading and the Travel panel's hotel row
links that anchor. The move to `/hotels/` with three 301s is T3 and
returns behind real hotel-programme briefs, per the 2026-07-27 ruling.

**R6 — "reconcile the schema spec first; the no-ruling items proceed."**
Technical Lead and SEO Strategist draft one reconciled §9 for Chairman
ratification before any template is brought "up to spec"; a
schema-per-template test lands with the implementation. The items both
candidate specs already agree on ship now: `CollectionPage` +
`BreadcrumbList` on the directories, `BreadcrumbList` on the
salary-transfer tracker family, and the empty `sameAs` removed
(`src/lib/schema.ts`).

**R7 — "ship the four headers and short HSTS; CSP is a separate item."**
`public/_headers` ships with `X-Content-Type-Options`,
`Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options` and a
short-lived `Strict-Transport-Security` (no preload). A Content-Security-
Policy, report-only or enforced, is its own item once the inline-script
inventory (theme toggle, nav script) is known. Part II's "Audit harness"
paragraph is corrected accordingly.

**R8 — "no self-monitor until the credit count is done; the harness is
our self-check."** No Firecrawl monitor is provisioned on dubaipoints.ae.
The F-020 verification hold (plan tier; ownership of the other monitors
on the key) is an account-owner action and stays open. The deterministic
audit harness (`npm run audit:all`) is the site's self-check.

**R9 — "keep deals in the nav with an honest count; expired deals stay
as dated records; open the DSF brief."** The Deals primary-nav label
carries the live count, computed at build. Expired deals keep their
pages with `archived: true` and the expired banner, and are never
redirected — the salary-transfer history precedent, now a rule. The DSF
cadence brief is `.council/briefs/2026-09-15-dsf-deals-cadence.md`.

— Chairman, 15 September 2026.

### 2026-09-10 — Four audit rulings (R1 palette, R3 newsletter, R4 calculators, R10 valuations)

On site-owner/Chairman direction (10 September 2026), four of the ten
decision questions the 6–7 September site audit framed
(`.council/research/2026-09/site-audit-uiux-2026-09-06.md` §10) are ruled.
The remaining six (R2, R5–R9) stay open.

**R1 — the no-third-hue rule is applied, not exempted (audit F-005, F-006).**
The AED value-breakdown bar shipped a five-step green ramp and a
red-clay fee segment; the salary-transfer tracker shipped a mint and
green accent family. Both argued, in their own comments, that these were
"functional chart colours, not brand chrome" and so sat outside the
2026-07-25 rule. That argument is rejected. Charts are not a hue-free
zone: the ramp is now a single-hue sequential **navy** ramp, the fee
segment is **gold**, and the tracker's accents are the brand navy. The
`--mint` token, a third hue in the light palette, is retired and renamed
`--navy-lift` at the value the dark palette has used since the
2026-07-25 amendment replaced its teal — renamed rather than re-pointed
so it does not repeat the `--green` naming problem the 2026-05-16
amendment had to live with.

Two things this ruling deliberately does not do. It does not create a
data-visualisation exemption; a future chart needing more than two hue
families returns for its own ruling. And it does not touch **status**
signals — the tracker's urgent and warning colours are state, not brand
accent, and stay outside the two-accent system on the same footing as
error states. That reading was the session's; the Chairman may overrule
it.

The change also fixes an accessibility defect the hue question was
hiding: four of the five green ramp steps carried white labels below
4.5:1, which is what axe was still flagging on card reviews after fix
sprint 1. Every navy step clears 4.65:1.

**R3 — the newsletter CTA is demoted until the list exists (F-012,
F-042, F-043).** "Join brief" occupied the header's primary action slot,
the mobile overlay's first row, the footer and the homepage band while
the newsletter page said three times that sign-up was not enabled. Until
`PUBLIC_BUTTONDOWN_USERNAME` is set the header CTA does not render, the
brief is an ordinary nav row, and the footer asks readers to join the
**launch list**, which is the thing that actually exists. Setting the
environment variable restores every label with no code change. The four
places that each tested that variable independently — and not with the
same rule, so a value with a space in it made the homepage announce a
live list while the form stayed disabled — now share `src/lib/newsletter.ts`.

**R4 — the two calculators stay separate and both get named (F-021,
F-032).** `/calculator/` is the **spend-return calculator** and gains a
header tools row and a footer row; it previously had no navigation entry
anywhere and was reachable only from one homepage tile.
`/salary-transfer/calculator/` remains the **salary-transfer
calculator**. No merge, no redirect.

**R10 — the empty valuations columns are cut (F-018).** `/valuations/`
published Floor, Ceiling, Distribution and Δ 90d as a dash on every one
of ten rows, under a printed promise that the ranges would "land with
the methodology page, Q3 2026". Eleven days remained in Q3 and no
sampling had been done. The columns are removed; DP value and Status
stay, both of which are real. The page now states plainly that ranges
are not published and **claims no date for them** — the audit asked for
the promise to be re-dated, and a date invented by the session would be
the same defect again. Setting that date is the Chairman's, and
`EDITORIAL.md` now says the date goes there first and the columns come
back second, never the other way round.

For the record, the audit undercounted this finding: it named three
empty columns. It was four — `delta90` is a dash on all ten rows too.

— Chairman, 10 September 2026.

### 2026-08-07 — Council sign-off CI gate made advisory

On Chairman direction (7 August 2026), recorded verbatim as the basis
of the ruling: "Can we remove this chairman approval. Blocking."

The friction being removed is real and had recurred within 24 hours of
the gate becoming a required check. On 6 August the Chairman had to
separately approve work he had personally directed (resolved by the
2026-08-06 amendment). On 7 August, PR #324 — a Chairman-reported,
Chairman-directed one-line nav fix with the sign-off block correctly
`approved` — was still held red by a stale `pull_request`-event re-run
replaying the pre-sign-off body, and needed a manual re-run of the
push-event run before auto-merge could act. A gate whose failure modes
require a runbook to merge a one-line fix costs more than it protects.

**The rule.** The `council-signoff` workflow becomes **advisory**: the
parser still runs on every PR and emits a warning annotation when the
sign-off block is missing, no tier is declared, or the Chairman cell is
not `approved` — but the check always reports success and never blocks
a merge.

**What this does not change.**

1. §"Non-negotiables" 3 stands: the Chairman remains the only publish
   gate. What changed is the enforcement mechanism (editorial review,
   not a red X), not the authority.
2. The sign-off block remains mandatory in every PR body per
   §"Non-negotiables" 7. Omitting it is a discipline failure of the
   same class as under-tiering; the CI warning is the tripwire.
3. `council-signoff` remains a *configured* required status check on
   main — an always-green one. Removing the requirement itself is a
   repo Settings → Rules action only the owner can take; until then
   the workflow must not be deleted, because a required check that
   never reports would block every PR indefinitely.
4. Main still only changes via pull request. The workflow never runs
   on pushes to main, so direct pushes still fail required checks and
   the `automation-state` branch rationale stands unchanged.
5. The 2026-08-06 amendment (in-session Chairman direction constitutes
   Stage 7 approval) stands.

— Chairman, 7 August 2026.

### 2026-08-06 — In-session Chairman direction constitutes Stage 7 approval

On Chairman direction (6 August 2026), recorded in the Chairman's own
words as the basis of the ruling: "I don't like this chairman I have to
keep going in and approving it."

The friction being removed is real and specific. On 6 August the
Chairman directed three pieces of work in an interactive session ("Do
the PPF guide", "Do both", "You do it"), then had to separately approve
each resulting PR on GitHub before the `council-signoff` gate — made a
required status check that same morning — would let it merge. Approving
work you personally ordered hours earlier is ceremony, not control.

**The rule.** Where the Chairman has given explicit direction for
specific work in an interactive session, that direction IS the Stage 7
approval for the directed scope. The PR's Council sign-off block records
it in the Chairman status cell as `approved` with a note naming the
mechanism and date (e.g. "Chairman direction in-session, 6 August
2026"), filled in by the session without a separate GitHub action by
the Chairman.

**What this does not change — and this is the load-bearing part.**

1. §"Non-negotiables" 3 stands: the Chairman remains the only publish
   gate. This amendment defines what counts as the Chairman's act of
   approval; it does not move the authority.
2. The delegation covers only the **directed scope**. Work the session
   originates beyond the direction, and any PR the Chairman did not
   direct — the weekly scrape PRs, community contributions, automated
   refreshes — still requires the Chairman's explicit approval (GitHub
   review, body edit, or a word in-session).
3. The `council-signoff` required check stays exactly as it is. It
   enforces that the block exists and the Chairman cell reads
   `approved`; this amendment changes who is permitted to write that
   cell and on what basis, and the basis must be stated in the cell's
   Notes.
4. A session claiming this delegation without a direction it can quote
   is a discipline failure of the same class as under-tiering.

— Chairman, 6 August 2026.

### 2026-08-05 — §8 organisational byline exception

On site-owner/Chairman direction (5 August 2026), §8 permits the
organisational byline **DubaiPoints Editorial** while DubaiPoints remains a
single-editor publication and the editor has chosen not to publish a personal
name. This is a narrow accountability rule, not an anonymous multi-author
stand-in.

The exception applies only where all of the following remain true:

1. `/team/` states that the publication has one editor, that the byline is
   organisational rather than named, and how readers can submit editorial
   questions, corrections and tips.
2. The byline must not conceal another contributor, a paid or commercial
   author, an AI-only author, or a material conflict of interest.
3. Any separately credited contributor uses their real name and links to a
   profile carrying relevant experience and disclosures.
4. Material first-person experience and conflicts are disclosed in the article
   even when the organisational byline is used.
5. Structured author data uses `Organization` only. A `Person` entity may be
   added only when a real named contributor profile is published.

The exception ends if the publication begins presenting multiple unnamed
writers as one editorial identity. At that point, named contributor bylines or
a further Chairman ruling are required.

### 2026-08-05 — §10 logo-sourcing extended to non-issuer marks

On site-owner/Chairman direction (5 August 2026), §10 logo sourcing gains
a second, narrower lane. The 2026-05-29 amendment legislated **issuer**
marks — banks, airlines, loyalty programmes the publication reviews — and
accepted only Wikimedia Commons {{PD-textlogo}} assets or an issuer's own
published brand kit. It never contemplated a **non-issuer**: an ordinary
company named as an illustrative example inside a guide. This closes that
gap rather than weakening the issuer rule.

**Permitted.** A non-issuer company's own mark, taken from its own
website, may be displayed to identify that company where a piece names it
as a worked example **or recommends it** — provided all of:

1. No payment, affiliate arrangement or ownership interest, **disclosed
   inline in the piece**.
1a. Where the piece **recommends** rather than merely illustrates, the
   disclosure states the **basis** for the recommendation in the same
   breath. This publication does not issue unsourced endorsements: a
   recommendation resting on an editor's first-hand experience says so
   and says it is not a comparative test. A recommendation implying
   testing or a survey of the market that did not happen is a §10 kill,
   whatever the commercial arrangement.
2. The mark is unmodified and rendered **nominatively** — adjacent to the
   business name, at modest size. Not a hero badge, not a partner wall.
3. Source URL and date logged in `public/logos/LICENSES.md`, in the same
   commit as the asset.
4. Takedown honoured within 24 hours.
5. Filed under `public/logos/partners/`, never `banks/` or `airlines/`.

**Unchanged, and this is the load-bearing part.** The issuer standard is
untouched. A bank mark that fails the 2026-05-29 replacement rule stays a
text placeholder — ADIB, DIB, CBD, Emirates Islamic and RAKBANK continue
to render as text, and this amendment is **not** a licence to source them
from issuer websites instead. No AI-generated marks, ever. The separate
directories exist so the weaker basis cannot migrate into the stronger
one by someone reading one row of a table.

Recorded plainly, because the record is the point: a `partners/` mark
rests on a **weaker licence basis** than anything in the issuer source
log. It is the company's copyrighted artwork, used nominatively without a
written grant. The publication accepts that exposure for a named example
in a guide, having judged the nominative use and the 24-hour takedown
commitment proportionate. It would not accept it at scale.

This amendment **partially reverses** the same-day ruling on
`.council/briefs/2026-08-05-uae-car-running-costs-guide.md`, which cut the
Modcare block to citation links only on Standards Editor and SEO
Strategist advice. Those objections were about advertorial *shape*, and a
logo is a stronger endorsement signal than the phone number that was
removed. The Chairman was advised of that and directed the change
regardless. The disclosure-above-example ordering from that ruling
**stands** and is not affected.

First application: `partners/modcare` in
`src/content/guides/expat-starter-car-costs.mdx`.

— Chairman, 5 August 2026.

### 2026-07-29 — AI-generated imagery permitted for illustration, never for documentation

On site-owner/Chairman direction (29 July 2026), the §10 kill-list
entry "No AI-generated photography under any circumstances" is
**repealed and replaced**. The owner's reasoning, recorded verbatim as
the basis of the ruling: search engines do not penalise AI-generated
imagery, and generating a specific image beats settling for a generic
stock photograph that is only loosely about the story.

The replacement rule is not "AI images are fine." It is a line drawn
by **what the image claims to be**:

**Permitted — illustration.** An AI-generated image may be used where
it depicts nothing a reader could mistake for evidence: abstract or
conceptual editorial art, generic non-branded scenes (a nondescript
airport gate, an unbranded card on a desk, a generic city skyline used
as mood), diagrammatic or explanatory art, seasonal/editorial-calendar
motifs. This is the same job stock photography does today — done
better, because the image can be made to match the actual story.

**Banned — documentation.** An AI-generated image may never depict a
real, identifiable, verifiable thing. Specifically prohibited:

- **Card art or plastic** of any real product. A card face is a factual
  claim about a product the reader can hold; ours comes from the
  issuer or not at all.
- **A named carrier's cabin, seat, livery, or lounge.** If the piece
  says "Emirates First", the picture is from the Emirates media
  library or there is no picture.
- **A named hotel property, its rooms, lobby, or grounds.**
- **A bank branch, a real document, a statement, a screenshot, or a
  fee schedule.**
- **Any real person** — executive, staff member, reader, or a
  photorealistic invented person presented as one.
- **Identifiable UAE landmarks framed as documentary** (e.g. an image
  implying "this is the DXB Concourse A lounge today"). Landmark
  imagery used openly as mood art is fine; a landmark standing in as a
  factual record is not.

**Labelling is non-negotiable and visible.** Every AI image renders a
credit line naming it as one — "Illustration: generated with
`<model>` · not a photograph" — in the same slot the photographer
credit occupies. There is no unlabelled AI image on this site. A
missing label is a §10 kill.

**Provenance, same standard as everything else.** AI entries carry
`source: "ai-generated"` in `data/stock/manifest.json` with the
generating model and the **full prompt** recorded. The prompt is the
provenance record — it does for an AI image what the source URL does
for a stock photo: it lets anyone reconstruct where the picture came
from. The manifest schema enforces both fields; a missing generator or
prompt fails module load.

**Sourcing preference order is unchanged.** Issuer press library →
licensed stock (Pexels/Unsplash) → AI illustration. AI is the answer
when no honest photograph of the concept exists, not the default
because it is faster.

**Unchanged by this amendment:** no AI-generated brand marks or logos,
ever (2026-05-29 amendment stands). The §6 LLM-extraction ban on typed
numerics stands — an image is not a source. The public trust posture
on `/editorial-policy/` gains an image-provenance paragraph stating
this policy plainly rather than leaving readers to infer it.

Reasoning for the guardrail, for the record: the publication's
credibility rests on figures a reader can trace — per-field provenance,
named verification dates, a public corrections log. Illustration has
never carried that weight; a mood photograph of a skyline proves
nothing today either. What would damage the site is an AI image that
*looks* like evidence — a fabricated cabin, an invented card face. The
permit/ban line above is drawn precisely there, so the change buys
better-matched art without touching the thing the trust is actually
built on.

— Chairman, 29 July 2026.

### 2026-07-27 — Travel news desks ratified; sourcing ladder; news track

On Chairman ratification of the 27 July council session
(`.council/sessions/2026-07-27-travel-news-desks-strategy.md`, synthesis
alongside), four rulings:

1. **Two news desks join the Council**: `airline-news-editor` and
   `hotel-news-editor`, specced in
   `.council/research/2026-07/travel-desks-spec.md`. Boundary rule:
   **currency governs** — the desk whose points currency moves owns the
   story. Cadence ceilings: 2–3 airline and 1–2 hotel stories/week.
   Neither desk holds Firecrawl (§2 unchanged); both consume
   Head-of-Research monitoring output.
2. **News sourcing ladder ratified**
   (`.council/research/2026-07/news-sourcing-policy.md`): primary
   sources are the only citable fact base; competitor coverage
   (HfP/TPG/OMAAT) is story discovery and credit only — never a number,
   never structure. Attribution posture: primary-first, with named
   credit ("first reported by …") whenever a fact could not be
   independently verified. Content laundering is a §10 kill-list
   offence.
3. **News track through the gates**
   (`.council/research/2026-07/editorial-strategy-2026-h2.md`): story
   templates are Stage-4/5.5-approved once rather than per-post;
   Fact-Checker is never waived; Standards samples after a ten-post
   ramp; the Chairman gate remains mandatory via a five-line same-day
   rubric.
4. **Honest-nav rule**: navigation may only link to content types that
   exist; de-scoped Travel rows (hotel programme profiles, staycations
   pillar, route pages) return only behind real briefs on the strategy
   doc's schedule.

— Chairman, 27 July 2026.

### 2026-07-25 — Dark mode ratified; no-third-hue rule; v0 mockup-only workflow

On site-owner/Chairman direction (25 July 2026), three rulings from the
July design pass:

1. **Dark mode ratified.** The community-contributed dark theme
   (PRs #273–#275 by @sweater9, completed on PR #270) ships site-wide:
   a header toggle plus automatic switching from the visitor's system
   preference, persisted in localStorage. Dark surfaces derive from the
   ink/navy family.
2. **No-third-hue rule.** The two-accent system is closed: every accent
   in every theme must derive from the brand navy (`#1f3a4d` family) or
   the gold trust accent (`#b8842a`). The dark palette's original teal
   (`#7dd3c0`) was ruled off-brand and replaced with lightened brand
   navy (`#8fb3cc`). Any future colour outside these two families —
   from any contributor or design tool — requires an explicit Chairman
   ruling before merge.
3. **AI design tools produce mockups, not code.** v0 (and peers) may be
   used for design exploration; their output is treated as a visual
   reference only. Generated code never enters the repo — winning
   concepts are rebuilt in the house `.dp-*`/token idiom, validated
   (check / tests / build / rendered probes), and shipped through the
   normal review. Placeholder editorial copy in mockups (invented
   figures, bios, methodologies, reader counts) must never survive
   translation; all figures come from L2/dossier data per §6.

— Chairman, 25 July 2026.

### 2026-06-12 — Three Chairman rulings (provenance sentinel; valuation baseline; AI-prose stance)

On site-owner/Chairman direction (12 June 2026), three open briefs are
ruled:

1. **`editor-confirmed-null` ratified** (per
   `2026-06-06-editor-confirmed-null-sentinel.md`, Option A). The
   provenance enum gains a fifth value marking a deliberate editor
   null; the scrape merge contract preserves it alongside
   `editor-confirmed` / `editor-corrected`. Implemented same day:
   schema, merge guard, regression test (Audit-09), backfill on
   `rakbank-world` and `emirates-nbd-go4it-platinum`.
2. **The 2-fils cost-basis baseline stands** (per
   `2026-06-06-skywards-valuation-baseline-reconciliation.md`).
   Card-review arithmetic continues to use the conservative
   cost-basis fils values published on the programme pages;
   cash-fare-avoidance figures may be cited but must be explicitly
   labelled as such and never presented as the baseline. The Etihad
   Guest valuation table — found on 11 June to derive the baseline
   from 10×-understated cash-fare rows — is re-labelled accordingly,
   with unproven rows queued for Fact-Checker re-derivation.
3. **B15 "No AI prose" public stance rejected** (per the
   competitor-pattern adoption audit). The publication will not adopt
   an OMAAT-style public no-AI-authorship claim. The trust posture
   remains what it has always been: verifiable figures, per-field
   provenance, named verification dates, and a public corrections
   log — claims about process the site can actually demonstrate.

— Chairman, 12 June 2026.

### 2026-05-09 — Brand palette ratification (green canonical)

The Council's joint UX + Standards audit (9 May 2026) flagged that
the Charter named electric blue (`#1e6bd6`) as the primary brand
accent while the live stylesheet had migrated to deep editorial
green (`#2d6a52`) across the Claude Design handoff (Phases A–H).
On Chairman direction "consistent across all site", the Charter is
amended to ratify green as the primary brand accent. The site is
not changing; the Charter catches up to the site.

- `--green` (`#2d6a52`) is the canonical primary accent.
- `--gold` (`#b8842a`) remains the secondary trust accent.
- `--brand` legacy alias is preserved for backwards compatibility
  but **not used in new code**.

Reasoning: green ties to the deep-editorial / dirham-numerate tone
the publication has settled into; restoring blue across 70+ pages
would be a cosmetic rollback for no reader benefit.

— Chairman, 9 May 2026.

### 2026-05-16 — `--green` token resolved to navy (`#1f3a4d`)

The 2026-05-09 amendment ratified `--green` as the canonical primary
accent and recorded its colour as deep editorial green `#2d6a52`. A
subsequent design-handoff directive (logged as Phase F.9) on 16 May
2026 shifted the resolved colour to navy `#1f3a4d` for cross-page
contrast with the warm-paper surfaces. The token name `--green` was
kept (rather than renamed to `--navy`) because every existing rule
already consumed `var(--green)` and a rename would have churned 70+
files for no reader benefit.

The 16 May change shipped to production (`src/styles/global.css:54`
has carried `#1f3a4d` since that date) but was not recorded as its
own amendment entry. The 2026-05-25 reading-layout amendment
referenced "the navy primary accent (`--green` resolving to `#1f3a4d`
per the 2026-05-16 navy directive)" in its scope statement; this
back-fill formalises the missing entry the 2026-05-25 entry was
already citing. Surfaced by the 1 June 2026 Head of UX audit.

Net effect: `--green` is the canonical primary-accent CSS variable
across the site; its resolved colour is **navy `#1f3a4d`**, not the
2026-05-09-recorded `#2d6a52`. The token name is stable. The
2026-05-09 amendment's "deep editorial green" descriptor is
superseded.

— Chairman, 16 May 2026 (recorded 2 June 2026).

### 2026-05-21 — Editorial image-licensing clarification

The §10 kill-list previously read as "no issuer / airline marketing
creative without written permission" — a stricter standard than the
operating practice of every comparable publication (TPG, OMAAT,
Upgraded Points, Head for Points), all of which use issuer press-
library imagery under standard editorial-publication interpretation
with a visible credit line.

Amended §10 recognises a public press / media library on the
issuer's own website (e.g. `emirates.com/media-centre/media-library/`,
Etihad / Qatar / Saudia / flydubai press centres, bank press kits
published on issuer websites) as licensed for editorial use,
provided:

- the rendered page carries a clear credit line ("Image courtesy of
  Emirates Media Centre" or the issuer equivalent);
- LIBRARY.md records the source URL + credit-line string + the date
  the image was sourced;
- where an issuer publishes terms-of-use that explicitly restrict
  editorial use, those terms override;
- takedown requests are honoured within 24 hours.

AI-generated photography remains banned without exception. The
"no payment for recommendations" affiliate posture is unchanged.
_(The AI-photography sentence is superseded by the 2026-07-29
amendment below; the press-library terms in this entry stand.)_

Reasoning: the prior wording exposed the publication to a permission-
email bottleneck that delayed publication of factually-correct,
properly-attributed editorial coverage of products whose own issuers
publish photography precisely for this use. The amendment aligns
policy with industry-standard practice without weakening the
no-AI-photography or visible-credit-line guarantees.

— Chairman, 21 May 2026.

### 2026-05-25 — Reading-layout & competitor-pattern adoption (scale/width/patterns; palette unchanged)

On site-owner direction ("implement it on all"), the design-spike
prototype at `/design-spike/` (`src/pages/design-spike.astro`) is
authorised for site-wide rollout across the long-form layouts
(CardReview, Article, BankHub, AirlineProgram, ComparisonTable,
salary-transfer). This amends the *typographic and layout* idiom of
the editorial article shell; it does NOT change the colour system.

Scope of change:
- Type scale: body 16→17, long-form prose 18→19, lede 16→21, larger H1.
- Reading measure widened ~65→70ch.
- Laptop-aware width: the empty right margin >1040px is reclaimed by a
  sticky facts/verdict rail (1fr + 300px grid).
- Competitor "Tier A" patterns from `.council/research/2026-05/`
  (competitor-teardown.md, tpg-design-dossier.md, ux-redesign-brief.md,
  card-review-page-visual-audit.md): fact-tile strip, "Great card if /
  Don't get it if" two-up, statement-H2 spine + question verdict,
  inline "Value to me: AED X" chip, mid-article figure w/ caption +
  credit line, author/reviewer panel, jump-to-section nav.

Explicitly UNCHANGED: the warm-paper surfaces, the navy primary accent
(`--green` resolving to `#1f3a4d` per the 2026-05-16 navy directive),
`--gold` trust accent, and Fraunces/DM Sans. This is a layout amendment,
not a palette override.

Rollout is phased and each stage ships independently at its own tier:
Stage 1 type-scale/measure into shared `.dp-prose`/`.dp-article`
(T2 — Standards + UX + Chairman); Stage 2 laptop-aware width + sticky-rail
primitive applied template-by-template (T3); Stage 3 text-only patterns
(T3); Stage 4 image + author/reviewer patterns (T3). Image-dependent
patterns use existing library/stock assets only until the network
allowlist permits press-library fetches. The first real card-review
score (e.g. "7.5/10") is precedent-setting and returns to the Chairman
before publish.

Conditions: palette/fonts untouched; every stage reversible; numerics
in fact-tiles / value chips / break-even traced to dossier or L2 per §6
(no LLM extraction); author/reviewer panel cleared by Managing Editor +
COI check.

Note for the record: the 2026-05-16 navy directive that global.css
already implements is not itself logged in this section. Technical Lead
to open a ticket to back-fill that amendment; it is referenced here only
to establish that the spike's navy rail is on-brand.

— Chairman, 25 May 2026.

### 2026-05-29 — Emergency §10 correction: ADCB FX-fee scraper parse error

A full-team site audit (29 May 2026) surfaced a Charter §10 kill-list
violation: `cards.json` carried `fxFee: 0.525` for every ADCB card except
Traveller. `adcb-essential-cashback.mdx` actively promoted the wrong
figure as a card-recommending pro ("0.525% — well below the typical UAE
2.99–3.5% band"). The published figure is **2.99%** per the ADCB
Schedule of Fees Ver.46/February 2026
(`https://www.adcb.com/en/multimedia/sof/cb-sof-current-charges-fees.pdf`),
verified by Head of Research scrape on 29 May 2026. The 0.525 was the
scraper picking up the "Cash deposit/withdrawal in foreign currency"
line (0.525% flat) instead of the credit-card "Foreign Currency
transaction margin" line (2.99%).

L2 corrected on 10 cards with `_provenance.fxFee: editor-corrected`. L3
prose rewritten on all 10 — most importantly `adcb-essential-cashback.mdx`
had the FX pro bullet removed and the editorial argument rebuilt, with
a new con surfacing the ~2% net cost on overseas spend. ADCB Traveller
remains correctly at 0% FX.

Process exception: under Charter §"Tiered review", a T3 schema/data
change requires full council convening. Under Charter §10 a live
kill-list violation is an emergency. The two collided. Per Chairman
direction, full council convening was **skipped** for this emergency
push; T2 sign-off (Fact-Checker + Standards + business-realestate-editor
+ Chairman) was substituted for the merge gate. Logged here for the
record.

Follow-up obligations:
1. Open a separate brief for 5 ADCB cards with wrong annualFee in L2
   (365-cashback, touchpoints-infinite, touchpoints-platinum, shukran,
   traveller). The SoF lists real figures; L2 carries 0. Owner:
   Managing Editor + business-realestate-editor.
2. Technical Lead opens a fenced contract issue: `parseFxFee()` in
   `scripts/scrape/_normaliser.ts` must disambiguate "Foreign Currency
   transaction margin" from "Cash deposit/withdrawal in foreign
   currency" before the next weekly scrape window. Regex test required.

— Chairman, 29 May 2026.

### 2026-05-29 — §10 logo-sourcing: Wikimedia Commons {{PD-textlogo}} ratified

The placeholder text-mark logos were replaced with real brand SVGs
(`seed-logos.yml`). The available clean source for most was **Wikimedia
Commons**, not the issuer's own brand kit — which the `LICENSES.md`
replacement rule had required ("Sourced from the bank's or airline's
published brand kit / press page only"). On Chairman ruling at the
seed-logos gate, that rule is widened.

Wikimedia Commons assets tagged **{{PD-textlogo}}** ("consists only of
simple geometric shapes or text… does not meet the threshold of
originality needed for copyright protection") are an accepted §10 source
for issuer logos, on two independent bases: the mark is below the
threshold of originality (not copyrightable), and it is used
**nominatively** to identify a product the publication reviews — never to
imply endorsement. This is industry-standard practice (TPG, HfP).

Guardrails (mirroring the 2026-05-21 imagery amendment):
- Source URL + date logged in `public/logos/LICENSES.md` (done per file).
- Marks are used **unmodified** — no recolouring outside the issuer's own
  hub page.
- Logos render **nominatively**, adjacent to the brand name (e.g.
  `<BankLogo>` beside the name at 18–44px); a mark standing alone in a
  hero needs a visible credit line.
- **No AI-generated marks**, ever.
- Takedown requests honoured within 24 hours.

Parent-brand marks identify loyalty programmes whose operator is the
parent (Emirates → Skywards, Etihad → Etihad Guest, Qatar Airways →
Privilege Club, Marriott → Bonvoy) — editorially honest, no
misrepresentation.

Seeded (9): fab, adcb, hsbc, citi, standard-chartered, qatar-privilege-club,
etihad-guest, skywards, marriott-bonvoy. Retained as text-mark placeholders
(no clean free source): emirates-nbd, dib, adib, cbd, emirates-islamic,
rakbank — left honest rather than filled with inferior assets.

— Chairman, 29 May 2026.

End.
