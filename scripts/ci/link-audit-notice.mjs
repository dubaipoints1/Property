// Scheduled desk notifications only. The full JSON and Markdown stay in each
// weekly artifact, including runs which have nothing new to tell the editors.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const isBot = row => row.user?.login === "github-actions[bot]" && row.user.type === "Bot";
const marker = /^<!-- dp-link-audit:v1 ([a-f0-9]{64}) -->$/m;
const displayHost = host => host.replace(/[^a-z0-9.:-]/gi, "_").slice(0, 100);

export function noticeFor({ links, meta }, env) {
  const { total, checked, incomplete } = meta.counts;
  if (total !== links.length || checked + incomplete !== total ||
      incomplete !== links.filter(l => l.state === "incomplete").length ||
      meta.complete !== (incomplete === 0)) throw new Error("Inconsistent audit coverage");

  // Include status and full URL in the fingerprint, not the issue text.
  // A changed URL matters even if the headline count doesn't move.
  const errors = links.filter(l => ["client-error", "server-error"].includes(l.state)
    && ![401, 403, 407, 429, 451].includes(l.status));
  if (!errors.every(l => Number.isInteger(l.status) && l.status >= 400 && l.status < 600)) {
    throw new Error("Invalid audit HTTP error");
  }
  const failures = errors.map(l => [l.url, l.status]).sort();

  // Escalate widespread silence, not every cold endpoint. Include the last
  // observation when the global deadline interrupted a retry.
  const hosts = Map.groupBy(links, l => new URL(l.url).hostname);
  const silent = [...hosts].filter(([, rows]) => rows.length >= 5 && rows.every(row => {
    const obs = row.lastObservation ?? row;
    return ["network", "timeout"].includes(obs.state) ||
      (obs.state === "unverifiable" && obs.detail?.startsWith("host-wide timeout"));
  })).map(([host]) => host).sort();
  // Ignore a single extra stalled URL on the same host but flag loss of
  // another host, significant changes in coverage, and full recovery.
  const gaps = [...hosts].filter(([, rows]) => rows.some(r => r.state === "incomplete"))
    .map(([host]) => host).sort();
  const severity = !incomplete ? 0 : incomplete / total < 0.05 ? 1 : incomplete / total < 0.2 ? 2 : 3;
  const signature = createHash("sha256").update(JSON.stringify([failures, silent, gaps, severity])).digest("hex");
  const actionable = failures.length > 0 || silent.length > 0 || !meta.complete;
  const body = [
    `Weekly link audit: **${errors.length} HTTP errors for review**. ${checked}/${total} checks completed.`,
    meta.complete ? "" : `**Incomplete:** ${incomplete} unfinished on ${gaps.length} host(s): ${gaps.slice(0, 5).map(displayHost).join(", ")}. Do not infer recovery.`,
    silent.length ? `No response across multiple links on ${silent.length} host(s), including: ${silent.slice(0, 5).map(displayHost).join(", ")}.` : "",
    "A failed probe alone does not prove a page is gone. Access restrictions and connection problems are reported separately.",
    ...failures.slice(0, 8).map(([url, status]) => {
      const { hostname, pathname } = new URL(url);
      return `- HTTP ${status} · \`${displayHost(hostname)}${pathname.slice(0, 120).replaceAll("@", "%40")}\``;
    }),
    `[Weekly report](https://github.com/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}) · Full URLs, affected articles and unresolved checks: \`link-audit-${env.GITHUB_RUN_NUMBER}\`.`,
    `<!-- dp-link-audit:v1 ${signature} -->`,
  ].filter(Boolean).join("\n");
  return { actionable, signature, body };
}

function github(path, payload) {
  const options = { encoding: "utf8", timeout: 30_000, maxBuffer: 16 * 1024 * 1024 };
  if (payload) {
    execFileSync("gh", ["api", path, "--method", "POST", "--input", "-", "--silent"],
      { ...options, input: JSON.stringify(payload) });
    return;
  }
  const pages = execFileSync("gh", ["api", path, "--paginate", "--slurp"], options);
  return JSON.parse(pages).flat();
}

export function notify(report, env, api = github) {
  if (env.GITHUB_EVENT_NAME !== "schedule") return "manual";
  const repo = env.GITHUB_REPOSITORY;
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !/^\d+$/.test(env.GITHUB_RUN_ID) ||
      !/^\d+$/.test(env.GITHUB_RUN_NUMBER) || !env.GH_TOKEN) throw new Error("Missing scheduled audit context");
  const { signature, body, actionable } = noticeFor(report, env);
  const path = `repos/${repo}/issues`;
  const findIssue = () => {
    const issues = api(path + "?state=open&per_page=100").filter(i =>
      isBot(i) && !i.pull_request && i.state === "open" && i.title.startsWith("Link audit: "));
    return issues.find(i => i.number === 526) ?? issues[0];
  };
  const issue = findIssue();
  if (issue) {
    const comments = `${path}/${issue.number}/comments`;
    // Issue comments are returned oldest first. Never trust an editor's
    // pasted copy of a report, or an older marker after a later change.
    const last = [issue, ...api(comments + "?per_page=100")].findLast(row => isBot(row) && marker.test(row.body));
    if (last?.body.match(marker)[1] === signature || (!last && !actionable)) return "unchanged";
    api(comments, { body });
    return "commented";
  }
  if (!actionable) return "quiet";
  const payload = { title: "Link audit: external sources for review", body };
  try {
    api(path, { ...payload, labels: ["link-audit"] });
  } catch (error) {
    // Avoid a duplicate after an ambiguous create. Fail loudly if the
    // unlabelled fallback or the intervening read fails.
    if (findIssue()) throw error;
    api(path, payload);
  }
  return "opened";
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href &&
    process.env.GITHUB_EVENT_NAME === "schedule") {
  const report = JSON.parse(readFileSync("audit-output/links/external-links.json", "utf8"));
  console.log("[link-audit]", notify(report, process.env));
}
