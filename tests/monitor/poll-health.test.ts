// Actual poller subprocess + strict fake API. No credentials, paid calls or scraper.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readdirSync,
  readFileSync,
  rmSync,
  existsSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { PRESS_PAGES, PROMO_PAGES, TIER2_PRESS_PAGES, pressCoverage } from "../../scripts/monitor/_routing.mjs";

const run = promisify(execFile);
const REPO = path.resolve(
  fileURLToPath(new URL(".", import.meta.url)),
  "..",
  "..",
);
const SOURCE = "https://www.adcb.com/card";
const GOOD = {
  id: "old-good",
  status: "completed",
  scheduledFor: "2026-11-01 12:00:00+00",
  actualCredits: 4,
  summary: { totalPages: 2, changed: 0, error: 0 },
};
const PARTIAL = {
  id: "new-partial",
  status: "partial",
  scheduledFor: "2026-11-06 12:00:00+00",
  actualCredits: 97,
  summary: { totalPages: 3, changed: 2, error: 1 },
};
const PAGES = [
  {
    url: SOURCE,
    status: "changed",
    judgment: { meaningful: true, reason: "bonus changed" },
    diff: { text: "-AED 300\n+AED 250" },
  },
  {
    url: "https://www.adcb.com/noise",
    status: "changed",
    judgment: { meaningful: false },
    diff: { text: "-reCAPTCHA" },
  },
];
const FAILED_PAGE = { url: "https://www.adcb.com/other", status: "error", statusCode: 403 };
const PRODUCT_RECEIPT = [...PAGES, FAILED_PAGE];
type Options = {
  checks?: any[];
  pages?: any[];
  pressReceipt?: any[];
  productReceipt?: any[];
  products?: string[];
  baselined?: boolean;
  key?: string;
  config?: string;
  monitor?: string;
  dryRun?: boolean;
  seen?: string[];
  failList?: string;
  failDefinition?: boolean;
  failDetail?: string;
  failDetailId?: string;
  ignoreOffset?: boolean;
  detailPageSize?: number;
  nextHint?: string;
  schedule?: unknown;
  targets?: string[];
  malformedTarget?: boolean;
  savedFullReceipt?: boolean;
  savedPressReceipt?: boolean;
};

async function poll(
  options: Options = {},
  inspect?: (result: any, rerun: () => Promise<any>) => Promise<void>,
) {
  const monitor = options.monitor ?? "product-pages";
  // Match the fixture registry to the real all-status detail shape, not
  // to the response under test (which may be incomplete or untrusted).
  const products = options.products ?? (monitor === "product-pages" && !options.checks
    ? PRODUCT_RECEIPT.map(page => page.url) : [SOURCE]);
  const checks = options.checks ?? [PARTIAL, { ...GOOD, summary: { ...GOOD.summary, totalPages: 3 } }];
  const calls: string[] = [];
  const server = createServer((req, res) => {
    calls.push(`${req.method} ${req.url}`);
    res.setHeader("content-type", "application/json");
    if (req.method !== "GET") {
      res.statusCode = 405;
      res.end("{}");
      return;
    }
    const url = new URL(req.url!, "http://fixture");
    const status = url.searchParams.get("status");
    if (url.pathname.includes("/checks/")) {
      const fails =
        !options.failDetailId || url.pathname.endsWith(options.failDetailId);
      if (fails && options.failDetail === "transport") {
        req.socket.destroy();
        return;
      }
      if (fails && options.failDetail === "http") {
        res.statusCode = 503;
        res.end("{}");
        return;
      }
      const requestedId = decodeURIComponent(url.pathname.split("/").pop()!);
      const requested = checks.find((check) => check.id === requestedId);
      const summary = requested?.summary;
      const allProducts = monitor === "product-pages" && !status && (requested?.status === "partial" || summary?.error > 0);
      if (status !== "changed" && !(monitor === "press-rooms" && !status) && !allProducts) {
        res.statusCode = 400;
        res.end("{}");
        return;
      }
      const pages = (allProducts && (options.productReceipt ?? options.pages ?? PRODUCT_RECEIPT)) || (options.pressReceipt
        ? options.pressReceipt.filter(page => !status || page.status === status)
        : options.pages ?? (summary?.changed === 0 ? [] : PAGES));
      const skip = Number(url.searchParams.get("skip") ?? 0);
      const pageSize =
        options.detailPageSize ?? Number(url.searchParams.get("limit"));
      res.end(
        JSON.stringify({
          success: true,
          data: {
            pages:
              options.failDetail === "malformed"
                ? {}
                : pages.slice(skip, skip + pageSize),
            ...(options.nextHint ? { next: options.nextHint } : {}),
          },
          ...(options.nextHint ? { next: options.nextHint } : {}),
        }),
      );
    } else if (url.pathname.endsWith("/checks")) {
      // Unsupported filters must fail, not answer with convenient fixtures.
      // skipped_no_credits is observed through unfiltered history only.
      if (status && !["completed", "partial", "failed"].includes(status)) {
        res.statusCode = 400;
        res.end("{}");
        return;
      }
      if (options.failList === (status ?? "unfiltered")) {
        res.statusCode = 503;
        res.end("{}");
        return;
      }
      // Preserve the real API quirk: unfiltered history can omit partials.
      const offset = options.ignoreOffset
        ? 0
        : Number(url.searchParams.get("offset") ?? 0);
      const selected = checks.filter((check) =>
        status ? check.status === status : check.status !== "partial",
      );
      res.end(
        JSON.stringify({
          success: true,
          data: selected.slice(
            offset,
            offset + Number(url.searchParams.get("limit")),
          ),
        }),
      );
    } else if (url.pathname === "/monitor-id" && !options.failDefinition) {
      res.end(
        JSON.stringify({
          data: {
            status: "active",
            targets: options.malformedTarget ? [null] : [{ urls: options.targets ?? products }],
            schedule: options.schedule ?? {
              cron: monitor === "product-pages" ? "0 9 1,15 * *" : "0 12 * * *",
              timezone: "UTC",
            },
          },
        }),
      );
    } else {
      res.statusCode = 503;
      res.end("{}");
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as { port: number };
  const cwd = mkdtempSync(path.join(tmpdir(), "dp-poll-health-"));
  const statePath = path.join(cwd, "data/monitor/state.json");
  const initial = JSON.stringify({
    seenChecks: {
      [monitor]: options.seen ?? [GOOD.id],
      ...(options.config === "corrupt-second" ? { "fee-docs": "invalid" } : {}),
    },
    baselined: { [monitor]: options.baselined ?? true },
    ...(options.savedFullReceipt || options.savedPressReceipt ? { latestSuccessfulChecks: {
      [monitor]: { id: GOOD.id, status: GOOD.status, scheduledFor: GOOD.scheduledFor,
        totalPages: options.savedPressReceipt ? PRESS_PAGES.length : GOOD.summary.totalPages,
        ...(options.savedPressReceipt ? { pressPagesChecked: true } : {}) },
    } } : {}),
    lastPolled: "2026-11-01T00:00:00.000Z",
    creditsReported: {},
  });
  try {
    for (const directory of [
      "data/monitor",
      "scripts/monitor",
      "scripts/scrape/banks",
    ])
      mkdirSync(path.join(cwd, directory), { recursive: true });
    if (options.config !== "missing")
      writeFileSync(
        path.join(cwd, "data/monitor/monitors.json"),
        options.config === "invalid"
          ? "invalid JSON"
          : JSON.stringify({
              monitors:
                options.config === "empty"
                  ? {}
                  : {
                      [monitor]:
                        options.config === "missing-id"
                          ? {}
                          : { id: "monitor-id" },
                      ...(options.config === "corrupt-second"
                        ? { "fee-docs": { id: "monitor-id" } }
                        : {}),
                    },
            }),
      );
    writeFileSync(statePath, initial);
    writeFileSync(
      path.join(cwd, "scripts/scrape/banks/adcb.urls.json"),
      JSON.stringify(products.map((product, i) => ({ slug: "adcb-card-" + i, urls: { product } }))),
    );
    for (const filename of [
      "offers.registry.json",
      "salary-transfer.registry.json",
    ])
      writeFileSync(
        path.join(cwd, "scripts/monitor", filename),
        JSON.stringify({ banks: [{ bank: "adcb", urls: [SOURCE] }] }),
      );
    const rerun = async () => {
      const outputPath = path.join(cwd, "outputs");
      writeFileSync(outputPath, "");
      let result: any;
      try {
        result = await run(
          process.execPath,
          [path.join(REPO, "scripts/monitor/poll.mjs")],
          {
            cwd,
            encoding: "utf8",
            timeout: 15000,
            env: {
              ...process.env,
              FIRECRAWL_API_KEY: options.key ?? "fake-local-key",
              MONITOR_API_BASE: `http://127.0.0.1:${port}`,
              MONITOR_DRY_RUN: String(options.dryRun ?? false),
              MONITOR_AS_OF: "2026-11-08T15:00:00.000Z",
              GITHUB_RUN_ID: "fixture-run",
              GITHUB_OUTPUT: outputPath,
            },
          },
        );
        result.code = 0;
      } catch (error) {
        result = error;
      }
      const pendingPath = path.join(cwd, "data/monitor/state.pending.json");
      return {
        ...result,
        calls,
        health: JSON.parse(
          readFileSync(path.join(cwd, "data/monitor/health.json"), "utf8"),
        ),
        pending: existsSync(pendingPath)
          ? JSON.parse(readFileSync(pendingPath, "utf8"))
          : null,
        output: Object.fromEntries(
          readFileSync(outputPath, "utf8")
            .trim()
            .split("\n")
            .map((line) => line.split("=")),
        ),
        canonical: readFileSync(statePath, "utf8"),
        digests: Object.fromEntries(
          readdirSync(path.join(cwd, ".council/monitoring")).map((name) => [
            name,
            readFileSync(path.join(cwd, ".council/monitoring", name), "utf8"),
          ]),
        ),
      };
    };
    const result = await rerun();
    assert.equal(
      result.canonical,
      initial,
      "the poller must not acknowledge canonical state",
    );
    assert.ok(
      calls.every((call) => call.startsWith("GET ")),
      "no paid/create/execute operation permitted",
    );
    if (inspect) await inspect(result, rerun);
    return result;
  } finally {
    rmSync(cwd, { recursive: true, force: true });
    server.close();
  }
}
const digest = (result: any, prefix: string) =>
  (Object.entries(result.digests).find(([name]) =>
    name.startsWith(prefix),
  )?.[1] as string) ?? "";

test("partial useful findings survive, errors stay visible, and canonical acknowledgement is deferred", async () => {
  const result = await poll();
  assert.equal(result.code, 1);
  assert.match(digest(result, "card-change-"), /AED 250/);
  assert.match(digest(result, "card-change-"), /1 page\(s\) failed to scrape/);
  assert.doesNotMatch(digest(result, "card-change-"), /reCAPTCHA|\/noise/);
  assert.equal(result.output.banks, "adcb");
  assert.ok(result.pending.seenChecks["product-pages"].includes(PARTIAL.id));
  assert.equal(result.pending.lastPolled, "2026-11-01T00:00:00.000Z");
  assert.equal(
    result.health.monitors["product-pages"].latestSuccessfulCheck.id,
    GOOD.id,
  );
});

test("failed product URLs are scoped to the registry and do not trigger new card work", async () => {
  const check = { ...PARTIAL, summary: { totalPages: 1, changed: 0, error: 1 } };
  const failure = { url: SOURCE, status: "error", statusCode: 403, error: "PRIVATE PROVIDER TEXT" };
  const result = await poll({ checks: [check], productReceipt: [failure] });
  const failures = result.health.monitors["product-pages"].productFailures;
  assert.deepEqual(failures, { reported: 1, complete: true, failed: [{ url: SOURCE, reason: "http-403" }] });
  assert.match(digest(result, "monitor-health-"), /http-403: <https:\/\/www.adcb.com\/card>/);
  assert.doesNotMatch(JSON.stringify([result.health, result.digests]), /PRIVATE PROVIDER TEXT/);
  assert.equal(result.output.banks, "");
  assert.equal(result.code, 1);
  assert.equal(result.calls.filter(call => call.includes("/checks/new-partial?")).length, 1);
  const old = await poll({ checks: [check], productReceipt: [failure], seen: [check.id] });
  assert.equal(old.calls.some(call => call.includes("/checks/new-partial?")), false);
  const mixed = await poll({ productReceipt: [...PAGES, { ...failure, url: "https://www.adcb.com/other" }], detailPageSize: 1 });
  assert.equal(mixed.calls.filter(call => call.includes("/checks/new-partial?")).length, 3);
  assert.equal(mixed.output.banks, "adcb");
  assert.equal(mixed.health.monitors["product-pages"].productFailures.complete, true);
  assert.ok(mixed.pending.seenChecks["product-pages"].includes(PARTIAL.id));
  assert.match(digest(mixed, "card-change-"), /AED 250/);
  assert.doesNotMatch(digest(mixed, "card-change-"), /PRIVATE PROVIDER TEXT|\/other/);
  for (const productReceipt of [[], [{ ...failure, url: "https://untrusted.example/foreign" }]]) {
    const gap = await poll({ checks: [check], productReceipt });
    assert.deepEqual(gap.health.monitors["product-pages"].productFailures, { reported: 1, complete: false, failed: [] });
    assert.match(digest(gap, "monitor-health-"), /Incomplete detail/);
    assert.ok(!gap.pending.seenChecks["product-pages"].includes(check.id));
    assert.equal(gap.output.banks, "");
    assert.doesNotMatch(JSON.stringify([gap.health, gap.digests]), /untrusted.example|PRIVATE PROVIDER TEXT/);
  }
});

test("ambiguous partial product detail retains only unrelated trusted changes, with no hand-off", async () => {
  const held = { ...PAGES[1], judgment: { meaningful: true, reason: "PRIVATE DETAIL" }, diff: { text: "PRIVATE DIFF" } };
  for (const productReceipt of [
    [PAGES[0], { ...held, url: "https://untrusted.example/changed" }, FAILED_PAGE],
    [PAGES[0], { ...held, id: "one" }, { ...FAILED_PAGE, id: "two", url: held.url }],
    [PAGES[0], { ...held, statusCode: 403 }, FAILED_PAGE],
    [PAGES[0], { ...held, metadata: { title: "Access denied" } }, FAILED_PAGE],
    [PAGES[0], { ...held, metadata: { title: "HTTP 500" } }, FAILED_PAGE],
    [PAGES[0], { ...held, status: "unknown" }, FAILED_PAGE],
    PAGES, // Changed count is satisfied, but the failed page is missing.
  ]) {
    const result = await poll({ productReceipt });
    assert.equal(result.code, 1);
    assert.match(digest(result, "card-change-"), /AED 250/);
    assert.match(digest(result, "monitor-health-"), /incomplete_product_detail/);
    assert.doesNotMatch(JSON.stringify([result.health, result.digests, result.stdout, result.stderr]),
      /untrusted\.example|PRIVATE DETAIL|PRIVATE DIFF/);
    assert.equal(result.output.banks, "");
    assert.ok(!result.pending.seenChecks["product-pages"].includes(PARTIAL.id));
    assert.equal(result.pending.latestSuccessfulChecks["product-pages"].id, GOOD.id);
  }
});

test("mixed product titles allow a genuine AED 500 offer", async () => {
  const result = await poll({ productReceipt: [
    { ...PAGES[0], metadata: { title: "Earn AED 500 with your new credit card" } }, PAGES[1], FAILED_PAGE,
  ] });
  assert.equal(result.output.banks, "adcb");
  assert.match(digest(result, "card-change-"), /AED 250/);
  assert.equal(result.health.monitors["product-pages"].productFailures.complete, true);
});

test("duplicate mixed products quarantine both sides without losing unrelated changes", async () => {
  for (const detailPageSize of [1, 100]) {
    for (const sameId of [false, true]) {
      const bad = { ...PAGES[1], judgment: { meaningful: true }, diff: { text: "PRIVATE DIFF" } };
      const pair = sameId
        ? [{ ...bad, id: "repeat" }, { ...FAILED_PAGE, id: "repeat" }]
        : [bad, { ...FAILED_PAGE, url: bad.url }];
      const result = await poll({ detailPageSize, productReceipt: [PAGES[0], ...pair] });
      assert.equal(result.code, 1);
      assert.match(digest(result, "card-change-"), /AED 250/);
      assert.match(digest(result, "monitor-health-"), /Repeated check-page identity/);
      assert.doesNotMatch(JSON.stringify(result.digests), /PRIVATE DIFF|\/noise/);
      assert.equal(result.output.banks, "");
      assert.ok(!result.pending.seenChecks["product-pages"].includes(PARTIAL.id));
    }
  }
});

test("a newer observation cannot bypass validation of an earlier unread partial", async () => {
  for (const status of ["running", "skipped_no_credits", "failed", "completed"]) {
    const newer = { ...GOOD, id: "later-observation", status, scheduledFor: "2026-11-07 12:00:00+00" };
    const result = await poll({
      checks: [newer, PARTIAL, GOOD],
      products: PRODUCT_RECEIPT.map(page => page.url),
      productReceipt: [PAGES[0], { ...PAGES[1], url: "https://untrusted.example/held" }, FAILED_PAGE],
    });
    const health = result.health.monitors["product-pages"];
    assert.equal(health.latestObservedCheck.id, newer.id);
    assert.equal(health.productFailures, undefined);
    assert.equal(health.earlierProductFailures[0].checkId, PARTIAL.id);
    assert.equal(health.earlierProductFailures[0].complete, false);
    assert.match(digest(result, "monitor-health-"), /Earlier product checks/);
    assert.match(digest(result, "card-change-"), /AED 250/);
    assert.ok(result.calls.some(call => call.includes("/checks/new-partial?limit=")));
    assert.equal(result.output.banks, "");
    assert.ok(!result.pending.seenChecks["product-pages"].includes(PARTIAL.id));
  }
});

test("a later credit skip cannot turn an earlier all-error first read into a baseline", async () => {
  const skipped = { id: "later-skip", status: "skipped_no_credits", scheduledFor: "2026-11-07 12:00:00+00" };
  const check = { ...PARTIAL, summary: { totalPages: 1, changed: 0, error: 1 } };
  const result = await poll({
    checks: [skipped, check], baselined: false, productReceipt: [{ ...FAILED_PAGE, url: SOURCE }],
  });
  const health = result.health.monitors["product-pages"];
  assert.equal(health.productFailures, undefined);
  assert.equal(health.earlierProductFailures[0].complete, true);
  assert.equal(health.latestObservedCheck.id, skipped.id);
  assert.equal(health.latestSuccessfulCheck, null);
  assert.equal(result.pending.baselined["product-pages"], false);
  assert.equal(result.output.banks, "");
});

test("a partial first baseline must account for failed URLs before acknowledgement", async () => {
  const check = { ...PARTIAL, summary: { totalPages: 1, changed: 0, error: 1 } };
  const options = { checks: [check], baselined: false };
  const gap = await poll({ ...options, productReceipt: [] });
  assert.equal(gap.pending.baselined["product-pages"], false);
  assert.ok(!gap.pending.seenChecks["product-pages"].includes(check.id));
  assert.equal(gap.output.banks, "");
  assert.equal(gap.health.monitors["product-pages"].productFailures.complete, false);
  const accounted = await poll({ ...options, productReceipt: [{ ...FAILED_PAGE, url: SOURCE }] });
  assert.equal(accounted.health.monitors["product-pages"].productFailures.complete, true);
  assert.ok(accounted.pending.seenChecks["product-pages"].includes(check.id));
  assert.equal(accounted.pending.baselined["product-pages"], false);
  assert.equal(accounted.output.banks, "");
});

test("mixed receipts reconcile all supplied status counters, not just the changed total", async () => {
  const check = { ...PARTIAL, summary: { totalPages: "3", changed: "1", same: "1", error: "1" } };
  const options = { checks: [check, GOOD], products: PRODUCT_RECEIPT.map(page => page.url) };
  const same = { url: PAGES[1].url, status: "same", statusCode: 200 };
  for (const side of [same, { ...same, status: "new" }, { ...same, statusCode: 403 }]) {
    const result = await poll({ ...options, productReceipt: [PAGES[0], side, FAILED_PAGE] });
    assert.match(digest(result, "card-change-"), /AED 250/);
    assert.equal(result.health.monitors["product-pages"].productFailures.complete, side === same);
    assert.equal(result.pending.seenChecks["product-pages"].includes(check.id), side === same);
    assert.equal(result.output.banks, side === same ? "adcb" : "");
  }
});

test("skipped credits, failures and unknown statuses cannot hide behind older successful collection", async () => {
  for (const status of ["skipped_no_credits", "failed", "paused_by_provider"]) {
    const unhealthy = {
      id: "latest-unhealthy",
      status,
      scheduledFor: "2026-11-07 12:00:00+00",
      actualCredits: 0,
      error: "provider did not collect",
    };
    const result = await poll({ checks: [unhealthy, GOOD] });
    assert.equal(result.code, 1);
    assert.match(digest(result, "monitor-health-"), new RegExp(status));
    assert.equal(
      result.health.monitors["product-pages"].latestObservedCheck.id,
      unhealthy.id,
    );
    assert.equal(
      result.health.monitors["product-pages"].latestSuccessfulCheck.id,
      GOOD.id,
    );
    assert.ok(
      !result.calls.some((call) => call.includes("status=skipped_no_credits")),
    );
    assert.equal(result.output.health_written, "fixture-run");
  }
});

test("already acknowledged partial or empty collection remains currently unhealthy", async () => {
  for (const latest of [
    PARTIAL,
    {
      ...PARTIAL,
      status: "completed",
      summary: { totalPages: 0, changed: 0, error: 0 },
    },
    { ...PARTIAL, status: "completed" },
  ]) {
    const result = await poll({
      checks: [latest, GOOD],
      seen: [GOOD.id, latest.id],
    });
    assert.equal(result.code, 1);
    assert.equal(result.health.healthy, false);
    assert.equal(result.health.monitors["product-pages"].newChecks, 0);
  }
});

for (const options of [
  { key: "" },
  { config: "missing" },
  { config: "empty" },
  { config: "invalid" },
]) {
  test(`invalid configuration fails visibly without a state candidate: ${JSON.stringify(options)}`, async () => {
    const result = await poll(options);
    assert.equal(result.code, 1);
    assert.equal(result.calls.length, 0);
    assert.ok(digest(result, "monitor-health-"));
    assert.equal(result.output.state_written, "");
    assert.equal(result.pending, null);
  });
}

test("missing monitor ID is a fault, not success", async () => {
  const result = await poll({ config: "missing-id" });
  assert.equal(result.code, 1);
  assert.match(digest(result, "monitor-health-"), /missing_id/);
  assert.equal(result.pending.lastPolled, "2026-11-01T00:00:00.000Z");
});

for (const failDetail of ["transport", "http", "malformed"]) {
  test(`detail ${failDetail} failure is unacknowledged and retried`, async () => {
    await poll({ failDetail }, async (result, rerun) => {
      assert.equal(result.code, 1);
      assert.ok(
        !result.pending.seenChecks["product-pages"].includes(PARTIAL.id),
      );
      assert.match(digest(result, "monitor-health-"), /detail_read_failed/);
      const again = await rerun();
      assert.ok(
        again.calls.filter((call: string) =>
          call.includes(`/checks/${PARTIAL.id}`),
        ).length >= 2,
      );
      assert.equal(again.canonical, result.canonical);
    });
  });
}

test("list/definition failures retain useful findings without acknowledgement or paid hand-off", async () => {
  for (const options of [
    { failList: "completed" },
    { failList: "unfiltered" },
    { failDefinition: true },
    { malformedTarget: true },
  ]) {
    const result = await poll(options);
    assert.equal(result.code, 1);
    assert.match(digest(result, "card-change-"), /AED 250/);
    assert.match(
      digest(result, "monitor-health-"),
      /check_list_failed|definition_read_failed/,
    );
    assert.ok(!result.pending.seenChecks["product-pages"].includes(PARTIAL.id));
    assert.equal(result.output.banks, "");
  }
});

test("truncated detail or failed page retains good evidence, but no acknowledgement or paid hand-off", async () => {
  for (const pages of [
    PAGES.slice(0, 1),
    [
      PAGES[0],
      { url: "https://www.adcb.com/failed", status: "error", error: "timeout" },
    ],
  ]) {
    const result = await poll({ pages });
    assert.equal(result.code, 1);
    assert.match(digest(result, "card-change-"), /AED 250/);
    assert.match(digest(result, "monitor-health-"), /truncated/);
    assert.ok(!result.pending.seenChecks["product-pages"].includes(PARTIAL.id));
    assert.equal(result.output.banks, "");
  }
});

test("failed checks retain human findings but never trigger a paid scrape", async () => {
  const result = await poll({
    checks: [{ ...PARTIAL, status: "failed" }, GOOD],
  });
  assert.equal(result.code, 1);
  assert.match(digest(result, "card-change-"), /AED 250/);
  assert.equal(result.output.banks, "");
});

test("partial product checks without a valid failure count cannot dispatch", async () => {
  for (const summary of [undefined, ...[undefined, "unknown", 0].map(error => ({ ...PARTIAL.summary, error }))]) {
    const result = await poll({
      products: PRODUCT_RECEIPT.map(page => page.url),
      checks: [{ ...PARTIAL, summary }, GOOD],
    });
    assert.equal(result.code, 1);
    assert.match(digest(result, "card-change-"), /AED 250/);
    assert.match(digest(result, "monitor-health-"), /incomplete_product_detail/);
    assert.equal(result.output.banks, "");
    assert.ok(!result.pending.seenChecks["product-pages"].includes(PARTIAL.id));
  }
});

test("healthy no-new-check poll records a poll attempt, not newly collected success", async () => {
  const result = await poll({ checks: [GOOD] });
  assert.equal(result.code, 0);
  assert.equal(result.health.monitors["product-pages"].newChecks, 0);
  assert.equal(
    result.health.monitors["product-pages"].latestSuccessfulCheck.scheduledFor,
    GOOD.scheduledFor,
  );
  assert.match(result.stdout, /no new checks — no new collection claimed/);
  assert.equal(result.output.health_digest_path, "");
  assert.ok(result.pending.lastAttempted);
});

test("no checks or completed zero-page checks cannot certify collection", async () => {
  for (const checks of [
    [],
    [{ ...GOOD, summary: { totalPages: 0, changed: 0, error: 0 } }],
  ]) {
    const result = await poll({ checks });
    assert.equal(result.code, 1);
    assert.equal(
      result.health.monitors["product-pages"].latestSuccessfulCheck,
      null,
    );
    assert.match(digest(result, "monitor-health-"), /no_successful_collection/);
  }
});

test("verified offset pagination reads beyond100 and acknowledges the complete retained history", async () => {
  const many = Array.from({ length: 101 }, (_, i) => ({
    ...GOOD,
    id: `check-${i}`,
  }));
  const result = await poll({ checks: many });
  assert.equal(result.code, 0);
  assert.equal(result.health.healthy, true);
  assert.equal(result.health.inspectedWindowPerQuery, 100);
  assert.equal(result.health.monitors["product-pages"].newChecks, 101);
  assert.equal(result.pending.seenChecks["product-pages"].length, 101);
  assert.ok(result.calls.some((call) => call.includes("offset=100")));
  assert.equal(result.output.banks, "");
});

test("salary/news/offers get explicit digest outputs and never auto-scrape", async () => {
  for (const [monitor, prefix, output] of [
    ["salary-transfer", "salary-transfer-change-", "salary_digest_path"],
    ["press-rooms", "digest-", "news_digest_path"],
    ["offers", "card-change-", "card_digest_path"],
  ]) {
    const result = await poll({ monitor, ...(monitor === "press-rooms" ? {
      pages: PAGES.map((page, i) => ({ ...page, url: PRESS_PAGES[i], statusCode: 200,
        metadata: { title: "Press releases" } })),
    } : {}) });
    assert.ok(digest(result, prefix));
    assert.ok(result.output[output].includes(prefix));
    assert.equal(result.output.banks, "");
  }
});

test("press coverage compares real targets; manual links never clear a skip or trigger collection", async () => {
  assert.equal(new Set(PRESS_PAGES).size, 8);
  const old = PRESS_PAGES.map(url => url
    .replace("/press-releases/en-WW/", "/press-releases/en-ww")
    .replace("/group/in-the-media", "/group/news")
    .replace("/en/media-center", "/en/media-centre"));
  const monitor = "press-rooms";
  const drift = await poll({ monitor, targets: old, checks: [GOOD] });
  assert.equal(drift.code, 1);
  const warning = drift.health.errors.find(e => e.kind === "unwatched");
  assert.match(warning.note, /^3 expected URL/);
  for (const url of PRESS_PAGES.filter(url => !old.includes(url))) {
    assert.ok(warning.note.includes(url));
  }
  assert.ok(digest(drift, "monitor-health-").includes(warning.note));
  assert.equal(drift.output.card_digest_path, "");
  assert.equal(digest(drift, "card-change-"), "");
  assert.equal(drift.output.news_digest_path, "");
  assert.equal(drift.output.banks, "");
  const skipped = await poll({ monitor, targets: [...PRESS_PAGES], checks: [
    { id: "credit-gap", status: "skipped_no_credits", scheduledFor: "2026-11-07 12:00:00+00" }, GOOD,
  ] });
  assert.equal(skipped.code, 1);
  assert.ok(!skipped.health.errors.some(e => e.kind === "unwatched"));
  const report = digest(skipped, "monitor-health-");
  assert.match(report, /skipped_no_credits/);
  for (const url of PRESS_PAGES) assert.ok(report.includes("<" + url + ">"));
  assert.ok(skipped.calls.every(req => req.startsWith("GET ")));
  assert.equal(skipped.output.banks, "");
});

const pressMonitor = "press-rooms";
const pressTargets = [...PRESS_PAGES];
const qatar = pressTargets.find(url => url.includes("qatarairways.com"))!;
const pressCheck = {
  ...GOOD, id: "daily-press", scheduledFor: "2026-11-08 12:00:00+00",
  summary: { totalPages: 8, same: 8, new: 0, changed: 0, error: 0 },
};
const pressReceipt = pressTargets.map(url => ({
  url, status: "same", statusCode: 200, metadata: { title: "Press centre" },
}));
const daily = { monitor: pressMonitor, targets: pressTargets, checks: [pressCheck], pressReceipt };

test("legacy summary-only press success cannot survive as a receipt on an early return", async () => {
  const result = await poll({ ...daily, savedFullReceipt: true, config: "missing-id" });
  assert.equal(result.code, 1);
  assert.deepEqual(result.calls, []);
  assert.equal(result.health.monitors[pressMonitor].latestSuccessfulCheck, null);
  assert.equal(result.pending.latestSuccessfulChecks[pressMonitor], undefined);
  assert.equal(result.pending.legacyPressSummary.id, GOOD.id);
});

test("failed history cannot certify visible press results or hide their useful changes", async () => {
  const changes = {
    ...daily,
    checks: [{ ...pressCheck, summary: { ...pressCheck.summary, same: 7, changed: 1 } }],
    pressReceipt: pressReceipt.map((row, i) => i === 0 ?
      { ...row, status: "changed", diff: { text: "visible news" } } : row),
  };
  for (const failList of ["unfiltered", "partial"]) {
    const result = await poll({ ...changes, failList, savedFullReceipt: true });
    assert.equal(result.code, 1);
    const health = result.health.monitors[pressMonitor];
    assert.equal(health.historyComplete, false);
    assert.equal(health.latestObservedCheck.id, pressCheck.id);
    assert.equal(health.collection.state, "incomplete-history");
    assert.equal(health.latestSuccessfulCheck, null);
    assert.equal(result.pending.latestSuccessfulChecks[pressMonitor], undefined);
    assert.equal(result.pending.legacyPressSummary.id, GOOD.id);
    assert.ok(!result.pending.seenChecks[pressMonitor].includes(pressCheck.id));
    assert.match(digest(result, "digest-"), /visible news/);
    assert.equal(result.output.card_digest_path, "");
    assert.equal(result.output.banks, "");
  }
  const prior = await poll({ ...changes, failList: "unfiltered", savedPressReceipt: true });
  assert.equal(prior.health.monitors[pressMonitor].latestSuccessfulCheck.id, GOOD.id);
  assert.equal(prior.pending.latestSuccessfulChecks[pressMonitor].id, GOOD.id);
});

test("press page counts accept integer strings without additional reads or alerts", async () => {
  const detail = { complete: true, pages: pressReceipt };
  const expected = pressCoverage(pressCheck, detail);
  const strings = { totalPages: "8", same: "8", new: "0", changed: "0", removed: "0", error: "0" };
  for (const summary of [strings, { totalPages: 8, same: "8" }, { totalPages: "8", same: 8 }]) {
    assert.deepEqual(pressCoverage({ summary }, detail), expected);
  }
  for (const value of ["", true, "8.0", "8x", "-1", "7"]) {
    assert.equal(pressCoverage({ summary: { ...strings, totalPages: value } }, detail).gaps[0].reason,
      "incomplete-page-details");
    assert.equal(pressCoverage({ summary: { ...strings, same: value } }, detail).gaps[0].reason,
      "page-status-count-mismatch");
  }
  const result = await poll({ ...daily, checks: [{ ...pressCheck, summary: strings }] });
  assert.equal(result.code, 0);
  assert.equal(result.calls.filter(call => call.includes("/checks/daily-press?")).length, 1);
  assert.equal(result.output.health_digest_path, "");
  assert.equal(result.output.news_digest_path, "");
  assert.equal(result.output.card_digest_path, "");
  assert.equal(result.output.banks, "");
});

test("daily press checks all eight existing receipts, even after acknowledgement", async () => {
  const seen = [pressCheck.id];
  const good = await poll({ ...daily, seen, detailPageSize: 3 });
  assert.equal(good.code, 0);
  assert.equal(good.health.monitors[pressMonitor].pressCoverage.usable, 8);
  assert.equal(good.pending.latestSuccessfulChecks[pressMonitor].pressPagesChecked, true);
  assert.equal(good.calls.filter(call => call.includes("/checks/daily-press?limit=")).length, 3);
  assert.equal(good.output.banks, "");

  for (const bad of [
    { metadata: { title: null } }, { metadata: { title: "   " } },
    { metadata: { title: "Just a moment..." } }, { statusCode: 403 },
    { status: "removed" }, { error: "blocked" },
  ]) {
    const result = await poll({ ...daily, seen, pressReceipt:
      pressReceipt.map(row => row.url === qatar ? { ...row, ...bad } : row) });
    assert.equal(result.code, 1);
    const monitor = result.health.monitors[pressMonitor];
    assert.equal(monitor.collection.state, "incomplete-press");
    assert.equal(monitor.pressCoverage.usable, 7);
    assert.equal(monitor.pressCoverage.gaps[0].url, qatar);
    assert.equal(monitor.latestSuccessfulCheck, null);
    assert.equal(result.pending.lastPolled, "2026-11-01T00:00:00.000Z");
    assert.match(digest(result, "monitor-health-"), /7\/8 usable page receipts/);
    assert.equal(result.output.news_digest_path, "");
    assert.equal(result.output.card_digest_path, "");
    assert.equal(result.output.banks, "");
  }
});

test("empty, failed, duplicate or short press detail cannot certify comparison", async () => {
  for (const options of [
    { pressReceipt: [] },
    { pressReceipt: pressReceipt.slice(1) },
    { pressReceipt: [...pressReceipt.slice(1), pressReceipt[1]] },
    { failDetail: "http" },
  ]) {
    const result = await poll({ ...daily, ...options });
    assert.equal(result.code, 1);
    assert.equal(result.health.monitors[pressMonitor].collection.state, "incomplete-press");
    assert.equal(result.pending.latestSuccessfulChecks[pressMonitor], undefined);
  }
});

test("one new press target is a baseline; a neighbouring gap does not discard valid findings", async () => {
  const latest = { ...pressCheck, summary: { ...pressCheck.summary, same: 7, new: 1 } };
  const baseline = await poll({ ...daily, checks: [latest], pressReceipt:
    pressReceipt.map(row => row.url === qatar ? { ...row, status: "new" } : row) });
  assert.equal(baseline.code, 1);
  assert.deepEqual(baseline.health.monitors[pressMonitor].pressCoverage.baselines, [qatar]);
  assert.equal(baseline.health.monitors[pressMonitor].collection.state, "current-baseline");
  assert.equal(baseline.output.news_digest_path, "");

  const mixed = await poll({ ...daily, checks: [{ ...pressCheck,
    summary: { ...pressCheck.summary, same: 6, changed: 2 } }],
    pressReceipt: pressReceipt.map((row, i) => row.url === qatar ?
      { ...row, status: "changed", metadata: { title: null }, diff: { text: "blocked result" } } :
      i === 0 ? { ...row, status: "changed", diff: { text: "release changed" } } : row) });
  assert.equal(mixed.code, 1);
  assert.match(digest(mixed, "digest-"), /release changed/);
  assert.doesNotMatch(digest(mixed, "digest-"), /blocked result/);
  assert.equal(mixed.output.card_digest_path, "");
  assert.equal(mixed.output.banks, "");
});

test("weekly press and programme target drift reaches health only, without extra requests", async () => {
  assert.equal(new Set(PROMO_PAGES).size, 6);
  assert.equal(new Set(TIER2_PRESS_PAGES).size, 2);
  for (const [monitor, urls] of [
    ["press-rooms-weekly", TIER2_PRESS_PAGES],
    ["programme-offers", PROMO_PAGES],
  ] as const) {
    const checks = [{
      ...GOOD, scheduledFor: "2026-11-08 12:00:00+00",
      summary: { totalPages: urls.length, same: urls.length, changed: 0, error: 0 },
    }];
    const healthy = await poll({ monitor, targets: [...urls], checks });
    assert.equal(healthy.code, 0);
    const drift = await poll({
      monitor, targets: [...urls.slice(1), "https://example.com/old"], checks,
    });
    assert.equal(drift.code, 1);
    assert.deepEqual(drift.calls, healthy.calls);
    assert.ok(digest(drift, "monitor-health-").includes(urls[0]));
    assert.equal(drift.output.news_digest_path, "");
    assert.equal(drift.output.card_digest_path, "");
    assert.equal(drift.output.banks, "");
  }
});

test("an all-new baseline stays visible until comparison, even after acknowledgement", async () => {
  const baseline = {
    ...GOOD,
    summary: { totalPages: 2, new: 2, same: 0, changed: 0, removed: 0, error: 0 },
  };
  const result = await poll({ checks: [baseline] });
  const observation = result.health.monitors["product-pages"];
  assert.equal(result.code, 1);
  assert.equal(observation.collection.state, "current-baseline");
  assert.equal(observation.newChecks, 0);
  assert.equal(observation.latestSuccessfulCheck.id, baseline.id);
  assert.match(digest(result, "monitor-health-"), /no comparison yet/);
  assert.equal(result.output.card_digest_path, "");
  assert.equal(result.output.banks, "");
  assert.equal(result.pending.lastPolled, "2026-11-01T00:00:00.000Z");
  const comparable = {
    ...GOOD, id: "overlap", scheduledFor: "2026-11-07 12:00:00+00",
    summary: { ...baseline.summary, new: 0, same: 2 },
  };
  const later = await poll({ checks: [comparable, baseline] });
  assert.equal(later.code, 0);
  assert.equal(later.output.health_digest_path, "");
});

test("short collection preserves the previous receipt and still delivers valid changes", async () => {
  const targets = [SOURCE, "https://www.adcb.com/other"];
  const short = {
    ...GOOD, id: "short", scheduledFor: "2026-11-06 12:00:00+00",
    summary: { totalPages: 1, changed: 1, error: 0 },
  };
  const result = await poll({ targets, checks: [short, GOOD], pages: [PAGES[0]] });
  assert.equal(result.code, 1);
  assert.equal(result.health.monitors["product-pages"].collection.state, "short-coverage");
  assert.match(digest(result, "monitor-health-"), /1 page\(s\) against 2 distinct live URLs/);
  assert.match(digest(result, "card-change-"), /AED 250/);
  assert.equal(result.output.banks, "adcb");
  assert.ok(result.pending.seenChecks["product-pages"].includes(short.id));
  assert.equal(result.pending.latestSuccessfulChecks["product-pages"].id, GOOD.id);
  const skipped = {
    id: "skip", status: "skipped_no_credits", scheduledFor: "2026-11-07 12:00:00+00",
  };
  const later = await poll({ targets, checks: [skipped, short, GOOD], seen: [GOOD.id, short.id] });
  assert.equal(later.pending.latestSuccessfulChecks["product-pages"].id, GOOD.id);
  assert.equal(later.health.monitors["product-pages"].collection.state, "failed");
});

test("an unknown or empty target set cannot replace a saved full receipt", async () => {
  const short = {
    ...GOOD, id: "short", scheduledFor: "2026-11-06 12:00:00+00",
    summary: { totalPages: 1, changed: 0, error: 0 },
  };
  for (const option of [{ failDefinition: true }, { targets: [] }, { malformedTarget: true }]) {
    const result = await poll({ ...option, checks: [short], savedFullReceipt: true });
    assert.equal(result.code, 1);
    assert.equal(result.pending.latestSuccessfulChecks["product-pages"].id, GOOD.id);
    assert.equal(result.health.monitors["product-pages"].latestSuccessfulCheck.id, GOOD.id);
  }
});

test("unwatched card products still reach the card desk and monitor health", async () => {
  const drift = await poll({ monitor: "product-pages", targets: [], checks: [GOOD] });
  assert.equal(drift.code, 1);
  assert.ok(drift.health.errors.some(e => e.kind === "unwatched"));
  assert.ok(digest(drift, "card-change-").includes(SOURCE));
  assert.ok(drift.output.card_digest_path);
  assert.ok(drift.output.health_digest_path);
  assert.equal(drift.output.banks, "");
});

test("dry-run never proposes acknowledgement or paid invocation", async () => {
  const result = await poll({ dryRun: true });
  assert.equal(result.health.dryRun, true);
  assert.equal(result.output.banks, "");
  assert.equal(result.output.state_written, "");
  assert.equal(result.output.state_path, "");
  assert.equal(result.pending, null);
});

test("fatal later configuration keeps earlier evidence but suppresses every bank hand-off", async () => {
  const result = await poll({ config: "corrupt-second" });
  assert.equal(result.code, 1);
  assert.match(digest(result, "card-change-"), /AED 250/);
  assert.match(digest(result, "monitor-health-"), /Invalid seenChecks/);
  assert.equal(result.output.banks, "");
  assert.equal(result.output.state_written, "");
  assert.equal(result.pending, null);
});

test("earlier acknowledged change retains bank hand-off when a later detail fails", async () => {
  const newer = {
    ...PARTIAL,
    id: "newer-complete",
    status: "completed",
    scheduledFor: "2026-11-07 12:00:00+00",
    summary: { totalPages: 2, changed: 2, error: 0 },
  };
  const result = await poll({
    checks: [newer, PARTIAL, GOOD],
    failDetail: "http",
    failDetailId: PARTIAL.id,
  });
  assert.equal(result.code, 1);
  assert.ok(result.pending.seenChecks["product-pages"].includes(newer.id));
  assert.ok(!result.pending.seenChecks["product-pages"].includes(PARTIAL.id));
  assert.equal(result.output.banks, "adcb");
});

test("ignored offset remains unhealthy and cannot acknowledge an incomplete history", async () => {
  const many = Array.from({ length: 101 }, (_, index) => ({
    ...GOOD,
    id: `repeat-${index}`,
  }));
  const result = await poll({ checks: many, ignoreOffset: true });
  assert.equal(result.code, 1);
  assert.match(digest(result, "monitor-health-"), /Repeated check ID/);
  assert.deepEqual(result.pending.seenChecks["product-pages"], [GOOD.id]);
  assert.equal(result.output.banks, "");
});

test("actual poller uses verified skip without fetching provider internal or arbitrary foreign next", async () => {
  for (const nextHint of [
    "http://app-service.firecrawl:3002/v2/monitor/monitor-id/checks/new-partial?skip=1&limit=1&status=changed",
    "https://attacker.invalid/credential-trap",
  ]) {
    const result = await poll({ detailPageSize: 1, nextHint });
    assert.match(digest(result, "card-change-"), /AED 250/);
    assert.ok(result.pending.seenChecks["product-pages"].includes(PARTIAL.id));
    assert.ok(result.calls.some((call) => call.includes("skip=1")));
    assert.ok(
      result.calls.every(
        (call) => !call.includes("app-service") && !call.includes("attacker"),
      ),
    );
  }
});

test("old successful history cannot hide a missed live scheduled collection", async () => {
  const result = await poll({
    checks: [GOOD],
    schedule: { cron: "0 12 * * *", timezone: "UTC" },
  });
  assert.equal(result.code, 1);
  assert.equal(
    result.health.monitors["product-pages"].collection.state,
    "missed-slot",
  );
  assert.match(digest(result, "monitor-health-"), /collection_missed_slot/);
  assert.equal(result.pending.lastPolled, "2026-11-01T00:00:00.000Z");
});
