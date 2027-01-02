// Check records, not the truth of a bank's terms or the identity of a reviewer.
// The desk must separately witness the named reviews and hosted checks.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { parse } from "yaml";
import { checkScope, parseDailyArticle } from "./daily-scope.mjs";

export const roles = ["research", "section", "managing", "seo", "fact", "standards", "ux", "technical", "growth", "editor"];
const reserved = ["legalOrRegulatory", "sponsored", "materialCorrection", "policyChange"];
const hash = body => createHash("sha256").update(body).digest("hex");
const note = value => assert(typeof value === "string" && value.trim().length >= 12, "Missing substantive review note");
const alias = value => {
  assert(typeof value === "string" && /^[a-z][\w-]{1,63}$/i.test(value), "Missing reviewer alias");
  return value.toLowerCase();
};
export function dubaiDay(now) {
  return new Intl.DateTimeFormat("en-CA", { timeZone:"Asia/Dubai", year:"numeric", month:"2-digit", day:"2-digit" }).format(now);
}
export function checkEdition(changes, base, branch, now = new Date()) {
  const day = dubaiDay(now);
  assert.equal(branch, "codex/daily-edition-" + day, "Outside this Dubai publication day");
  const paths = checkScope(changes, day);
  assert(paths.length, "Empty edition");
  const files = new Map(changes.map(c => [c.path, c.after]));
  assert.equal(files.size, changes.length);
  const receipt = JSON.parse(files.get(".council/research/" + day.slice(0,7) + "/" + day + "-daily-review.json"));
  assert.match(base, /^[0-9a-f]{40}$/);
  assert.equal(receipt.base, base, "Main changed: recheck edition");
  assert.equal(receipt.day, day);
  assert.equal(receipt.byline, "DubaiPoints Editorial");
  assert.deepEqual(receipt.articles.map(item => item.path).sort(), paths, "Missing, duplicate or unrelated review");
  const writers = new Set(receipt.articles.map(item => alias(item.writer)));
  for (const item of receipt.articles) {
    const body = files.get(item.path);
    const data = parseDailyArticle(item.path, body, day);
    const sha = hash(body);
    assert.equal(item.sha256, sha, "Copy changed: review again");
    assert.deepEqual(Object.keys(item.exceptions).sort(), [...reserved].sort());
    for (const key of reserved) assert.equal(item.exceptions[key], false, key + " requires owner decision");
    assert.equal(item.disclosures, "clear");
    note(item.artReason);
    note(item.readerDecision);
    assert.equal(item.primary.length, data.sources.length);
    assert(data.sources.length > 0);
    assert.deepEqual(item.primary.map(s => s.url), data.sources);
    for (const source of item.primary) {
      assert.equal(source.verified, true, "Unverified primary evidence");
      assert.equal(source.checked, day);
      note(source.pin);
      note(source.finding);
      if (item.path.startsWith("src/content/guides/")) {
        assert(body.split("\n---\n").slice(1).join("\n---\n").includes("](" + source.url + ")"), "Guide must link primary evidence");
      }
    }
    assert(["none", "replayed"].includes(item.numbers.status), "Numerical evidence incomplete");
    note(item.numbers.basis);
    if (/(?:\d[\d,.]*\s*(?:%|AED|USD|miles|points)|(?:AED|USD|[$£€])\s*[\d,.])/i.test(body)) {
      assert.equal(item.numbers.status, "replayed", "Figures require a parser receipt");
    }
    if (item.numbers.status === "replayed") {
      const replay = files.get(".council/research/" + day.slice(0,7) + "/" + day + "-" + data.slug + "-numbers.json");
      assert.equal(hash(replay), item.numbers.replaySha256, "Parser evidence changed");
      const rows = JSON.parse(replay);
      assert(Array.isArray(rows) && rows.length, "No replayed claims");
      for (const row of rows) {
        assert(data.sources.includes(row.url));
        note(row.pin);
        note(row.parser);
        note(row.comparison);
        assert.equal(row.matched, true);
      }
    }
    const ids = {};
    for (const role of roles) {
      const review = item.reviews[role];
      ids[role] = alias(review.agent);
      assert(!writers.has(ids[role]), "Writer cannot approve the edition");
      assert.equal(review.result, role === "editor" ? "approved" : "pass", role + " did not pass");
      assert.equal(review.sha256, sha, role + " reviewed a different version");
      note(review.reason);
    }
    for (const role of ["editor", "fact", "standards"]) {
      assert.equal(Object.values(ids).filter(a => a === ids[role]).length, 1, role + " must be independent");
    }
    const brief = files.get(".council/briefs/" + day + "-" + data.slug + ".md");
    const meta = parse(brief.match(/^---\n([\s\S]*?)\n---\n/)?.[1] ?? "");
    assert.equal(meta.slug, data.slug);
    assert.equal(meta["chairman-date"], day);
    assert.equal(meta["chairman-status"], "approved");
    assert.equal(meta["chairman-agent"], ids.editor);
    assert.equal(meta["copy-sha256"], sha);
    assert.equal(meta["factcheck-status"], "pass");
    assert.equal(meta["standards-status"], "pass");
    assert.equal(meta["tech-status"], "local-pass");
    note(meta["chairman-note"]);
  }
  return paths;
}

const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 });
export function changesSince(base, head) {
  for (const ref of [base, head]) assert.match(ref, /^[a-f0-9]{40}$/);
  const rows = git("diff", "--raw", "--no-renames", "-z", base, head, "--").split("\0");
  const changes = [];
  for (let i = 0; i < rows.length - 1; i += 2) {
    const path = rows[i + 1];
    assert.match(rows[i], /^:(?:100644|000000) 100644 [a-f0-9]+ [a-f0-9]+ [AM]$/, "Only plain files, no deletions");
    const added = rows[i].endsWith(" A");
    const blob = ref => {
      const data = git("show", ref + ":" + path);
      assert(!/[\0\uFFFD]/.test(data), "Expected text only");
      return data;
    };
    changes.push({ path, before: added ? null : blob(base), after: blob(head) });
  }
  return changes;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [base, branch] = process.argv.slice(2);
  const head = git("rev-parse", "HEAD").trim();
  const paths = checkEdition(changesSince(base, head), base, branch);
  console.log("Daily edition checks passed:", head, paths);
}
