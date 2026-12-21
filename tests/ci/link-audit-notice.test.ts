import { strict as assert } from "node:assert";
import test from "node:test";
import { noticeFor, notify } from "../../scripts/ci/link-audit-notice.mjs";

const env = { GITHUB_REPOSITORY: "org/site", GITHUB_EVENT_NAME: "schedule",
  GITHUB_RUN_ID: "19", GITHUB_RUN_NUMBER: "17", GH_TOKEN: "fixture" };
const user = { login: "github-actions[bot]", type: "Bot" };
const issue = { user, title: "Link audit: 8 broken external link(s)", state: "open", number: 526, body: "Original" };
const link = (path: string, state = "client-error", status: number | null = 404) =>
  ({ url: "https://vendor.example/" + path, state, status });
function report(...links: ReturnType<typeof link>[]) {
  const incomplete = links.filter(l => l.state === "incomplete").length;
  const counts = { total: links.length, checked: links.length - incomplete, incomplete };
  return { links, meta: { complete: incomplete === 0, counts } };
}
const clean = report(link("ok", "ok", 200));
const stale = report(link("old?token=do-not-echo"));
const oldNotice = noticeFor(stale, env);

test("schedules only; manual, absent and inconsistent reports cannot write", () => {
  const unexpected = () => assert.fail("No API calls permitted");
  assert.equal(notify(stale, { ...env, GITHUB_EVENT_NAME: "workflow_dispatch" }, unexpected), "manual");
  assert.throws(() => notify(undefined, env, unexpected));
  assert.throws(() => notify({ ...clean, links: [] }, env, unexpected), /coverage/);
  assert.throws(() => notify(report(link("bad", "server-error", null)), env, unexpected), /Invalid audit HTTP/);
  assert.equal(notify(clean, env, () => []), "quiet");
});

test("bounded notice omits credentials, query strings, mentions and arbitrary source text", () => {
  const links = Array.from({ length: 16 }, (_, i) => ({
    ...link("fixture"),
    url: "https://name:secret@vendor.example/@reviewer/" + i + "?private=1",
    sources: ["@person"],
  }));
  const { body } = noticeFor(report(...links), env);
  assert.match(body, /16 HTTP errors for review/);
  assert.equal(body.match(/- HTTP/g)?.length, 8);
  assert.doesNotMatch(body, /@|secret|private/);
});

test("prefer #526; compare latest bot marker only and disclose no URL credentials or query", () => {
  const newer = noticeFor(report(link("different")), env);
  const comments = [{ user, body: oldNotice.body }, { user, body: newer.body },
    { user: { login: "human", type: "User" }, body: oldNotice.body }];
  const calls: string[] = [];
  const api = (path: string, payload?: { body: string }) => {
    calls.push(path);
    if (payload) {
      assert.equal(payload.body, oldNotice.body);
      assert.doesNotMatch(payload.body, /do-not-echo/);
      comments.push({ user, body: payload.body });
      return;
    }
    return path.includes("/comments") ? comments :
      [{ ...issue, number: 33 }, issue];
  };
  assert.equal(notify(stale, env, api), "commented");
  assert.equal(calls[2], "repos/org/site/issues/526/comments");
  assert.equal(notify(stale, env, api), "unchanged");
  assert.equal(calls.length, 5);
});

test("stable across dated runs, URL ordering and intermittent access; notify on coverage and host outages", () => {
  const denied = link("denied", "unverifiable", 403);
  const t = link("slow", "timeout", null);
  const other = link("other");
  const old = link("old");
  const prior = noticeFor(report(denied, old, other), env);
  assert.equal(prior.signature, noticeFor(report(other, t, old), { ...env, GITHUB_RUN_ID: "20" }).signature);
  assert.notEqual(prior.signature, noticeFor(report(other, old, link("x", "incomplete", null)), env).signature);
  const many = Array.from({ length: 7 }, (_, i) => link(String(i), "timeout", null));
  const outage = noticeFor(report(...many), env);
  assert.ok(outage.actionable);
  assert.equal(outage.signature, noticeFor(report(...many.slice(1).map(l =>
    ({ ...l, state: "unverifiable", detail: "host-wide timeout (test)" }))), env).signature);
  assert.equal(noticeFor(report(denied, t), env).actionable, false);
});

test("material changes in incomplete coverage notify without per-URL noise", () => {
  const partial = (n: number, host = "slow.example") => noticeFor(report(
    ...Array.from({ length: 100 }, (_, i) => i < n
      ? { ...link(String(i), "incomplete", null), url: "https://" + host + "/" + i }
      : link(String(i), "ok", 200)),
  ), env);
  assert.equal(partial(1).signature, partial(4).signature);
  assert.notEqual(partial(1).signature, partial(1, "another.example").signature);
  assert.notEqual(partial(4).signature, partial(5).signature);
  assert.notEqual(partial(19).signature, partial(20).signature);
  assert.notEqual(partial(1).signature, partial(99).signature);
});

test("compare original issue marker; post one recovery without closing the issue", () => {
  const comments: { user: typeof user; body: string }[] = [];
  const api = (path: string, payload?: { body: string }) => {
    if (payload) return comments.push({ user, body: payload.body });
    return path.includes("/comments") ? comments : [{ ...issue, body: oldNotice.body }];
  };
  assert.equal(notify(stale, env, api), "unchanged");
  assert.equal(notify(clean, env, api), "commented");
  assert.equal(notify(clean, env, api), "unchanged");
  assert.equal(comments.length, 1);
});

test("ignore lookalikes, fall back to unlabelled create; surface failed reads and undelivered notices", () => {
  const attempts: unknown[] = [];
  const api = (path: string, payload?: { labels?: string[] }) => {
    if (!payload) return [{ ...issue, user: { login: "human", type: "User" } },
      { ...issue, pull_request: {} }, { ...issue, state: "closed" }];
    assert.equal(path, "repos/org/site/issues");
    attempts.push(payload.labels);
    if (payload.labels) throw new Error("unknown label");
  };
  assert.equal(notify(stale, env, api), "opened");
  assert.deepEqual(attempts, [["link-audit"], undefined]);
  assert.throws(() => notify(stale, env, () => { throw new Error("read"); }), /read/);
  assert.throws(() => notify(stale, env, (_path: string, payload?: object) => {
    if (payload) throw new Error("write");
    return [];
  }), /write/);
});
