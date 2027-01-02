// Read-only pre-merge gate. A successful check alone is NOT a merge instruction.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { changesSince, checkEdition, dubaiDay } from "./daily-review.mjs";

const repo = "dubaipoints1/Property";
const labels = {
  research:"Head of Research", section:"Section editor", managing:"Managing Editor", seo:"SEO Strategist",
  fact:"Fact-Checker", standards:"Standards Editor", ux:"Head of UX", technical:"Technical Lead",
  growth:"Growth-Analytics-Lead", editor:"Chairman (Stage 7)",
};

export function councilBlock(receipt, head) {
  const entries = Object.entries(labels).map(([key, label]) => {
    const names = [...new Set(receipt.articles.map(item => item.reviews[key].agent))].join(", ");
    return key === "editor"
      ? "| " + label + " | **approved** | AI Editor-in-Chief: " + names + " · delegated 2027-01-02 · " + head + " |"
      : "| " + label + " | pass | " + names + " · see per-article decisions |";
  });
  return [
    "## Council sign-off", "", "**Tier**: T3",
    "**Brief**: .council/research/" + receipt.day.slice(0,7) + "/" + receipt.day + "-daily-review.json",
    "", "| Role | Status | Notes |", "|---|---|---|", ...entries,
  ].join("\n");
}

export function checkHosted(pr, main, head, day, receipt) {
  assert.equal(pr.state, "OPEN");
  assert.equal(pr.isDraft, false);
  assert.equal(pr.isCrossRepository, false);
  assert.equal(pr.baseRefName, "main");
  assert.equal(pr.baseRefOid, main);
  assert.equal(pr.headRefName, "codex/daily-edition-" + day);
  assert.equal(pr.headRefOid, head);
  assert.equal(pr.mergeStateStatus, "CLEAN");
  assert.equal(pr.mergeable, "MERGEABLE");
  assert(["", "APPROVED"].includes(pr.reviewDecision), "Outstanding review");
  const checks = pr.statusCheckRollup;
  assert(checks.every(check => check.status === "COMPLETED" && check.conclusion === "SUCCESS"), "Unresolved check");
  for (const name of ["validate", "council-signoff", "Cloudflare Pages"]) {
    assert(checks.some(check => check.name === name), "Missing check: " + name);
  }
  assert.equal(pr.body.replaceAll("\r\n", "\n").trim(), councilBlock(receipt, head),
    "Council block does not exactly match all independent passes and head");
  return true;
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [number, reviewed] = process.argv.slice(2);
  if (number !== "--block") assert.match(number, /^[1-9]\d*$/);
  assert.match(reviewed, /^[a-f0-9]{40}$/);
  const run = (bin, ...args) => execFileSync(bin, args, {encoding: "utf8"}).trim();
  assert.equal(run("git","rev-parse","HEAD"), reviewed);
  assert.equal(run("git","status","--porcelain","--untracked-files=no"), "");
  const day = dubaiDay(new Date());
  const receipt = JSON.parse(run("git", "show", reviewed + ":.council/research/" + day.slice(0,7) + "/" + day + "-daily-review.json"));
  if (number === "--block") {
    checkEdition(changesSince(receipt.base, reviewed), receipt.base, "codex/daily-edition-" + day);
    console.log(councilBlock(receipt, reviewed));
    process.exit(0);
  }
  const pr = JSON.parse(run("gh", "pr", "view", number, "--repo", repo, "--json",
    "headRefName,headRefOid,baseRefName,baseRefOid,isDraft,isCrossRepository,state,mergeable,mergeStateStatus,reviewDecision,statusCheckRollup,body"));
  const base = run("gh", "api", "repos/" + repo + "/commits/main", "--jq", ".sha");
  const now = new Date();
  checkHosted(pr, base, reviewed, dubaiDay(now), receipt);
  const paths = checkEdition(changesSince(base, reviewed), base, pr.headRefName, now);
  console.log("Verified hosted state and edition records", reviewed, paths);
}
